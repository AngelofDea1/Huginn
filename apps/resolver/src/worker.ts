import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Redis } from '@upstash/redis';
import {
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Address,
} from '@solana/kit';
import {
  fetchConfig,
  fetchMaybeMarket,
  findConfigPda,
  findMarketPda,
  findOperatorPda,
  getCreateMarketInstructionAsync,
  getFinalizeInstruction,
  getLockMarketInstruction,
  getMarketDecoder,
  getProposeResultInstruction,
  HUGINN_PROGRAM_ADDRESS,
  MARKET_DISCRIMINATOR,
} from '@huginn/chain-client';
import { FootballDataProvider } from '../../../packages/core/src/sports/footballData.ts';

export type MatchOutcome = 'HOME' | 'DRAW' | 'AWAY';

export interface SourceScore {
  source: string;
  homeScore: number;
  awayScore: number;
  finished: boolean;
  status?: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
  fetchedAt: number;
}

export interface ResolutionEvidence {
  marketId: string;
  fixtureId: number;
  agreed: boolean;
  outcome: MatchOutcome | null;
  sources: [SourceScore, SourceScore];
  proposedAt?: number;
  disputeWindowSeconds?: number;
  proposeTx?: string;
  finalizedAt?: number;
  finalizeTx?: string;
}

export interface TrackedMarket {
  marketId: string;
  fixtureId: number;
  operatorId: string;
  operatorAddress?: string;
  marketAddress?: string;
  status: 0 | 1 | 2 | 3 | 4; // 0=open, 1=locked, 2=proposed, 3=resolved, 4=void
  kickoffAt: number;
  minMatchSeconds: number;
  proposedAt: number;
  disputeDeadline: number;
}

export interface ResolverDeps {
  nowSec: () => number;
  listMarkets: () => Promise<TrackedMarket[]>;
  fetchSources: (fixtureId: number) => Promise<[SourceScore, SourceScore]>;
  lockMarket: (market: TrackedMarket) => Promise<string>;
  proposeResult: (market: TrackedMarket, outcome: MatchOutcome) => Promise<string>;
  finalizeMarket: (market: TrackedMarket) => Promise<string>;
  saveEvidence: (evidence: ResolutionEvidence) => Promise<void>;
  savePendingNote?: (marketId: string, note: string) => Promise<void>;
  notifySubscribers?: (fixtureId: number, eventKey: string, message: string) => Promise<void>;
  getEvidence?: (marketId: string) => Promise<ResolutionEvidence | null>;
  acquireLock?: (marketId: string) => Promise<boolean>;
  releaseLock?: (marketId: string) => Promise<void>;
  /**
   * Per-market "do not re-check before" times (unix seconds), kept in memory.
   * A market whose result sources are not ready yet is retried with a backoff
   * instead of every tick, so a match that never gets a second source does
   * not cost Redis commands and API calls every minute forever.
   */
  retryAfter?: Map<string, number>;
  /**
   * For hosts that keep no memory between runs (a scheduled HTTP call every few
   * minutes): the seconds between runs. A waiting market is then only checked
   * on runs that fall in the first `checkWindowSec` of its retry period, which
   * gives the same backoff as `retryAfter` without storing anything.
   */
  checkWindowSec?: number;
  log?: (msg: string) => void;
}

/** How long to wait before re-checking a market whose result is not ready. */
export function resultRetryDelaySec(market: TrackedMarket, now: number): number {
  const sinceEarliestResult = now - (market.kickoffAt + market.minMatchSeconds);
  if (sinceEarliestResult < 3 * 3600) return 5 * 60; // first 3 hours: every 5 minutes
  if (sinceEarliestResult < 24 * 3600) return 30 * 60; // same day: every 30 minutes
  return 6 * 3600; // older than a day: every 6 hours
}

export function scoreToOutcome(homeScore: number, awayScore: number): MatchOutcome {
  if (homeScore > awayScore) return 'HOME';
  if (awayScore > homeScore) return 'AWAY';
  return 'DRAW';
}

