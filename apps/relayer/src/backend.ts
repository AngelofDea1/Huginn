/**
 * Huginn's backend as one request handler: relayer + Telegram webhook +
 * Discord interactions (+ a resolver pass on a schedule). Used by
 * combined.ts (one always-on process) and by api/index.ts (a serverless
 * function called per request).
 *
 * Routes (they do not overlap):
 *   GET  /health                 -> which parts are configured
 *   POST /telegram/webhook       -> Telegram adapter
 *   POST /discord/interactions   -> Discord adapter
 *   POST /resolver/tick          -> one resolver pass (needs CRON_SECRET)
 *   anything else                -> relayer (/bets, /claim, /positions, /faucet)
 */
import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse, Server } from 'node:http';
import { createRelayerServer } from './server.ts';
import { runResolverOnce } from '../../resolver/src/worker.ts';
// @ts-ignore plain JS workspace package without type declarations
import { createTelegramServer } from '../../../packages/adapters/telegram/src/server.js';
// @ts-ignore plain JS workspace package without type declarations
import { createDiscordServer } from '../../../packages/adapters/discord/src/server.js';

export type Handler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;

function handlerOf(server: Server): Handler {
  const [listener] = server.listeners('request') as Handler[];
  if (!listener) throw new Error('server has no request listener');
  return listener;
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function bearerMatches(header: string | undefined, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? '');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export interface BackendOptions {
  /** Keeps background work alive after a reply is sent (serverless waitUntil). */
  defer?: (promise: Promise<unknown>) => unknown;
  /** Seconds between scheduled /resolver/tick calls. */
  resolverIntervalSec?: number;
}

export function createBackendHandler(options: BackendOptions = {}) {
  const parts: Record<string, 'on' | 'off'> = {};

  const relayer = handlerOf(createRelayerServer());
  parts.relayer = 'on';

  let telegram: Handler | null = null;
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET) {
    try {
      telegram = handlerOf(
        createTelegramServer({
          botToken: process.env.TELEGRAM_BOT_TOKEN,
          webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
        }),
      );
    } catch (err) {
      console.error('[backend] Telegram adapter not started:', err);
    }
  }
  parts.telegram = telegram ? 'on' : 'off';

  let discord: Handler | null = null;
  if (process.env.DISCORD_PUBLIC_KEY) {
    try {
      discord = handlerOf(
        createDiscordServer({
          publicKey: process.env.DISCORD_PUBLIC_KEY,
          apiUrl: process.env.HUGINN_API_URL,
          ...(options.defer ? { defer: options.defer } : {}),
        }),
      );
    } catch (err) {
      console.error('[backend] Discord adapter not started:', err);
    }
  }
  parts.discord = discord ? 'on' : 'off';

  const cronSecret = process.env.CRON_SECRET ?? '';
  parts.resolverTick =
    cronSecret && (process.env.RESOLVER_KEYPAIR || process.env.DEPLOYER_KEYPAIR) ? 'on' : 'off';

  const handler: Handler = async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, parts });
    }
    if (path === '/resolver/tick') {
      if (parts.resolverTick !== 'on') return sendJson(res, 503, { error: 'Resolver is not configured' });
      if (req.method !== 'POST' && req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
      if (!bearerMatches(req.headers.authorization, cronSecret)) return sendJson(res, 401, { error: 'Unauthorized' });
      try {
        const result = await runResolverOnce({ intervalSec: options.resolverIntervalSec ?? 300 });
        return sendJson(res, 200, { ok: true, ...result });
      } catch (err) {
        console.error('[backend] resolver tick failed:', err);
        return sendJson(res, 500, { error: 'Resolver tick failed' });
      }
    }
    if (path.startsWith('/telegram/')) {
      if (telegram) return telegram(req, res);
      return sendJson(res, 503, { error: 'Telegram is not configured' });
    }
    if (path.startsWith('/discord/')) {
      if (discord) return discord(req, res);
      return sendJson(res, 503, { error: 'Discord is not configured' });
    }
    return relayer(req, res);
  };

  return { handler, parts };
}
