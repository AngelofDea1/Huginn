import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  getBase64Encoder,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit';
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstructionAsync,
  getMintToInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';
import {
  fetchConfig,
  fetchMaybeMarket,
  findConfigPda,
  findMarketPda,
  findOperatorPda,
  findUserVaultPda,
  findPositionPda,
  getClaimInstructionAsync,
  getRefundInstructionAsync,
  getPlaceBetInstructionAsync,
  getPositionDecoder,
  HUGINN_PROGRAM_ADDRESS,
} from '@huginn/chain-client';
import { Redis } from '@upstash/redis';
import { decryptChatKey } from '../../../packages/core/src/chatKeyCrypto.ts';

export interface RelayerBetRequest {
  userId: string;
  platform: 'telegram' | 'discord';
  wallet?: string;
  operatorId?: string;
  marketId: string;
  outcome: 'HOME' | 'DRAW' | 'AWAY';
  amount: number;
  kickoffAt?: number;
  idempotencyKey: string;
}

export interface RelayerOptions {
  internalToken?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  now?: () => number;
  submitBet?: (req: RelayerBetRequest) => Promise<{ signature: string }>;
  mintTestUsdc?: (wallet: string) => Promise<{ signature: string; amount: string }>;
  fetchPositions?: (req: { platform: string; platformUserId: string }) => Promise<Array<{ marketId: string; outcome: string; amountUsdc: string; status: string }>>;
  claimWinnings?: (req: { platform?: string; platformUserId?: string; marketId?: string }) => Promise<{ claimedUsdc: number; signature?: string; message?: string }>;
}

function safeBearerMatch(authHeader: string, expectedToken: string): boolean {
  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) return false;
  const provided = Buffer.from(authHeader.slice(prefix.length));
  const expected = Buffer.from(expectedToken);
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

export function mapProgramError(err: unknown): string {
  const errObj = err as { message?: string; context?: { logs?: string[] }; cause?: { context?: { code?: number } } } | null;
  const logs = Array.isArray(errObj?.context?.logs) ? errObj.context.logs.join(' ') : '';
  const code = errObj?.cause?.context?.code !== undefined ? String(errObj.cause.context.code) : '';
  const msg = [err instanceof Error ? err.message : String(err), logs, code].join(' ');
  if (msg.includes('MarketClosed') || msg.includes('MarketLocked')) {
    return 'Betting is closed for this match.';
  }
  if (msg.includes('NotLinked')) {
    return 'Link your wallet first. Open Portfolio on the website and connect this chat.';
  }
  if (msg.includes('BetTooSmall')) {
    return 'Minimum bet is 1 USDC.';
  }
  if (msg.includes('ExceedsCap') || msg.includes('DailyCap') || msg.includes('PerBetCapExceeded') || msg.includes('6015') || msg.includes('0x177f')) {
    return 'Bet exceeds your chat key limit.';
  }
  if (msg.includes('InsufficientBalance')) {
    return 'Insufficient vault balance. Deposit test USDC on the Portfolio page.';
  }
  if (msg.includes('KeyExpired') || msg.includes('InvalidAuthority')) {
    return 'Chat key expired or revoked. Set a new one on the Portfolio page.';
  }
  if (msg.includes('AccountNotInitialized')) {
    return 'This market is not open on-chain yet.';
  }
  return 'Bet could not be submitted. Please try again.';
}


const FAUCET_AMOUNT_BASE_UNITS = 100n * 1_000_000n;
const FAUCET_COOLDOWN_SECONDS = 24 * 60 * 60;

/** Mints 100 test USDC to a wallet once per day. Devnet only. */
export async function mintTestUsdc(walletValue: string): Promise<{ signature: string; amount: string }> {
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const wsUrl = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
  const mint = address(process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH');
  const raw = process.env.FAUCET_KEYPAIR;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!raw || !redisUrl || !redisToken) throw new Error('Faucet is not configured');

  const owner = address(walletValue);
  const redis = new Redis({ url: redisUrl, token: redisToken });
  const claimed = await redis.set(`huginn:faucet:${owner}`, '1', { nx: true, ex: FAUCET_COOLDOWN_SECONDS });
  if (!claimed) throw new Error('FaucetCooldown');

  try {
    const secretBytes = raw.trim().startsWith('[') ? JSON.parse(raw) : JSON.parse(fs.readFileSync(raw, 'utf8'));
    const authority = await createKeyPairSignerFromBytes(Uint8Array.from(secretBytes));
    const [token] = await findAssociatedTokenPda({ mint, owner, tokenProgram: TOKEN_PROGRAM_ADDRESS });
    const createAta = await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: authority, mint, owner });
    const mintTo = getMintToInstruction({ mint, token, mintAuthority: authority, amount: FAUCET_AMOUNT_BASE_UNITS });

    const rpc = createSolanaRpc(rpcUrl);
    const rpcSubscriptions = createSolanaRpcSubscriptions(wsUrl);
    const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
    const tx = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(authority, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
      (m) => appendTransactionMessageInstructions([createAta, mintTo], m)
    );
    const signed = await signTransactionMessageWithSigners(tx);
    await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, { commitment: 'confirmed' });
    return { signature: String(getSignatureFromTransaction(signed)), amount: '100' };
  } catch (err) {
    await redis.del(`huginn:faucet:${owner}`);
    throw err;
  }
}

