import http from 'node:http';
import crypto from 'node:crypto';

export interface RelayerBetRequest {
  userId: string;
  wallet: string;
  operatorId: string;
  marketId: string;
  outcome: 'HOME' | 'DRAW' | 'AWAY';
  amount: number;
  kickoffAt: number;
}

export interface RelayerOptions {
  internalToken?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  now?: () => number;
  submitBet?: (req: RelayerBetRequest) => Promise<{ signature: string }>;
}

export function createRelayerServer(options: RelayerOptions = {}) {
  const internalToken = options.internalToken ?? process.env.HUGINN_INTERNAL_API_TOKEN ?? '';
  const rateLimitMax = options.rateLimitMax ?? 5;
  const rateLimitWindowMs = options.rateLimitWindowMs ?? 60_000;
  const now = options.now ?? (() => Date.now());
  const userHits = new Map<string, number[]>();

  const submitBet =
    options.submitBet ??
    (async (bet: RelayerBetRequest) => ({
      signature: `devnet-${crypto.randomBytes(16).toString('hex')}-${bet.marketId}`,
    }));

  return http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method !== 'POST' || req.url !== '/relayer/bet') {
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
    if (auth !== `Bearer ${internalToken}`) {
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

    if (Math.floor(now() / 1000) >= body.kickoffAt) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Market has already kicked off' }));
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

    const result = await submitBet(body);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, signature: result.signature }));
  });
}
