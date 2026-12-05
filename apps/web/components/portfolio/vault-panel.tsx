"use client";

import { useState } from "react";
import { formatSolanaError } from "@/lib/format-solana-error";
import { useSendTransaction } from "@solana/react";
import { address, type Instruction } from "@solana/kit";
import {
  getDepositInstructionAsync,
  getInitializeUserVaultInstructionAsync,
  getWithdrawInstructionAsync,
} from "@huginn/chain-client";
import { findAssociatedTokenAddress, formatUsdcAmount, parseUsdcAmount } from "@/lib/huginn-chain";
import { notifyVaultChanged, useVault } from "@/components/solana/use-vault";
import type { useSession } from "@/components/portfolio/use-session";

type SessionApi = ReturnType<typeof useSession>;

export function VaultPanel({ auth }: { auth: SessionApi }) {
  const { client, connected, config, vault, error: loadError } = useVault();
  const sendTransaction = useSendTransaction(client);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function run(task: () => Promise<Instruction>, success: string) {
    if (!connected?.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update it and try again.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await sendTransaction.dispatchAsync([await task()]);
      setNotice(success);
      setAmount("");
      notifyVaultChanged();
    } catch (cause) {
      setError(formatSolanaError(cause, "The transaction failed. Nothing was changed."));
    } finally {
      setBusy(false);
    }
  }

  async function faucet() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!auth.session && !(await auth.signIn())) return;
      const response = await fetch("/api/huginn/faucet", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "The faucet is unavailable.");
      setNotice("100 test USDC sent to your wallet. Deposit it to your vault to start betting.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The faucet is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <p role="alert" className="text-center text-sm text-destructive-foreground">{loadError}</p>;
  if (!config) return <p className="text-center text-sm text-muted-foreground">Loading your vault...</p>;

  const raw = parseUsdcAmount(amount);

  return (
    <div className="flex flex-col gap-6">
      {!vault ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 text-center">
          <h2 className="m-0 font-heading text-2xl font-normal">Create your vault</h2>
          <p className="m-0 max-w-sm text-sm text-muted-foreground">
            Your vault holds the USDC you bet with. Only your wallet can withdraw from it.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!connected?.signer) throw new Error("Connect a wallet that can sign.");
                return getInitializeUserVaultInstructionAsync({ owner: connected.signer, usdcMint: config.usdcMint });
              }, "Vault created.")
            }
            className="mt-2 h-11 cursor-pointer rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Confirm in your wallet" : "Create vault"}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="mb-5 grid grid-cols-2 gap-4 text-center">
            <div>
              <p className="m-0 text-sm text-muted-foreground">Available</p>
              <p className="m-0 mt-1 font-heading text-3xl">{formatUsdcAmount(vault.availableBalance)}</p>
            </div>
            <div>
              <p className="m-0 text-sm text-muted-foreground">In open bets</p>
              <p className="m-0 mt-1 font-heading text-3xl">{formatUsdcAmount(vault.inMarkets)}</p>
            </div>
          </div>
          <label htmlFor="vault-amount" className="mb-2 block text-sm font-medium">Amount (USDC)</label>
          <input
            id="vault-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value.trim())}
            className="h-12 w-full rounded-xl border border-input bg-background px-4 text-lg"
          />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busy || raw === null}
              onClick={() =>
                void run(async () => {
                  if (!connected?.signer || raw === null) throw new Error("Enter a valid amount.");
                  if (raw > config.perUserCap - vault.availableBalance - vault.inMarkets) {
                    throw new Error("This deposit is over the per-wallet limit.");
                  }
                  const owner = address(connected.account.address);
                  return getDepositInstructionAsync({
                    owner: connected.signer,
                    ownerTokenAccount: await findAssociatedTokenAddress(owner, config.usdcMint),
                    usdcMint: config.usdcMint,
                    amount: raw,
                  });
                }, "Deposit confirmed.")
              }
              className="h-11 cursor-pointer rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              Deposit
            </button>
            <button
              type="button"
              disabled={busy || raw === null}
              onClick={() =>
                void run(async () => {
                  if (!connected?.signer || raw === null) throw new Error("Enter a valid amount.");
                  if (raw > vault.availableBalance) throw new Error("That is more than your available balance.");
                  const owner = address(connected.account.address);
                  return getWithdrawInstructionAsync({
                    owner: connected.signer,
                    ownerTokenAccount: await findAssociatedTokenAddress(owner, config.usdcMint),
                    usdcMint: config.usdcMint,
                    amount: raw,
                  });
                }, "Withdrawal confirmed.")
              }
              className="h-11 cursor-pointer rounded-xl border border-border text-sm font-semibold hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Withdraw
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-2 text-center">
        <button
          type="button"
          disabled={busy}
          onClick={() => void faucet()}
          className="h-11 cursor-pointer rounded-lg border border-border px-4 text-sm hover:border-primary disabled:opacity-50"
        >
          Get 100 test USDC
        </button>
        <p className="m-0 text-xs text-muted-foreground">Free test money, once a day. Devnet only.</p>
      </div>

      {error && <p role="alert" className="m-0 text-center text-sm text-destructive-foreground">{error}</p>}
      {auth.error && <p role="alert" className="m-0 text-center text-sm text-destructive-foreground">{auth.error}</p>}
      {notice && <p role="status" className="m-0 text-center text-sm text-primary">{notice}</p>}
    </div>
  );
}
