/**
 * Huginn backend as one Vercel function (Hobby plan, free): relayer,
 * Telegram webhook, Discord interactions and the scheduled resolver pass.
 * vercel.json sends every path here. cron-job.org calls /resolver/tick
 * every 5 minutes with the CRON_SECRET bearer token.
 *
 * Set NODEJS_HELPERS=0 in the Vercel project so the request body stays a
 * raw stream (Discord signature checks need the exact bytes).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { waitUntil } from '@vercel/functions';
import { createBackendHandler } from '../apps/relayer/src/backend.ts';

const { handler } = createBackendHandler({
  defer: (promise) => waitUntil(promise),
  resolverIntervalSec: 300,
});

export default function huginnBackend(req: IncomingMessage, res: ServerResponse) {
  return handler(req, res);
}