export function createRelayerServer(options: RelayerOptions = {}) {
  const internalToken = options.internalToken ?? process.env.HUGINN_INTERNAL_API_TOKEN ?? '';
  const rateLimitMax = options.rateLimitMax ?? 5;
  const rateLimitWindowMs = options.rateLimitWindowMs ?? 60_000;
  const now = options.now ?? (() => Date.now());
  const userHits = new Map<string, number[]>();
  const idempotencyCache = new Map<string, { signature: string }>();

  const submitBet =
    options.submitBet ??
    (async (bet: RelayerBetRequest) => {
      const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
      const wsUrl = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
      const usdcMint = address(
        process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH'
      );
      const relayerKeypairRaw = process.env.RELAYER_KEYPAIR;
      const chatKeySecret = process.env.CHAT_KEY_SECRET;
      const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
      const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

      if (!relayerKeypairRaw || !chatKeySecret || !redisUrl || !redisToken) {
        throw new Error('Relayer RPC submission not configured');
      }

      const secretBytes = relayerKeypairRaw.trim().startsWith('[')
        ? JSON.parse(relayerKeypairRaw)
        : JSON.parse(fs.readFileSync(relayerKeypairRaw, 'utf8'));
      const payer = await createKeyPairSignerFromBytes(Uint8Array.from(secretBytes));

      const redis = new Redis({ url: redisUrl, token: redisToken });
      const walletAddress =
        bet.wallet ??
        (await redis.get<string>(`huginn:profile:identity:${bet.platform}:${bet.userId}`));
      if (!walletAddress) {
        throw new Error('NotLinked');
      }
      const encryptedChatKey = await redis.get<string>(`huginn:chat_key:${walletAddress}`);
      if (!encryptedChatKey) {
        throw new Error('KeyExpired');
      }
      const chatKeyBytes = JSON.parse(decryptChatKey(encryptedChatKey, chatKeySecret));
      const actor = await createKeyPairSignerFromBytes(Uint8Array.from(chatKeyBytes));

      const [operator] = await findOperatorPda({ operatorId: bet.operatorId ? BigInt(bet.operatorId) : BigInt(1) });
      const [market] = await findMarketPda({ operator, marketId: BigInt(bet.marketId) });
      const owner = address(walletAddress);
      const [userVault] = await findUserVaultPda({ owner });
      const [userVaultTokenAccount] = await findAssociatedTokenPda({
        mint: usdcMint,
        owner: userVault,
        tokenProgram: TOKEN_PROGRAM_ADDRESS,
      });
      const [marketTokenAccount] = await findAssociatedTokenPda({
        mint: usdcMint,
        owner: market,
        tokenProgram: TOKEN_PROGRAM_ADDRESS,
      });

      const [position] = await findPositionPda({ market, owner });
      const outcomeIndex = bet.outcome === 'HOME' ? 0 : bet.outcome === 'DRAW' ? 1 : 2;
      const amountBaseUnits = BigInt(Math.round(bet.amount * 1_000_000));

      const ix = await getPlaceBetInstructionAsync({
        actor,
        payer,
        market,
        userVault,
        userVaultTokenAccount,
        marketTokenAccount,
        position,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ADDRESS,
        marketId: BigInt(bet.marketId),
        outcome: outcomeIndex,
        amount: amountBaseUnits,
      });

      const rpc = createSolanaRpc(rpcUrl);
      const rpcSubscriptions = createSolanaRpcSubscriptions(wsUrl);
      const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
      const tx = pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(payer, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
        (m) => appendTransactionMessageInstructions([ix], m)
      );
      const signed = await signTransactionMessageWithSigners(tx);
      const signature = getSignatureFromTransaction(signed);
      await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, {
        commitment: 'confirmed',
      });
      return { signature: String(signature) };
    });

  return http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/faucet') {
      if (!internalToken || !safeBearerMatch(req.headers.authorization ?? '', internalToken)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      try {
        const { wallet } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { wallet?: string };
        if (!wallet || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet)) {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid wallet address.' }));
          return;
        }
        const result = await (options.mintTestUsdc ?? mintTestUsdc)(wallet);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, ...result }));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[relayer] /faucet failed:', message);

        if (message === 'FaucetCooldown') {
          res.writeHead(429, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'You already received test USDC today. Try again in 24 hours.' }));
          return;
        }
        if (err instanceof SyntaxError) {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
          return;
        }
        if (/empty|insufficient/i.test(message)) {
          res.writeHead(503, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'The test USDC faucet is temporarily empty.' }));
          return;
        }
        if (/misconfigured|not configured|missing/i.test(message)) {
          res.writeHead(503, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'The test USDC faucet is not configured.' }));
          return;
        }

        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'The faucet could not send test USDC right now.' }));
      }
      return;
    }

    if (req.method === 'GET' && req.url?.startsWith('/positions')) {
      if (!internalToken || !safeBearerMatch(req.headers.authorization ?? '', internalToken)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
      const url = new URL(req.url, 'http://localhost');
      const platform = url.searchParams.get('platform') ?? '';
      const platformUserId = url.searchParams.get('platformUserId') ?? '';
      try {
        const positions = options.fetchPositions
          ? await options.fetchPositions({ platform, platformUserId })
          : await defaultFetchPositions(platform, platformUserId, internalToken);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, positions }));
      } catch (err) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to fetch positions' }));
      }
      return;
    }

    if (req.method === 'POST' && req.url === '/claim') {
      if (!internalToken || !safeBearerMatch(req.headers.authorization ?? '', internalToken)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
          platform?: string;
          platformUserId?: string;
          marketId?: string;
        };
        if (!body.platform || !body.platformUserId) {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'platform and platformUserId are required.' }));
          return;
        }
        const result = options.claimWinnings
          ? await options.claimWinnings(body)
          : await defaultClaimWinnings(body.platform, body.platformUserId, body.marketId, internalToken);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, ...result }));
      } catch (err) {
        console.error('[relayer] /claim failed:', err instanceof Error ? err.message : String(err));
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Could not process claim.' }));
      }
      return;
    }

    if (req.method !== 'POST' || req.url !== '/bets') {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }

    if (!internalToken) {
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'HUGINN_INTERNAL_API_TOKEN is not configured' }));
      return;
    }

    const auth = req.headers.authorization ?? '';
    if (!safeBearerMatch(auth, internalToken)) {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    let body: RelayerBetRequest;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }

    if (
      !body.userId ||
      !body.marketId ||
      !body.idempotencyKey ||
      !['HOME', 'DRAW', 'AWAY'].includes(body.outcome) ||
      typeof body.amount !== 'number' ||
      !Number.isFinite(body.amount) ||
      body.amount < 1
    ) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid bet request' }));
      return;
    }

    const idempotencyScopeKey = `${body.userId}:${body.idempotencyKey}`;
    const cached = idempotencyCache.get(idempotencyScopeKey);
    if (cached) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, signature: cached.signature, deduplicated: true }));
      return;
    }

    if (typeof body.kickoffAt === 'number' && Math.floor(now() / 1000) >= body.kickoffAt) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Betting is closed for this match.' }));
      return;
    }

    const windowStart = now() - rateLimitWindowMs;
    const recent = (userHits.get(body.userId) ?? []).filter((t) => t > windowStart);
    if (recent.length >= rateLimitMax) {
      res.writeHead(429, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Rate limit exceeded' }));
      return;
    }
    recent.push(now());
    userHits.set(body.userId, recent);

    try {
      const result = await submitBet(body);
      if (idempotencyCache.size >= 10_000) {
        const oldest = idempotencyCache.keys().next().value;
        if (oldest !== undefined) idempotencyCache.delete(oldest);
      }
      idempotencyCache.set(idempotencyScopeKey, result);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, signature: result.signature }));
    } catch (err) {
      console.error('[relayer] submitBet failed:', err);
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: mapProgramError(err) }));
    }
  });
}

