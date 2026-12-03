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
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit';
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from '@solana-program/token';
import {
  findMarketPda,
  findOperatorPda,
  findUserVaultPda,
  getPlaceBetInstructionAsync,
} from '@huginn/chain-client';
import { Redis } from '@upstash/redis';
import { decryptChatKey } from '../../../packages/core/src/chatKeyCrypto.ts';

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
    (async (bet: RelayerBetRequest) => {
      const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
      const wsUrl = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
      const usdcMint = address(
        process.env.HUGINN_USDC_MINT || 'GfiYqgfx9F6Z4Vxy1jJqTAXitnnMRjT6p2Ku9n85wqSZ'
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
      const encryptedChatKey = await redis.get<string>(`huginn:chat_key:${bet.wallet}`);
      if (!encryptedChatKey) {
        throw new Error('KeyExpired');
      }
      const chatKeyBytes = JSON.parse(decryptChatKey(encryptedChatKey, chatKeySecret));
      const actor = await createKeyPairSignerFromBytes(Uint8Array.from(chatKeyBytes));

      const [operator] = await findOperatorPda({ operatorId: BigInt(1) });
      const [market] = await findMarketPda({ operator, marketId: BigInt(bet.marketId) });
      const owner = address(bet.wallet);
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

      const outcomeIndex = bet.outcome === 'HOME' ? 0 : bet.outcome === 'DRAW' ? 1 : 2;
      const amountBaseUnits = BigInt(Math.round(bet.amount * 1_000_000));

      const ix = await getPlaceBetInstructionAsync({
        actor,
        payer,
        market,
        userVault,
        userVaultTokenAccount,
        marketTokenAccount,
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
