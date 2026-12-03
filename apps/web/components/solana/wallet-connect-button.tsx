"use client";

import { useState } from "react";
import Link from "next/link";
import { useClient } from "@solana/react";
import {
  useConnect,
  useConnectedWallet,
  useWallets,
} from "@solana/kit-plugin-wallet/react";
import type { HuginnSolanaClient } from "@/lib/solana-client";

function shortenAddress(address: string) {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

export function WalletConnectButton() {
  const client = useClient<HuginnSolanaClient>();
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const connect = useConnect(client);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const address = connected?.account?.address ? String(connected.account.address) : null;

  async function handleConnect(wallet: (typeof wallets)[number]) {
    setError(null);
    try {
      await connect.dispatchAsync(wallet);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect wallet.");
    }
  }

  return (
    <div className="relative">
      {address ? (
        <div className="flex items-center gap-2">
          <Link
            href="/account"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground no-underline transition-colors hover:border-primary/50"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-mono">{shortenAddress(address)}</span>
          </Link>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Connect Wallet
        </button>
      )}

      {open && !address && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="m-0 font-heading text-xl font-normal text-foreground">
                Connect Solana Wallet
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cursor-pointer rounded-lg px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Connect your Devnet wallet to manage your USDC vault and link Telegram or Discord.
            </p>
            {error && (
              <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}
            <div className="flex flex-col gap-2">
              {wallets.length === 0 ? (
                <div className="rounded-xl border border-border bg-background p-4 text-center text-sm text-muted-foreground">
                  No Solana wallet detected. Install{" "}
                  <a
                    href="https://phantom.app/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-foreground underline"
                  >
                    Phantom
                  </a>{" "}
                  or{" "}
                  <a
                    href="https://solflare.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-foreground underline"
                  >
                    Solflare
                  </a>
                  .
                </div>
              ) : (
                wallets.map((wallet) => (
                  <button
                    key={wallet.name}
                    type="button"
                    disabled={connect.isRunning}
                    onClick={() => void handleConnect(wallet)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-muted/40 disabled:opacity-50"
                  >
                    <span>{wallet.name}</span>
                    <span className="text-xs text-muted-foreground">Connect →</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
