/**
 * Huginn backend in one always-on process: relayer, Telegram webhook,
 * Discord interactions and the resolver loop, on one port. Routing lives in
 * backend.ts.
 */
import http from 'node:http';
import { createBackendHandler } from './backend.ts';
import { startResolver } from '../../resolver/src/worker.ts';
// @ts-ignore plain JS workspace package without type declarations
import { registerDiscordCommands } from '../../../packages/adapters/discord/scripts/register-commands.js';

const { handler, parts } = createBackendHandler();

if (parts.discord === 'on') {
  registerDiscordCommands().catch((err: unknown) => {
    console.error('[combined] Discord command registration failed:', err);
  });
}

if (process.env.RESOLVER_KEYPAIR || process.env.DEPLOYER_KEYPAIR) {
  startResolver({ listen: false });
  parts.resolver = 'on';
} else {
  parts.resolver = 'off';
}

const port = Number(process.env.PORT || 3001);
http.createServer((req, res) => void handler(req, res)).listen(port, '0.0.0.0', () => {
  console.log(`Huginn backend listening on port ${port}: ${JSON.stringify(parts)}`);
});