export function outcomeToEnum(outcome: MatchOutcome): 0 | 1 | 2 {
  if (outcome === 'HOME') return 0;
  if (outcome === 'AWAY') return 2;
  return 1;
}

export function evaluateResolution(
  marketId: string,
  fixtureId: number,
  primary: SourceScore,
  secondary: SourceScore
): ResolutionEvidence {
  const bothFinished = primary.finished && secondary.finished;
  const scoresMatch =
    primary.homeScore === secondary.homeScore &&
    primary.awayScore === secondary.awayScore;

  const agreed = bothFinished && scoresMatch;
  return {
    marketId,
    fixtureId,
    agreed,
    outcome: agreed ? scoreToOutcome(primary.homeScore, primary.awayScore) : null,
    sources: [primary, secondary],
  };
}

export async function runResolverTick(deps: ResolverDeps): Promise<{
  marketsSeen: number;
  actionsTaken: number;
}> {
  const log = deps.log ?? console.log;
  const now = deps.nowSec();
  const markets = await deps.listMarkets();
  let actionsTaken = 0;

  for (const m of markets) {
    if (m.status === 3 || m.status === 4) {
      continue;
    }

    // Only touch Redis when this market actually needs an on-chain action this tick.
    // Taking a lock on every open market every minute burned the Redis quota.
    const needsAction =
      (m.status === 0 && now >= m.kickoffAt) ||
      (m.status === 1 && now >= m.kickoffAt + m.minMatchSeconds) ||
      (m.status === 2 && m.disputeDeadline > 0 && now >= m.disputeDeadline);
    if (!needsAction) {
      continue;
    }

    const retryAt = deps.retryAfter?.get(m.marketId);
    if (retryAt !== undefined && now < retryAt) {
      continue;
    }
    if (!deps.retryAfter && deps.checkWindowSec && m.status === 1) {
      const delay = resultRetryDelaySec(m, now);
      if (delay > deps.checkWindowSec && now % delay >= deps.checkWindowSec) {
        continue;
      }
    }

    const locked = deps.acquireLock ? await deps.acquireLock(m.marketId) : true;
    if (!locked) {
      continue;
    }

    try {
      if (m.status === 0 && now >= m.kickoffAt) {
        const tx = await deps.lockMarket(m);
        actionsTaken += 1;
        log(`[resolver] locked market=${m.marketId} tx=${tx}`);
        continue;
      }

      if (m.status === 1 && now >= m.kickoffAt + m.minMatchSeconds) {
        const [primary, secondary] = await deps.fetchSources(m.fixtureId);
        if (
          primary.status === 'postponed' ||
          primary.status === 'cancelled' ||
          secondary.status === 'postponed' ||
          secondary.status === 'cancelled'
        ) {
          const reason = `match ${primary.status || secondary.status}; manual review required`;
          if (deps.savePendingNote) await deps.savePendingNote(m.marketId, reason);
          deps.retryAfter?.set(m.marketId, now + 6 * 3600);
          log(`[resolver] skip propose market=${m.marketId}: ${reason}`);
          continue;
        }

        const evidence = evaluateResolution(m.marketId, m.fixtureId, primary, secondary);
        if (!evidence.agreed || !evidence.outcome) {
          // A failed provider request has no status: never send its placeholder 0-0.
          if (
            deps.notifySubscribers &&
            primary.status === 'live' &&
            primary.homeScore !== null &&
            primary.awayScore !== null
          ) {
            const scoreKey = `score:${primary.homeScore}-${primary.awayScore}`;
            await deps.notifySubscribers(
              m.fixtureId,
              scoreKey,
              `Live Score Update (Match ${m.fixtureId}): ${primary.homeScore} - ${primary.awayScore}`,
            );
          }
          const reason =
            !primary.finished || !secondary.finished
              ? 'waiting for second source'
              : `sources disagree (${primary.homeScore}-${primary.awayScore} vs ${secondary.homeScore}-${secondary.awayScore})`;
          if (deps.savePendingNote) await deps.savePendingNote(m.marketId, reason);
          deps.retryAfter?.set(m.marketId, now + resultRetryDelaySec(m, now));
          log(`[resolver] skip propose market=${m.marketId}: ${reason}`);
          continue;
        }

        deps.retryAfter?.delete(m.marketId);
        const proposeTx = await deps.proposeResult(m, evidence.outcome);
        evidence.proposedAt = now;
        evidence.disputeWindowSeconds = Math.max(0, m.disputeDeadline - now);
        evidence.proposeTx = proposeTx;
        await deps.saveEvidence(evidence);
        actionsTaken += 1;
        log(`[resolver] proposed market=${m.marketId} outcome=${evidence.outcome} tx=${proposeTx}`);
        continue;
      }

      if (m.status === 2 && m.disputeDeadline > 0 && now >= m.disputeDeadline) {
        const finalizeTx = await deps.finalizeMarket(m);
        const existing = deps.getEvidence ? await deps.getEvidence(m.marketId) : null;
        if (existing) {
          existing.finalizedAt = now;
          existing.finalizeTx = finalizeTx;
          await deps.saveEvidence(existing);
        }
        actionsTaken += 1;
        log(`[resolver] finalized market=${m.marketId} tx=${finalizeTx}`);
        if (deps.notifySubscribers) {
          await deps.notifySubscribers(
            m.fixtureId,
            'settled',
            `Match ${m.fixtureId} is settled! Tap /claim in chat to claim your USDC, or visit https://www.huginnhq.xyz/portfolio`,
          );
        }
      }
    } finally {
      if (deps.releaseLock) {
        await deps.releaseLock(m.marketId);
      }
    }
  }

  return { marketsSeen: markets.length, actionsTaken };
}

