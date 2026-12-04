"use client";

import { Wallet } from "lucide-react";
import { formatUsdcAmount } from "@/lib/huginn-chain";
import { openConnectDialog, useVault } from "@/components/solana/use-vault";
import { useSession } from "@/components/portfolio/use-session";
import { VaultPanel } from "@/components/portfolio/vault-panel";
import { BetsPanel } from "@/components/portfolio/bets-panel";
import { ChatsPanel } from "@/components/portfolio/chats-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function Portfolio({ initialTab }: { initialTab: "vault" | "bets" | "chats" }) {
  const { owner, vault } = useVault();
  const auth = useSession();

  if (!owner) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
        <Wallet className="size-8 text-primary" aria-hidden="true" />
        <h2 className="m-0 font-heading text-2xl font-normal">Connect your wallet</h2>
        <p className="m-0 text-sm text-muted-foreground">
          See your vault, your bets, and connect Telegram or Discord.
        </p>
        <button
          type="button"
          onClick={openConnectDialog}
          className="h-11 cursor-pointer rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground"
        >
          Connect wallet
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[640px]">
      {vault && (
        <p className="mb-6 text-center text-sm text-muted-foreground">
          {formatUsdcAmount(vault.availableBalance)} USDC available · {formatUsdcAmount(vault.inMarkets)} USDC in open bets
        </p>
      )}
      <Tabs defaultValue={initialTab} className="gap-6">
        <TabsList className="mx-auto">
          <TabsTrigger value="vault">Vault</TabsTrigger>
          <TabsTrigger value="bets">Bets</TabsTrigger>
          <TabsTrigger value="chats">Chats</TabsTrigger>
        </TabsList>
        <TabsContent value="vault">
          <VaultPanel auth={auth} />
        </TabsContent>
        <TabsContent value="bets">
          <BetsPanel />
        </TabsContent>
        <TabsContent value="chats">
          <ChatsPanel auth={auth} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
