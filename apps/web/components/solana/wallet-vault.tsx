"use client";

import { useEffect, useState } from "react";
import { useClient, useSendTransaction } from "@solana/react";
import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { address, type Instruction } from "@solana/kit";
import {
  fetchMaybeConfig,
  fetchMaybeUserVault,
  findConfigPda,
  findUserVaultPda,
  getDepositInstructionAsync,
  getInitializeUserVaultInstructionAsync,
  getWithdrawInstructionAsync,
  HUGINN_PROGRAM_ADDRESS,
  type Config,
  type UserVault,
} from "@huginn/chain-client";
import type { HuginnSolanaClient } from "@/lib/solana-client";
import {
  findAssociatedTokenAddress,
  formatUsdcAmount,
  parseUsdcAmount,
} from "@/lib/huginn-chain";

export function WalletVault() {
  const client = useClient<HuginnSolanaClient>();
  const connected = useConnectedWallet(client);
  const sendTransaction = useSendTransaction(client);
  const [config, setConfig] = useState<Config | null>(null);
  const [vault, setVault] = useState<UserVault | null>(null);
  const [hasVault, setHasVault] = useState(false);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadVault() {
      if (!connected?.account.address) {
        setConfig(null);
        setVault(null);
        setHasVault(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const [configAddress] = await findConfigPda();
        const maybeConfig = await fetchMaybeConfig(client, configAddress);
        if (!maybeConfig.exists || maybeConfig.programAddress !== HUGINN_PROGRAM_ADDRESS) {
          if (active) {
            setConfig(null);
            setVault(null);
            setHasVault(false);
          }
          return;
        }

        const owner = address(connected.account.address);
        const [userVaultAddress] = await findUserVaultPda({ owner });
        const maybeVault = await fetchMaybeUserVault(client, userVaultAddress);
        if (!active) return;
        setConfig(maybeConfig.data);
        setHasVault(maybeVault.exists && maybeVault.programAddress === HUGINN_PROGRAM_ADDRESS);
        setVault(
          maybeVault.exists &&
            maybeVault.programAddress === HUGINN_PROGRAM_ADDRESS &&
            maybeVault.data.owner === owner
            ? maybeVault.data
            : null,
        );
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not read the devnet vault.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadVault();
    return () => {
      active = false;
    };
  }, [client, connected?.account.address]);

  async function send(instruction: Instruction) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await sendTransaction.dispatchAsync([instruction]);
      setNotice(`Transaction confirmed: ${String(result.context.signature)}`);
      try {
        if (connected?.account.address) {
          const [vaultAddress] = await findUserVaultPda({ owner: address(connected.account.address) });
          const maybeVault = await fetchMaybeUserVault(client, vaultAddress);
          if (maybeVault.exists && maybeVault.programAddress === HUGINN_PROGRAM_ADDRESS) {
            setHasVault(true);
            setVault(maybeVault.data);
          }
        }
      } catch {
        setError("Transaction confirmed, but the latest balance could not be loaded. Refresh the page.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The transaction failed.");
    } finally {
      setBusy(false);
    }
  }

  async function initializeVault() {
    if (!connected?.signer || !config) {
      setError("Connect your wallet and wait for Huginn's devnet configuration.");
      return;
    }
    if (!connected.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update it before continuing.");
      return;
    }

    try {
      const instruction = await getInitializeUserVaultInstructionAsync({
        owner: connected.signer,
        usdcMint: config.usdcMint,
      });
      await send(instruction);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the vault.");
    }
  }

  async function deposit() {
    if (!connected?.signer || !config || !vault) {
      setError("Create your Huginn vault before depositing.");
      return;
    }
    if (!connected.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update it before continuing.");
      return;
    }
    const rawAmount = parseUsdcAmount(amount);
    if (rawAmount === null) {
      setError("Enter a valid USDC amount.");
      return;
    }
    if (rawAmount > config.perUserCap - vault.availableBalance - vault.inMarkets) {
      setError("This deposit would exceed the on-chain user cap.");
      return;
    }

    try {
      const owner = address(connected.account.address);
      const ownerTokenAccount = await findAssociatedTokenAddress(owner, config.usdcMint);
      const instruction = await getDepositInstructionAsync({
        owner: connected.signer,
        ownerTokenAccount,
        usdcMint: config.usdcMint,
        amount: rawAmount,
      });
      await send(instruction);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare the deposit.");
    }
  }

  async function withdraw() {
    if (!connected?.signer || !config || !vault) {
      setError("There is no Huginn vault to withdraw from.");
      return;
    }
    if (!connected.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update it before continuing.");
      return;
    }
    const rawAmount = parseUsdcAmount(amount);
    if (rawAmount === null || rawAmount > vault.availableBalance) {
      setError("Enter an amount within your available balance.");
      return;
    }

    try {
      const owner = address(connected.account.address);
      const ownerTokenAccount = await findAssociatedTokenAddress(owner, config.usdcMint);
      const instruction = await getWithdrawInstructionAsync({
        owner: connected.signer,
        ownerTokenAccount,
        usdcMint: config.usdcMint,
        amount: rawAmount,
      });
      await send(instruction);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare the withdrawal.");
    }
  }

  return (
    <section className="mt-6 rounded-3xl border border-border bg-card p-6 sm:p-8">
      <div className="mb-5">
        <p className="mb-2 text-sm text-primary">Devnet vault</p>
        <h2 className="text-xl font-semibold">USDC balance</h2>
      </div>

      {!connected && (
        <p className="text-sm text-muted-foreground">Connect a wallet above to read or create your vault.</p>
      )}
      {connected && loading && <p className="text-sm text-muted-foreground">Checking devnet…</p>}
      {connected && !loading && !config && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Huginn is not initialized on devnet. Vault transactions will be available after the program configuration is created.
        </p>
      )}
      {connected && !loading && config && !hasVault && (
        <div>
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
            Create a vault to participate. Your wallet pays devnet transaction fees and account rent.
          </p>
          <button
            type="button"
            onClick={() => void initializeVault()}
            disabled={busy || sendTransaction.isRunning}
            className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            Create vault
          </button>
        </div>
      )}
      {connected && !loading && config && hasVault && vault && (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Available</p>
              <p className="mt-1 text-xl font-semibold">{formatUsdcAmount(vault.availableBalance)} USDC</p>
            </div>
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">In open markets</p>
              <p className="mt-1 text-xl font-semibold">{formatUsdcAmount(vault.inMarkets)} USDC</p>
            </div>
          </div>
          <p className="mb-4 break-all text-xs text-muted-foreground">
            Mint: <span className="font-mono">{config.usdcMint}</span>
          </p>
          <label className="mb-4 block max-w-xs text-xs font-medium text-muted-foreground">
            Amount (USDC)
            <input
              type="number"
              min="0.000001"
              step="0.01"
              placeholder="Enter amount"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void deposit()}
              disabled={busy || sendTransaction.isRunning}
              className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Deposit
            </button>
            <button
              type="button"
              onClick={() => void withdraw()}
              disabled={busy || sendTransaction.isRunning}
              className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-secondary disabled:opacity-50"
            >
              Withdraw
            </button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Your wallet must already hold this exact USDC mint and devnet SOL. Withdrawals go only to your wallet.
          </p>
        </>
      )}

      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      {notice && (
        <p role="status" className="mt-4 break-all text-sm text-primary">
          {notice}
        </p>
      )}
    </section>
  );
}
