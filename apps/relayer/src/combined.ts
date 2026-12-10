/**
 * Huginn backend in one process: relayer + Telegram webhook + Discord
 * interactions + resolver loop, on one port.
 *
 * Paths do not overlap, so requests are routed by path:
 *   /telegram/webhook        -> Telegram adapter
 *   /discord/interactions    -> Discord adapter
 *   /health                  -> combined health check
 *   everything else          -> relayer (/bets, /claim, /positions, /faucet)
 *
 * Running these as one service instead of four keeps Huginn inside one
 * Render instance (one paid instance, or one free instance's monthly hours).
 * Each part only starts if its env vars are set, so a missing token takes
 * down that part only.
 */
import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRelayerServer } from './server.ts';
import { startResolver } from '../../resolver/src/worker.ts';
// @ts-ignore plain JS workspace package without type declarations
import { createTelegramServer } from '../../../packages/adapters/telegram/src/server.js';
// @ts-ignore plain JS workspace package without type declarations
import { createDiscordServer } from '../../../packages/adapters/discord/src/server.js';
// @ts-ignore plain JS workspace package without type declarations
import { registerDiscordCommands } from '../../../packages/adapters/discord/scripts/register-commands.js';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

function handlerOf(server: http.Server): Handler {
  const [listener] = server.listeners('request') as Handler[];
  if (!listener) throw new Error('server has no request listener');
  return listener;
}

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
    console.error('[combined] Telegram adapter not started:', err);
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
      }),
    );
    registerDiscordCommands().catch((err: unknown) => {
      console.error('[combined] Discord command registration failed:', err);
    });
  } catch (err) {
    console.error('[combined] Discord adapter not started:', err);
  }
}
parts.discord = discord ? 'on' : 'off';

if (process.env.RESOLVER_KEYPAIR || process.env.DEPLOYER_KEYPAIR) {
  startResolver({ listen: false });
  parts.resolver = 'on';
} else {
  parts.resolver = 'off';
}

const server = http.createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, parts }));
    return;
  }
  if (path.startsWith('/telegram/')) {
    if (telegram) return telegram(req, res);
  } else if (path.startsWith('/discord/')) {
    if (discord) return discord(req, res);
  } else {
    return relayer(req, res);
  }
  res.writeHead(503, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error: 'This part of Huginn is not configured' }));
});

const port = Number(process.env.PORT || 3001);
server.listen(port, '0.0.0.0', () => {
  console.log(`Huginn backend listening on port ${port}: ${JSON.stringify(parts)}`);
});
