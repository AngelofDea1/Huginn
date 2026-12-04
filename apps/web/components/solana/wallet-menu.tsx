"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useClient } from "@solana/react";
import {
  useConnect,
  useConnectedWallet,
  useDisconnect,
  useWallets,
} from "@solana/kit-plugin-wallet/react";
import { Check, ChevronDown, Copy, LogOut, MessageCircle, User, Wallet } from "lucide-react";
import type { HuginnSolanaClient } from "@/lib/solana-client";
import { formatUsdcAmount } from "@/lib/huginn-chain";
import { OPEN_CONNECT, useVault } from "@/components/solana/use-vault";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function short(value: string) {
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export function WalletMenu() {
  const client = useClient<HuginnSolanaClient>();
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const connect = useConnect(client);
  const disconnect = useDisconnect(client);
  const { vault } = useVault();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_CONNECT, show);
    return () => window.removeEventListener(OPEN_CONNECT, show);
  }, []);

  const owner = connected?.account.address ? String(connected.account.address) : null;

  async function choose(wallet: (typeof wallets)[number]) {
    setError("");
    try {
      await connect.dispatchAsync(wallet);
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect this wallet.");
    }
  }

  async function copy() {
    if (!owner) return;
    await navigator.clipboard.writeText(owner);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      {owner ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/50"
            >
              {vault && (
                <span className="hidden text-muted-foreground sm:inline">
                  {formatUsdcAmount(vault.availableBalance)} USDC
                </span>
              )}
              <span className="font-mono">{short(owner)}</span>
              <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-mono text-xs font-normal text-muted-foreground">
              {short(owner)}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/portfolio" className="cursor-pointer">
                <User className="size-4" aria-hidden="true" /> Portfolio
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/portfolio" className="cursor-pointer">
                <MessageCircle className="size-4" aria-hidden="true" /> Connect Telegram or Discord
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={(event) => { event.preventDefault(); void copy(); }}>
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? "Copied" : "Copy address"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void disconnect.dispatchAsync()}>
              <LogOut className="size-4" aria-hidden="true" /> Disconnect
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Wallet className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline whitespace-nowrap">Connect wallet</span>
          <span className="sm:hidden whitespace-nowrap">Connect</span>
        </button>
      )}

      <Dialog open={open && !owner} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-center sm:text-center">
            <DialogTitle className="font-heading text-2xl font-normal">Connect a wallet</DialogTitle>
            <DialogDescription>Choose a Solana wallet. Huginn runs on devnet.</DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {wallets.length === 0 ? (
              <p className="rounded-xl border border-border p-4 text-center text-sm text-muted-foreground">
                No wallet found in this browser. Install{" "}
                <a href="https://phantom.app/" target="_blank" rel="noreferrer" className="text-foreground underline">
                  Phantom
                </a>{" "}
                or{" "}
                <a href="https://solflare.com/" target="_blank" rel="noreferrer" className="text-foreground underline">
                  Solflare
                </a>
                , then reload.
              </p>
            ) : (
              wallets.map((wallet) => (
                <button
                  key={wallet.name}
                  type="button"
                  disabled={connect.isRunning}
                  onClick={() => void choose(wallet)}
                  className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-background px-4 text-left text-sm font-medium transition-colors hover:border-primary/60 disabled:opacity-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {wallet.icon && <img src={wallet.icon} alt="" className="size-6 rounded" />}
                  {wallet.name}
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