const MARKET_STATUS_LABELS: Record<number, string> = {
  0: 'Open',
  1: 'Locked',
  2: 'Proposed',
  3: 'Finalized',
  4: 'Cancelled',
};
const OUTCOME_LABELS = ['HOME', 'DRAW', 'AWAY'] as const;

async function resolveWalletForChat(platform: string, platformUserId: string, internalToken: string): Promise<string | null> {
  const profileApiUrl = process.env.HUGINN_PROFILE_API_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.huginnhq.xyz';
  if (!platform || !platformUserId) return null;
  try {
    const url = new URL(`/api/huginn/chat-profile?platform=${encodeURIComponent(platform)}&userId=${encodeURIComponent(platformUserId)}`, profileApiUrl);
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${internalToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { wallet?: string | null; profile?: { wallet?: string | null } };
    return data?.wallet ?? data?.profile?.wallet ?? null;
  } catch {
    return null;
  }
}

async function defaultFetchPositions(
  platform: string,
  platformUserId: string,
  internalToken: string,
): Promise<Array<{ marketId: string; outcome: string; amountUsdc: string; status: string }>> {
  const wallet = await resolveWalletForChat(platform, platformUserId, internalToken);
  if (!wallet) return [];

  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const rpc = createSolanaRpc(rpcUrl);
  const accounts = await rpc
    .getProgramAccounts(HUGINN_PROGRAM_ADDRESS, {
      encoding: 'base64',
      filters: [{ memcmp: { offset: 8n, bytes: wallet as never, encoding: 'base58' } }],
    })
    .send();

  const decoder = getPositionDecoder();
  const base64 = getBase64Encoder();
  const results: Array<{ marketId: string; title?: string; outcome: string; amountUsdc: string; status: string }> = [];

  const profileApiUrl = process.env.HUGINN_PROFILE_API_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.huginnhq.xyz';
  let marketNames = new Map<string, string>();
  try {
    const namesRes = await fetch(new URL('/api/huginn/markets', profileApiUrl), { signal: AbortSignal.timeout(4000) });
    if (namesRes.ok) {
      const namesData = (await namesRes.json()) as { markets?: Array<{ fixtureId?: string; home?: string; away?: string }> };
      for (const m of namesData.markets ?? []) {
        if (m.fixtureId && m.home && m.away) {
          marketNames.set(String(m.fixtureId), `${m.home} vs ${m.away}`);
        }
      }
    }
  } catch {
    // fallback to fixtureId if markets feed is unreachable
  }

  for (const account of accounts) {
    let pos;
    try {
      pos = decoder.decode(base64.encode(account.account.data[0]));
    } catch {
      continue;
    }
    if (pos.owner !== wallet || pos.stakes.every((s) => s === 0n)) continue;
    const market = await fetchMaybeMarket(rpc, address(pos.market));
    if (!market.exists) continue;
    const rawStatus = MARKET_STATUS_LABELS[market.data.status] ?? 'Unknown';
    const fixtureId = String(market.data.fixtureId);
    let title = marketNames.get(fixtureId);
    if (!title) {
      try {
        const vRes = await fetch(new URL(`/api/huginn/verify/${fixtureId}`, profileApiUrl), { signal: AbortSignal.timeout(2500) });
        if (vRes.ok) {
          const vData = (await vRes.json()) as { home?: string; away?: string; fixture?: { home?: string; away?: string } };
          const home = vData.home ?? vData.fixture?.home;
          const away = vData.away ?? vData.fixture?.away;
          if (home && away) {
            title = `${home} vs ${away}`;
            marketNames.set(fixtureId, title);
          }
        }
      } catch {
        // fallback to fixtureId
      }
    }
    pos.stakes.forEach((stake, idx) => {
      if (stake > 0n) {
        let status = rawStatus;
        if (market.data.status === 3) {
          status = pos.settled ? 'Claimed' : Number(market.data.outcome) === idx ? 'Won' : 'Lost';
        } else if (market.data.status === 4) {
          status = pos.settled ? 'Refunded' : 'Refundable';
        }
        results.push({
          marketId: fixtureId,
          ...(title ? { title } : {}),
          outcome: OUTCOME_LABELS[idx] ?? String(idx),
          amountUsdc: (Number(stake) / 1_000_000).toFixed(2),
          status,
        });
      }
    });
  }
  return results;
}

async function defaultClaimWinnings(
  platform: string | undefined,
  platformUserId: string | undefined,
  marketId: string | undefined,
  internalToken: string,
): Promise<{ claimedUsdc: number; signature?: string; message?: string }> {
  if (!platform || !platformUserId) {
    return { claimedUsdc: 0, message: 'Link your wallet first with /link.' };
  }
  const wallet = await resolveWalletForChat(platform, platformUserId, internalToken);
  if (!wallet) {
    return { claimedUsdc: 0, message: 'No linked wallet found. Run /link first.' };
  }

  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const wsUrl = rpcUrl.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
  const rpc = createSolanaRpc(rpcUrl);
  const rpcSubscriptions = createSolanaRpcSubscriptions(wsUrl);
  const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

  const keypairPath = process.env.RELAYER_KEYPAIR_PATH;
  const keypairEnv = process.env.RELAYER_KEYPAIR || process.env.RELAYER_KEYPAIR_JSON;
  const rawKeypair = keypairEnv
    ? (keypairEnv.trim().startsWith('[') ? keypairEnv : fs.readFileSync(keypairEnv, 'utf8'))
    : keypairPath
      ? fs.readFileSync(keypairPath, 'utf8')
      : null;
  const secretBytes = rawKeypair ? new Uint8Array(JSON.parse(rawKeypair) as number[]) : null;
  if (!secretBytes) {
    return { claimedUsdc: 0, message: 'Relayer keypair is not configured.' };
  }
  const relayerSigner = await createKeyPairSignerFromBytes(secretBytes);

  const accounts = await rpc
    .getProgramAccounts(HUGINN_PROGRAM_ADDRESS, {
      encoding: 'base64',
      filters: [{ memcmp: { offset: 8n, bytes: wallet as never, encoding: 'base58' } }],
    })
    .send();

  const decoder = getPositionDecoder();
  const base64 = getBase64Encoder();

  for (const account of accounts) {
    let pos;
    try {
      pos = decoder.decode(base64.encode(account.account.data[0]));
    } catch {
      continue;
    }
    if (pos.owner !== wallet || pos.settled || pos.stakes.every((s) => s === 0n)) continue;
    const market = await fetchMaybeMarket(rpc, address(pos.market));
    if (!market.exists) continue;
    const isRefundable = market.data.status === 4;
    const winningIndex = Number(market.data.outcome);
    const isWinner =
      market.data.status === 3 &&
      winningIndex >= 0 &&
      winningIndex < 3 &&
      (pos.stakes[winningIndex] ?? 0n) > 0n;
    if (!isRefundable && !isWinner) continue;
    if (marketId && String(market.data.fixtureId) !== marketId) continue;

    const ownerAddr = address(wallet);
    const usdcMint = address(process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH');
    const [configPda] = await findConfigPda();
    const config = await fetchConfig(rpc, configPda);
    const [feeTreasuryTokenAccount] = await findAssociatedTokenPda({
      mint: usdcMint,
      owner: config.data.feeTreasury,
      tokenProgram: TOKEN_PROGRAM_ADDRESS,
    });
    const [userVault] = await findUserVaultPda({ owner: ownerAddr });
    const ix = isRefundable
      ? await getRefundInstructionAsync({
          owner: ownerAddr,
          market: address(pos.market),
          userVault,
          position: address(account.pubkey),
          usdcMint,
        })
      : await getClaimInstructionAsync({
          payer: relayerSigner,
          owner: ownerAddr,
          operator: market.data.operator,
          market: address(pos.market),
          userVault,
          position: address(account.pubkey),
          feeTreasuryTokenAccount,
          usdcMint,
        });

    const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
    const tx = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(relayerSigner, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
      (m) => appendTransactionMessageInstructions([ix], m),
    );
    const signedTx = await signTransactionMessageWithSigners(tx);
    await sendAndConfirm(signedTx as never, { commitment: 'confirmed' });
    const signature = getSignatureFromTransaction(signedTx);
    let matchLabel = `Match ${market.data.fixtureId}`;
    try {
      const fdKey = process.env.FOOTBALL_DATA_API_KEY;
      if (fdKey) {
        const fdRes = await fetch(`https://api.football-data.org/v4/matches/${market.data.fixtureId}`, {
          headers: { 'X-Auth-Token': fdKey },
          signal: AbortSignal.timeout(4000),
        });
        if (fdRes.ok) {
          const fdData = (await fdRes.json()) as { homeTeam?: { name?: string }; awayTeam?: { name?: string } };
          if (fdData.homeTeam?.name && fdData.awayTeam?.name) {
            matchLabel = `${fdData.homeTeam.name} vs ${fdData.awayTeam.name}`;
          }
        }
      }
    } catch {
      // keep fallback
    }
    return {
      claimedUsdc: 1,
      signature,
      message: `Claimed winnings for ${matchLabel} to your vault.`,
    };
  }

  return { claimedUsdc: 0, message: 'No finalized claimable winnings found.' };
}

if (process.argv[1]?.endsWith('server.ts')) {
  const port = Number(process.env.PORT || 3001);
  const server = createRelayerServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Huginn relayer listening on port ${port}`);
  });
}
