"use client";

import { useState } from "react";
import { formatSolanaError } from "@/lib/format-solana-error";
import Link from "next/link";
import { useSendTransaction } from "@solana/react";
import { address } from "@solana/kit";
import {
  findPositionPda,
  findUserVaultPda,
  getPlaceBetInstructionAsync,
} from "@huginn/chain-client";
import { findAssociatedTokenAddress, formatUsdcAmount, parseUsdcAmount, TOKEN_PROGRAM_ADDRESS } from "@/lib/huginn-chain";
import { notifyVaultChanged, openConnectDialog, useVault } from "@/components/solana/use-vault";
import { OUTCOMES, closesIn, kickoffLabel, sharePercents, totalPool, type MarketRow, type MarketsResponse } from "@/components/markets/types";

const QUICK_AMOUNTS = ["1", "5", "10", "25"];

export function BetSlip({
  market,
  info,
  initialOutcome,
}: {
  market: MarketRow;
  info: Pick<MarketsResponse, "paused" | "usdcMint" | "perUserCap" | "feeBps">;
  initialOutcome: number;
}) {
  const { client, connected, vault, config } = useVault();
  const sendTransaction = useSendTransaction(client);
  const [outcome, setOutcome] = useState(initialOutcome);
  const [amount, setAmount] = useState("5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const shares = sharePercents(market.pools);
  const stake = parseUsdcAmount(amount);
  const pool = totalPool(market.pools);
  const picked = BigInt(market.pools[outcome] ?? "0");

  // Pari-mutuel estimate before the fee on profit: stake / (outcome pool + stake) of the whole pool.
  const estimate =
    stake !== null ? ((pool + stake) * stake) / (picked + stake) : null;

  const available = vault?.availableBalance ?? BigInt(0);
  const paused = Boolean(info.paused);
  const closed = Date.parse(market.kickoff) <= now;

  let blocker = "";
  if (paused) blocker = "Betting is paused right now.";
  else if (closed) blocker = "Betting closed at kickoff.";
  else if (stake === null) blocker = "Enter an amount in USDC.";
  else if (config && stake < config.minBet) blocker = `The minimum bet is ${formatUsdcAmount(config.minBet)} USDC.`;
  else if (info.perUserCap && stake > BigInt(info.perUserCap)) blocker = `The maximum bet is ${formatUsdcAmount(info.perUserCap)} USDC.`;
  else if (connected && vault && stake > available) blocker = "Your vault balance is too low.";

  async function place() {
    if (!connected?.signer || stake === null || !info.usdcMint) return;
    if (!connected.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update it and try again.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const owner = address(connected.account.address);
      const mint = address(info.usdcMint);
      const marketAddress = address(market.address);
      const [userVault] = await findUserVaultPda({ owner });
      const [position] = await findPositionPda({ market: marketAddress, owner });
      const instruction = await getPlaceBetInstructionAsync({
        actor: connected.signer,
        payer: connected.signer,
        market: marketAddress,
        userVault,
        userVaultTokenAccount: await findAssociatedTokenAddress(userVault, mint),
        marketTokenAccount: await findAssociatedTokenAddress(marketAddress, mint),
        position,
        usdcMint: mint,
        tokenProgram: TOKEN_PROGRAM_ADDRESS,
        marketId: BigInt(market.marketId),
        outcome,
        amount: stake,
      });
      const result = await sendTransaction.dispatchAsync([instruction]);
      setSignature(String(result.context.signature));
      notifyVaultChanged();
    } catch (cause) {
      setError(formatSolanaError(cause, "The bet did not go through. Nothing was spent."));
    } finally {
      setBusy(false);
    }
  }

  if (signature) {
    return (
      <div className="flex flex-col items-center gap-4 px-2 py-8 text-center">
        <h3 className="m-0 font-heading text-2xl font-normal text-primary">Bet placed</h3>
        <p className="m-0 text-sm text-muted-foreground">
          {formatUsdcAmount(stake ?? BigInt(0))} USDC on {OUTCOMES[outcome]} for {market.home} vs {market.away}.
        </p>
        <a
          href={`https://explorer.solana.com/tx/${encodeURIComponent(signature)}?cluster=devnet`}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-foreground underline underline-offset-4"
        >
          View transaction
        </a>
        <Link
          href="/portfolio"
          className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline"
        >
          Bet from Telegram next time
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="m-0 font-heading text-2xl font-normal">
          {market.home} vs {market.away}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {kickoffLabel(market.kickoff)} · {closesIn(market.kickoff)}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Your pick">
        {OUTCOMES.map((label, index) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={outcome === index}
            onClick={() => setOutcome(index)}
            className={`flex h-16 cursor-pointer flex-col items-center justify-center rounded-xl border text-sm transition-colors ${
              outcome === index ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:border-primary/50"
            }`}
          >
            <span className="font-medium">{label}</span>
            <span className="text-xs">{shares ? `${Math.round(shares[index])}%` : "No bets yet"}</span>
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="stake" className="mb-2 block text-sm font-medium">Amount (USDC)</label>
        <input
          id="stake"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value.trim())}
          className="h-12 w-full rounded-xl border border-input bg-background px-4 text-lg"
        />
        <div className="mt-2 flex gap-2">
          {QUICK_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAmount(value)}
              className="h-9 flex-1 cursor-pointer rounded-lg border border-border text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground"
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-y-2 rounded-xl border border-border p-4 text-sm">
        <dt className="text-muted-foreground">Estimated return</dt>
        <dd className="m-0 text-right font-medium">{estimate !== null ? `${formatUsdcAmount(estimate)} USDC` : "-"}</dd>
        <dt className="text-muted-foreground">Your vault</dt>
        <dd className="m-0 text-right">{vault ? `${formatUsdcAmount(available)} USDC` : "-"}</dd>
        <dt className="text-muted-foreground">Fee</dt>
        <dd className="m-0 text-right">
          {typeof info.feeBps === "number" ? `${(info.feeBps / 100).toFixed(2)}% of profit` : "-"}
        </dd>
      </dl>
      <p className="m-0 text-xs text-muted-foreground">
        The return changes as others bet. It is final when betting closes at kickoff.
      </p>

      {error && <p role="alert" className="m-0 text-sm text-destructive-foreground">{error}</p>}

      {!connected ? (
        <button
          type="button"
          onClick={openConnectDialog}
          className="h-12 cursor-pointer rounded-xl bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Connect wallet to bet
        </button>
      ) : !vault ? (
        <Link
          href="/portfolio"
          className="flex h-12 items-center justify-center rounded-xl bg-primary text-base font-semibold text-primary-foreground no-underline hover:bg-primary/90"
        >
          Create your vault
        </Link>
      ) : (
        <button
          type="button"
          disabled={Boolean(blocker) || busy}
          onClick={() => void place()}
          className="h-12 cursor-pointer rounded-xl bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Confirm in your wallet" : blocker || "Place bet"}
        </button>
      )}
      {connected && vault && stake !== null && stake > available && (
        <Link href="/portfolio" className="text-center text-sm text-foreground underline underline-offset-4">
          Add test USDC
        </Link>
      )}
    </div>
  );
}
