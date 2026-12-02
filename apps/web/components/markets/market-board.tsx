"use client";

import { useEffect, useState } from "react";
import { useClient, useSendTransaction } from "@solana/react";
import {
  useConnect,
  useConnectedWallet,
  useWallets,
} from "@solana/kit-plugin-wallet/react";
import {
  address,
  type Address,
} from "@solana/kit";
import {
  fetchMaybeUserVault,
  findPositionPda,
  findUserVaultPda,
  getPlaceBetInstructionAsync,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import type { HuginnSolanaClient } from "@/lib/solana-client";
import { findAssociatedTokenAddress, formatUsdcAmount, parseUsdcAmount, TOKEN_PROGRAM_ADDRESS } from "@/lib/huginn-chain";

type MarketPreview = {
  address: Address;
  fixtureId: string;
  kickoff: string;
  home: string;
  away: string;
  pools: string[];
};

type MarketResponse = {
  configured?: boolean;
  paused?: boolean;
  cluster?: string;
  usdcMint?: Address;
  perUserCap?: string;
  feeBps?: number;
  markets?: MarketPreview[];
  fixtures?: Array<{ id: string | null; home: string; away: string; kickoff: string }>;
  error?: string;
};

const outcomes = ["Home", "Draw", "Away"] as const;

function apiError(payload: unknown, fallback: string) {
  return payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
    ? payload.error
    : fallback;
}

export function MarketBoard() {
  const client = useClient<HuginnSolanaClient>();
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const connect = useConnect(client);
  const sendTransaction = useSendTransaction(client);
  const [data, setData] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOutcome, setSelectedOutcome] = useState<Record<string, number>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reviewMarket, setReviewMarket] = useState<string | null>(null);
  const [transactionMessage, setTransactionMessage] = useState("");
  const [signature, setSignature] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/huginn/markets", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        let payload: MarketResponse;
        try {
          payload = (await response.json()) as MarketResponse;
        } catch {
          throw new Error("Huginn returned an invalid markets response.");
        }
        if (!response.ok) throw new Error(apiError(payload, "Could not load live markets."));
        return payload;
      })
      .then((payload) => {
        setData(payload);
        setError("");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load live markets.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function connectWallet(wallet: (typeof wallets)[number]) {
    setError("");
    try {
      await connect.dispatchAsync(wallet);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect your wallet.");
    }
  }

  async function placeBet(market: MarketPreview) {
    if (!connected?.signer) {
      setError("Connect a wallet that can sign transactions.");
      return;
    }
    if (!connected.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update the wallet before betting.");
      return;
    }
    if (!data?.usdcMint || !data.perUserCap) {
      setError("The on-chain Huginn configuration is incomplete.");
      return;
    }

    const outcome = selectedOutcome[market.fixtureId];
    const amount = parseUsdcAmount(amounts[market.fixtureId] ?? "");
    if (outcome === undefined || amount === null) {
      setError("Choose an outcome and enter a valid USDC amount.");
      return;
    }
    if (amount > BigInt(data.perUserCap)) {
      setError(`The maximum allowed stake is ${formatUsdcAmount(data.perUserCap)} USDC.`);
      return;
    }
    if (data.paused) {
      setError("Markets are paused by the on-chain program.");
      return;
    }

    setError("");
    setTransactionMessage("");
    setSignature(null);
    try {
      const owner = address(connected.account.address);
      const mint = address(data.usdcMint);
      const [userVaultAddress] = await findUserVaultPda({ owner });
      const userVault = await fetchMaybeUserVault(client, userVaultAddress);
      if (!userVault.exists || userVault.programAddress !== HUGINN_PROGRAM_ADDRESS) {
        throw new Error("Create your Huginn vault on the wallet page before placing a bet.");
      }
      if (userVault.data.owner !== owner) {
        throw new Error("The on-chain vault does not belong to this wallet.");
      }
      if (userVault.data.availableBalance < amount) {
        throw new Error("Your available Huginn vault balance is too low. Fund the vault first.");
      }

      const [positionAddress] = await findPositionPda({
        market: market.address,
        owner,
      });
      const userVaultTokenAccount = await findAssociatedTokenAddress(userVaultAddress, mint);
      const marketTokenAccount = await findAssociatedTokenAddress(market.address, mint);
      const instruction = await getPlaceBetInstructionAsync({
        actor: connected.signer,
        payer: connected.signer,
        market: market.address,
        userVault: userVaultAddress,
        userVaultTokenAccount,
        marketTokenAccount,
        position: positionAddress,
        usdcMint: mint,
        tokenProgram: TOKEN_PROGRAM_ADDRESS,
        fixtureId: BigInt(market.fixtureId),
        outcome,
        amount,
      });
      const result = await sendTransaction.dispatchAsync([instruction]);
      setSignature(String(result.context.signature));
      setTransactionMessage("Bet confirmed on devnet.");
      setReviewMarket(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The bet could not be completed.");
    }
  }

  return (
    <section className="mb-10 rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="live-markets-title">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-sm text-primary">On-chain markets</p>
          <h2 id="live-markets-title" className="text-2xl font-semibold">Open matches</h2>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          Devnet
        </span>
      </div>

      {connected ? (
        <p className="mb-5 break-all font-mono text-xs text-muted-foreground">
          Wallet: {connected.account.address}
        </p>
      ) : (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {wallets.map((wallet) => (
            <button
              key={wallet.name}
              type="button"
              onClick={() => void connectWallet(wallet)}
              disabled={connect.isRunning}
              className="min-h-10 rounded-xl border border-border px-4 text-sm font-medium hover:bg-secondary disabled:opacity-50"
            >
              Connect {wallet.name}
            </button>
          ))}
          {wallets.length === 0 && (
            <p className="text-sm text-muted-foreground">Connect a compatible Solana wallet to place a bet.</p>
          )}
        </div>
      )}

      {loading && <p className="text-sm text-muted-foreground">Checking the fixture feed and devnet…</p>}
      {!loading && error && (
        <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>
      )}
      {!loading && data?.configured === false && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          The Huginn program is not initialized on devnet yet. Upcoming fixtures are not bettable until a market is created on-chain.
        </p>
      )}
      {!loading && data?.configured && data.markets?.length === 0 && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          No open on-chain markets match the current fixture feed.
        </p>
      )}

      <div className="space-y-4">
        {data?.markets?.map((market) => {
          const selected = selectedOutcome[market.fixtureId];
          const amount = amounts[market.fixtureId] ?? "";
          const reviewing = reviewMarket === market.fixtureId;
          return (
            <article key={market.fixtureId} className="rounded-2xl border border-border bg-background p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{market.home} vs {market.away}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Kickoff {new Date(market.kickoff).toLocaleString()}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Pool: {formatUsdcAmount(market.pools.reduce((sum, item) => sum + BigInt(item), BigInt(0)))} USDC
                </p>
              </div>

              <fieldset className="mb-4">
                <legend className="mb-2 text-xs font-medium text-muted-foreground">Your pick</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {outcomes.map((label, index) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={selected === index}
                      onClick={() => {
                        setSelectedOutcome((current) => ({ ...current, [market.fixtureId]: index }));
                        setReviewMarket(null);
                        setError("");
                      }}
                      className={`min-h-10 rounded-lg border px-3 text-sm ${
                        selected === index ? "border-primary bg-primary/10" : "border-border hover:bg-secondary/40"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-wrap items-end gap-3">
                <label className="max-w-40 flex-1 text-xs font-medium text-muted-foreground">
                  Stake (USDC)
                  <input
                    type="number"
                    min="0.000001"
                    step="0.01"
                    placeholder="Enter amount"
                    value={amount}
                    onChange={(event) => {
                      setAmounts((current) => ({ ...current, [market.fixtureId]: event.target.value }));
                      setReviewMarket(null);
                      setError("");
                    }}
                    className="mt-2 h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
                  />
                </label>
                {!reviewing ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (selected === undefined || parseUsdcAmount(amount) === null) {
                        setError("Choose an outcome and enter a valid USDC amount.");
                        return;
                      }
                      setError("");
                      setReviewMarket(market.fixtureId);
                    }}
                    disabled={Boolean(data.paused)}
                    className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    Review bet
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-full rounded-xl border border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
                      <p>Market: Huginn reference match pool</p>
                      <p>Match: {market.home} vs {market.away}</p>
                      <p>Outcome: {selected === undefined ? "not selected" : outcomes[selected]}</p>
                      <p>Stake: {formatUsdcAmount(parseUsdcAmount(amount) ?? BigInt(0))} USDC</p>
                      <p>
                        Protocol fee: {typeof data.feeBps === "number" ? `${(data.feeBps / 100).toFixed(2)}% of profit at claim` : "not available"}.
                        {" "}No fee is charged on the stake. The wallet shows the network fee before signing.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void placeBet(market)}
                      disabled={sendTransaction.isRunning || !connected?.signer}
                      className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      {sendTransaction.isRunning ? "Checking and sending…" : "Confirm in wallet"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewMarket(null)}
                      className="min-h-10 rounded-lg border border-border px-4 text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {transactionMessage && (
        <p role="status" className="mt-5 text-sm text-primary">
          {transactionMessage} {signature && (
            <a
              href={`https://explorer.solana.com/tx/${encodeURIComponent(signature)}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              View transaction
            </a>
          )}
        </p>
      )}
      {(sendTransaction.error || error) && !transactionMessage && (
        <p role="alert" className="mt-5 text-sm text-destructive">
          {error || "Transaction failed. No bet was confirmed."}
        </p>
      )}
    </section>
  );
}