async function loadResolverSigner() {
  const raw = process.env.RESOLVER_KEYPAIR || process.env.DEPLOYER_KEYPAIR;
  if (raw && raw.trim().startsWith('[')) {
    return createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(raw)));
  }
  const keypairPath = raw || path.join(os.homedir(), '.config/solana/huginn-devnet.json');
  const secret = JSON.parse(fs.readFileSync(keypairPath, 'utf8'));
  return createKeyPairSignerFromBytes(Uint8Array.from(secret));
}

async function fetchFootballDataScore(fixtureId: number): Promise<SourceScore> {
  const key = process.env.FOOTBALL_DATA_API_KEY || '';
  const fetchedAt = Math.floor(Date.now() / 1000);
  if (!key) {
    return { source: 'football-data', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
  }
  try {
    const res = await fetch(`https://api.football-data.org/v4/matches/${fixtureId}`, {
      headers: { 'X-Auth-Token': key },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { source: 'football-data', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
    }
    const data = (await res.json()) as {
      status?: string;
      score?: { fullTime?: { home?: number | null; away?: number | null } };
    };
    const st = String(data.status ?? '').toUpperCase();
    return {
      source: 'football-data',
      homeScore: Number(data.score?.fullTime?.home ?? 0),
      awayScore: Number(data.score?.fullTime?.away ?? 0),
      finished: st === 'FINISHED',
      status: st === 'POSTPONED' ? 'postponed' : st === 'CANCELLED' ? 'cancelled' : st === 'FINISHED' ? 'finished' : st === 'IN_PLAY' || st === 'PAUSED' ? 'live' : 'scheduled',
      fetchedAt,
    };
  } catch {
    return { source: 'football-data', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
  }
}

async function fetchTheSportsDbScore(fixtureId: number): Promise<SourceScore> {
  const key = process.env.THESPORTSDB_API_KEY || '123';
  const fetchedAt = Math.floor(Date.now() / 1000);
  try {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/${key}/lookupevent.php?id=${fixtureId}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { source: 'thesportsdb', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
    }
    const data = (await res.json()) as {
      events?: Array<{
        strStatus?: string | null;
        intHomeScore?: string | null;
        intAwayScore?: string | null;
      }> | null;
    };
    const ev = data.events?.[0];
    if (!ev) {
      return { source: 'thesportsdb', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
    }
    const st = String(ev.strStatus ?? '').toUpperCase();
    const finished = st === 'FT' || st === 'AET' || st === 'PEN' || st === 'MATCH FINISHED';
    return {
      source: 'thesportsdb',
      homeScore: Number(ev.intHomeScore ?? 0),
      awayScore: Number(ev.intAwayScore ?? 0),
      finished,
      status: st === 'PST' || st === 'POSTPONED' ? 'postponed' : st === 'CANC' || st === 'CANCELLED' ? 'cancelled' : finished ? 'finished' : 'scheduled',
      fetchedAt,
    };
  } catch {
    return { source: 'thesportsdb', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
  }
}

async function fetchApiFootballScore(fixtureId: number): Promise<SourceScore> {
  const key = process.env.API_FOOTBALL_KEY || process.env.API_FOOTBALL_API_KEY || '';
  const fetchedAt = Math.floor(Date.now() / 1000);
  if (!key) {
    return { source: 'api-football', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
  }
  try {
    const res = await fetch(`https://v3.football.api-sports.io/fixtures?id=${fixtureId}`, {
      headers: { 'x-apisports-key': key },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { source: 'api-football', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
    }
    const data = (await res.json()) as {
      response?: Array<{
        fixture?: { status?: { short?: string } };
        goals?: { home?: number | null; away?: number | null };
      }>;
    };
    const item = data.response?.[0];
    const short = String(item?.fixture?.status?.short ?? '').toUpperCase();
    const finished = short === 'FT' || short === 'AET' || short === 'PEN';
    return {
      source: 'api-football',
      homeScore: Number(item?.goals?.home ?? 0),
      awayScore: Number(item?.goals?.away ?? 0),
      finished,
      fetchedAt,
    };
  } catch {
    return { source: 'api-football', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
  }
}

const ESPN_FINISHED_STATUSES = new Set([
  'STATUS_FULL_TIME',
  'STATUS_FINAL_AET',
  'STATUS_FINAL_PEN',
]);

export function parseEspnEventScore(
  ev: {
    status?: { type?: { name?: string } };
    competitions?: Array<{
      competitors?: Array<{ homeAway?: string; score?: string }>;
    }>;
  } | null | undefined,
  fetchedAt: number = Date.now(),
): SourceScore {
  const statusName = ev?.status?.type?.name ?? '';
  const finished = ESPN_FINISHED_STATUSES.has(statusName);
  const competitors = ev?.competitions?.[0]?.competitors ?? [];
  const home = competitors.find((c) => c.homeAway === 'home');
  const away = competitors.find((c) => c.homeAway === 'away');
  const status: SourceScore['status'] =
    statusName === 'STATUS_POSTPONED'
      ? 'postponed'
      : statusName === 'STATUS_CANCELED' || statusName === 'STATUS_CANCELLED'
        ? 'cancelled'
        : finished
          ? 'finished'
          : undefined;
  return {
    source: 'espn',
    homeScore: Number(home?.score ?? 0),
    awayScore: Number(away?.score ?? 0),
    finished,
    status,
    fetchedAt,
  };
}

export async function fetchEspnScore(
  league: string,
  eventId: string,
  dateYyyymmdd?: string,
): Promise<SourceScore> {
  const fetchedAt = Date.now();
  try {
    const qs = dateYyyymmdd ? `?dates=${encodeURIComponent(dateYyyymmdd)}` : '';
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(league)}/scoreboard${qs}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) {
      return { source: 'espn', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
    }
    const data = (await res.json()) as {
      events?: Array<{
        id?: string;
        status?: { type?: { name?: string } };
        competitions?: Array<{
          competitors?: Array<{ homeAway?: string; score?: string }>;
        }>;
      }>;
    };
    const ev = (data.events ?? []).find((e) => String(e.id) === String(eventId));
    return parseEspnEventScore(ev, fetchedAt);
  } catch {
    return { source: 'espn', homeScore: 0, awayScore: 0, finished: false, fetchedAt };
  }
}

export async function createChainDeps(redis: Redis | null): Promise<ResolverDeps> {
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const wsUrl = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
  const rpc = createSolanaRpc(rpcUrl);
  const rpcSubscriptions = createSolanaRpcSubscriptions(wsUrl);
  const resolver = await loadResolverSigner();

  const [configPda] = await findConfigPda();
  const [op1Pda] = await findOperatorPda({ operatorId: 1n });
  const [op2Pda] = await findOperatorPda({ operatorId: 2n });

  let cachedMarkets: { at: number; items: TrackedMarket[] } | null = null;
  // Fixture-to-source mappings rarely change: cache them (misses too) for 30 minutes.
  const mappingCache = new Map<string, { at: number; value: unknown }>();
  async function cachedGet<T>(key: string): Promise<T | null> {
    if (!redis) return null;
    const hit = mappingCache.get(key);
    if (hit && Date.now() - hit.at < 30 * 60_000) return hit.value as T | null;
    const value = await redis.get<T>(key).catch(() => null);
    mappingCache.set(key, { at: Date.now(), value });
    return value;
  }
  // Only write a pending note when it changes.
  const lastPendingNote = new Map<string, string>();

  async function sendTx(ix: Parameters<typeof appendTransactionMessageInstructions>[0][number]) {
    const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
    const tx = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(resolver, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
      (m) => appendTransactionMessageInstructions([ix], m)
    );
    const signed = await signTransactionMessageWithSigners(tx);
    const sig = getSignatureFromTransaction(signed);
    await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, {
      commitment: 'confirmed',
    });
    return sig;
  }

  return {
    nowSec: () => Math.floor(Date.now() / 1000),
    listMarkets: async () => {
      if (cachedMarkets && Date.now() - cachedMarkets.at < 30_000) {
        return cachedMarkets.items;
      }
      const cfg = await fetchConfig(rpc, configPda).catch(() => null);
      const minMatchSeconds = cfg ? Number(cfg.data.minMatchSeconds) : 6300;
      const accounts = await rpc
        .getProgramAccounts(HUGINN_PROGRAM_ADDRESS, {
          encoding: 'base64',
          filters: [
            {
              memcmp: {
                offset: 0n,
                bytes: Buffer.from(MARKET_DISCRIMINATOR).toString('base64') as never,
                encoding: 'base64',
              },
            },
          ],
        })
        .send();

      const decoder = getMarketDecoder();
      const items: TrackedMarket[] = [];
      for (const acc of accounts) {
        let m;
        try {
          const raw = Buffer.from(acc.account.data[0], 'base64');
          m = decoder.decode(raw);
        } catch {
          continue;
        }
        if (m.operator !== op1Pda && m.operator !== op2Pda) continue;
        items.push({
          marketId: m.marketId.toString(),
          fixtureId: Number(m.fixtureId),
          operatorId: m.operator === op1Pda ? '1' : '2',
          operatorAddress: m.operator,
          marketAddress: acc.pubkey,
          status: m.status as 0 | 1 | 2 | 3 | 4,
          kickoffAt: Number(m.kickoffAt),
          minMatchSeconds,
          proposedAt: Number(m.proposedAt),
          disputeDeadline: Number(m.disputeDeadline),
        });
      }
      cachedMarkets = { at: Date.now(), items };
      return items;
    },
    fetchSources: async (fixtureId) => {
      const fd = await fetchFootballDataScore(fixtureId);
      const tsdbId = await cachedGet<number>(`huginn:fixturemap:${fixtureId}`);
      if (tsdbId) {
        return [fd, await fetchTheSportsDbScore(Number(tsdbId))];
      }

      const espnRaw = await cachedGet<string | { league: string; eventId: string; date?: string }>(
        `huginn:espnmap:${fixtureId}`,
      );
      if (espnRaw) {
        const espn = typeof espnRaw === 'string'
          ? (JSON.parse(espnRaw) as { league: string; eventId: string; date?: string })
          : espnRaw;
        if (espn?.league && espn?.eventId) {
          return [fd, await fetchEspnScore(espn.league, espn.eventId, espn.date)];
        }
      }

      console.warn(`[resolver] warning: no huginn:fixturemap:${fixtureId} or huginn:espnmap:${fixtureId} mapping found in Redis`);
      return [fd, await fetchApiFootballScore(fixtureId)];
    },
    lockMarket: async (m) => {
      const opAddr = address(m.operatorAddress || op1Pda);
      const mktAddr = address(m.marketAddress || (await findMarketPda({ operator: opAddr, marketId: BigInt(m.marketId) }))[0]);
      const current = await fetchMaybeMarket(rpc, mktAddr);
      if (current.exists && current.data.status !== 0) return 'already-locked';
      const ix = getLockMarketInstruction({ operator: opAddr, market: mktAddr });
      return sendTx(ix);
    },
    proposeResult: async (m, outcome) => {
      const opAddr = address(m.operatorAddress || op1Pda);
      const mktAddr = address(m.marketAddress || (await findMarketPda({ operator: opAddr, marketId: BigInt(m.marketId) }))[0]);
      const current = await fetchMaybeMarket(rpc, mktAddr);
      if (current.exists && current.data.status !== 1) return 'already-proposed';
      const ix = getProposeResultInstruction({
        config: configPda,
        operator: opAddr,
        market: mktAddr,
        resolver,
        outcome: outcomeToEnum(outcome),
      });
      return sendTx(ix);
    },
    finalizeMarket: async (m) => {
      const opAddr = address(m.operatorAddress || op1Pda);
      const mktAddr = address(m.marketAddress || (await findMarketPda({ operator: opAddr, marketId: BigInt(m.marketId) }))[0]);
      const current = await fetchMaybeMarket(rpc, mktAddr);
      if (current.exists && current.data.status !== 2) return 'already-finalized';
      const ix = getFinalizeInstruction({ operator: opAddr, market: mktAddr });
      return sendTx(ix);
    },
    saveEvidence: async (evidence) => {
      if (redis) {
        await redis.set(`huginn:evidence:${evidence.marketId}`, JSON.stringify(evidence));
        await redis.del(`huginn:evidence:${evidence.marketId}:pending`);
        lastPendingNote.delete(evidence.marketId);
      }
    },
    savePendingNote: async (marketId, note) => {
      if (redis && lastPendingNote.get(marketId) !== note) {
        await redis.set(`huginn:evidence:${marketId}:pending`, note);
        lastPendingNote.set(marketId, note);
      }
    },
    notifySubscribers: async (fixtureId, eventKey, message) => {
      if (!redis) return;
      const sentKey = `huginn:alerts:sent:${fixtureId}:${eventKey}`;
      const acquired = await redis.set(sentKey, '1', { nx: true, ex: 86400 });
      if (acquired !== 'OK') return;
      const members = await redis.smembers(`huginn:alerts:sub:${fixtureId}`);
      if (!members.length) return;
      let matchTitle = `Match ${fixtureId}`;
      const apiUrl = process.env.HUGINN_API_URL;
      if (apiUrl) {
        try {
          const feedRes = await fetch(`${apiUrl.replace(/\/$/, '')}/api/live`, { signal: AbortSignal.timeout(4000) });
          if (feedRes.ok) {
            const feed = (await feedRes.json()) as { upcoming?: Array<{ id: string | number; home?: string; away?: string }> };
            const found = feed.upcoming?.find((f) => String(f.id) === String(fixtureId));
            if (found?.home && found?.away) matchTitle = `${found.home} vs ${found.away}`;
          }
        } catch {
          // keep fallback title
        }
      }
      const formattedMessage = message.replace(`Match ${fixtureId}`, matchTitle);
      const tgToken = process.env.TELEGRAM_BOT_TOKEN;
      const dcToken = process.env.DISCORD_BOT_TOKEN;
      await Promise.allSettled(
        members.map(async (entry) => {
          const idx = entry.indexOf(':');
          if (idx <= 0) return;
          const platform = entry.slice(0, idx);
          const chatId = entry.slice(idx + 1);
          if (platform === 'telegram' && tgToken) {
            await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ chat_id: chatId, text: formattedMessage }),
              signal: AbortSignal.timeout(5000),
            });
          } else if (platform === 'discord' && dcToken) {
            await fetch(`https://discord.com/api/v10/channels/${encodeURIComponent(chatId)}/messages`, {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                authorization: `Bot ${dcToken}`,
              },
              body: JSON.stringify({ content: formattedMessage }),
              signal: AbortSignal.timeout(5000),
            });
          }
        }),
      );
    },
    getEvidence: async (marketId) => {
      if (!redis) return null;
      const raw = await redis.get<string>(`huginn:evidence:${marketId}`);
      if (!raw) return null;
      return typeof raw === 'string' ? (JSON.parse(raw) as ResolutionEvidence) : (raw as ResolutionEvidence);
    },
    acquireLock: async (marketId) => {
      // One resolver process runs at a time, so Redis locks only cost commands.
      // Set RESOLVER_REDIS_LOCKS=1 if you ever run more than one resolver.
      if (!redis || process.env.RESOLVER_REDIS_LOCKS !== '1') return true;
      const res = await redis.set(`huginn:lock:resolver:${marketId}`, '1', { nx: true, ex: 60 });
      return res === 'OK';
    },
    releaseLock: async (marketId) => {
      if (redis && process.env.RESOLVER_REDIS_LOCKS === '1') {
        await redis.del(`huginn:lock:resolver:${marketId}`);
      }
    },
  };
}

async function seedUpcomingMarkets(): Promise<number> {
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const wsUrl = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
  const operatorId = BigInt(process.env.HUGINN_OPERATOR_ID || '1');
  const usdcMint = address(
    process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH'
  );

  const resolver = await loadResolverSigner();
  const rpc = createSolanaRpc(rpcUrl);
  const rpcSubscriptions = createSolanaRpcSubscriptions(wsUrl);
  const [operatorPda] = await findOperatorPda({ operatorId });

  const provider = new FootballDataProvider();
  const from = new Date();
  const to = new Date(from.getTime() + 4 * 24 * 60 * 60 * 1000);
  const fixtures = await provider.listFixtures({
    sport: 'football',
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  });

  const nowSec = Math.floor(Date.now() / 1000);
  let seeded = 0;

  for (const f of fixtures) {
    const id = Number(f.id);
    const kickoffSec = Math.floor(Date.parse(f.kickoff) / 1000);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isFinite(kickoffSec)) continue;
    if (kickoffSec <= nowSec + 300) continue;

    const marketId = BigInt(id);
    const [marketPda] = await findMarketPda({ operator: operatorPda, marketId });
    const existing = await fetchMaybeMarket(rpc, marketPda);
    if (existing.exists) continue;

    try {
      const ix = await getCreateMarketInstructionAsync({
        operator: operatorPda,
        resolver,
        usdcMint,
        marketId,
        fixtureId: marketId,
        kickoffAt: BigInt(kickoffSec),
      });
      const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
      const tx = pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(resolver, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
        (m) => appendTransactionMessageInstructions([ix], m)
      );
      const signed = await signTransactionMessageWithSigners(tx);
      const sig = getSignatureFromTransaction(signed);
      await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, {
        commitment: 'confirmed',
      });
      seeded += 1;
      console.log(`[resolver] seeded marketId=${id} (${f.home} vs ${f.away}) sig=${sig}`);
    } catch (err) {
      console.error(`[resolver] failed to seed marketId=${id}:`, err);
    }
  }

  return seeded;
}

/**
 * Starts the resolver loop. With `listen: true` it also serves /health on PORT
 * (the standalone huginn-resolver service). The combined backend calls it with
 * `listen: false` and serves its own /health.
 */
export function startResolver({ listen = true }: { listen?: boolean } = {}) {
  const port = Number(process.env.PORT || 3002);
  const redis =
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ? new Redis({
          url: process.env.UPSTASH_REDIS_REST_URL,
          token: process.env.UPSTASH_REDIS_REST_TOKEN,
        })
      : null;

  let lastTickAt: number | null = null;
  let marketsSeen = 0;
  let actionsLastHour = 0;

  if (listen) http
    .createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: true,
            lastTickAt,
            marketsSeen,
            actionsLastHour,
            sources: {
              footballData: Boolean(process.env.FOOTBALL_DATA_API_KEY),
              apiFootball: Boolean(process.env.API_FOOTBALL_KEY || process.env.API_FOOTBALL_API_KEY),
            },
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    })
    .listen(port, '0.0.0.0', () => {
      console.log(`Huginn resolver listening on port ${port} (60s poll interval).`);
    });

  createChainDeps(redis)
    .then((baseDeps) => {
      const deps: ResolverDeps = { ...baseDeps, retryAfter: new Map() };
      let tickInFlight = false;
      let tickCount = 0;
      const runOnce = async () => {
        if (tickInFlight) return;
        tickInFlight = true;
        try {
          if (tickCount % 15 === 0) {
            try {
              const seeded = await seedUpcomingMarkets();
              if (seeded > 0) {
                console.log(`[resolver] seeded ${seeded} new upcoming markets`);
              }
            } catch (err) {
              console.error('[resolver] seedUpcomingMarkets error:', err);
            }
          }
          tickCount += 1;
          const res = await runResolverTick(deps);
          lastTickAt = Math.floor(Date.now() / 1000);
          marketsSeen = res.marketsSeen;
          actionsLastHour += res.actionsTaken;
          console.log(`[resolver] tick complete: marketsSeen=${res.marketsSeen} actions=${res.actionsTaken}`);
        } catch (err) {
          console.error('[resolver] tick error:', err);
        } finally {
          tickInFlight = false;
        }
      };
      void runOnce();
      setInterval(() => void runOnce(), 60_000);
    })
    .catch((err) => {
      console.error('[resolver] failed to initialize chain deps:', err);
    });
}

let onceDeps: Promise<ResolverDeps> | null = null;

/**
 * Runs one resolver pass, for hosts that call it on a schedule instead of
 * keeping a process running. `intervalSec` is how often it is called.
 * Market seeding runs on the call that falls in the first interval of each hour.
 */
export async function runResolverOnce({ intervalSec = 300 }: { intervalSec?: number } = {}) {
  if (!onceDeps) {
    const redis =
      process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
        ? new Redis({
            url: process.env.UPSTASH_REDIS_REST_URL,
            token: process.env.UPSTASH_REDIS_REST_TOKEN,
          })
        : null;
    onceDeps = createChainDeps(redis).catch((err) => {
      onceDeps = null;
      throw err;
    });
  }
  const deps: ResolverDeps = { ...(await onceDeps), checkWindowSec: intervalSec };
  let seeded = 0;
  if (Math.floor(Date.now() / 1000) % 3600 < intervalSec) {
    seeded = await seedUpcomingMarkets().catch((err) => {
      console.error('[resolver] seedUpcomingMarkets error:', err);
      return 0;
    });
  }
  const res = await runResolverTick(deps);
  return { ...res, seeded };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startResolver();
}
