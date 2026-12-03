import http from 'node:http';
import crypto from 'node:crypto';

export interface RelayerBetRequest {
  userId: string;
  platform: 'telegram' | 'discord' | 'whatsapp';
  wallet: string;
  operatorId: string;
  marketId: string;
  outcome: 'HOME' | 'DRAW' | 'AWAY';
  amount: number;
  kickoffAt: number;
  idempotencyKey: string;
}

export interface RelayerOptions {
  internalToken?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  now?: () => number;
  submitBet?: (req: RelayerBetRequest) => Promise<{ signature: string }>;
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
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('MarketClosed') || msg.includes('MarketLocked')) {
    return 'Betting is closed for this match.';
  }
  if (msg.includes('BetTooSmall')) {
    return 'Minimum bet is 1 USDC.';
  }
  if (msg.includes('ExceedsCap') || msg.includes('DailyCap')) {
    return 'Bet exceeds your chat key limit.';
  }
  if (msg.includes('InsufficientBalance')) {
    return 'Insufficient vault balance. Deposit test USDC on /account.';
  }
  if (msg.includes('KeyExpired') || msg.includes('InvalidAuthority')) {
    return 'Chat key expired or revoked. Set a new one on /account.';
  }
  return 'Bet could not be submitted. Please try again.';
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
    (async () => {
      throw new Error('Relayer RPC submission not configured');
    });

  return http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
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
      body.amount < 1
    ) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid bet request' }));
      return;
    }

    const cached = idempotencyCache.get(body.idempotencyKey);
    if (cached) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, signature: cached.signature, deduplicated: true }));
      return;
    }

    if (Math.floor(now() / 1000) >= body.kickoffAt) {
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
      idempotencyCache.set(body.idempotencyKey, result);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, signature: result.signature }));
    } catch (err) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: mapProgramError(err) }));
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 3001);
  const server = createRelayerServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Huginn relayer listening on port ${port}`);
  });
}
