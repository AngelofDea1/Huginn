"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { address } from "@solana/kit";
import {
  fetchMaybeMarket,
  getPositionDecoder,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import { getBase64Encoder } from "@solana/kit";
import { formatUsdcAmount } from "@/lib/huginn-chain";
import { OUTCOMES } from "@/components/markets/types";
import { useVault } from "@/components/solana/use-vault";

type Bet = {
  key: string;
  fixtureId: string;
  title: string;
  status: string;
  stakes: string[];
};

const STATUS: Record<number, string> = {
  0: "Open",
  1: "Locked",
  2: "Result proposed",
  3: "Settled",
  4: "Void, refundable",
};

export function BetsPanel() {
  const { client, owner } = useVault();
  const [bets, setBets] = useState<Bet[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!owner) return;
      try {
        const [accounts, names] = await Promise.all([
          client.rpc
            .getProgramAccounts(HUGINN_PROGRAM_ADDRESS, {
              encoding: "base64",
              filters: [
                {
                  memcmp: {
                    offset: BigInt(8),
                    bytes: owner as never,
                    encoding: "base58",
                  },
                },
              ],
            })
            .send(),
          fetch("/api/huginn/markets", { cache: "no-store" })
            .then((response) => response.json() as Promise<{ markets: Array<{ address: string; home: string; away: string }> }>)
            .catch(() => ({ markets: [] })),
        ]);

        const decoder = getPositionDecoder();
        const base64 = getBase64Encoder();
        const rows: Bet[] = [];
        for (const account of accounts.slice(0, 40)) {
          let position;
          try {
            position = decoder.decode(base64.encode(account.account.data[0]));
          } catch {
            continue; // not a Position account
          }
          if (position.owner !== owner || position.stakes.every((stake) => stake === BigInt(0))) continue;
          const market = await fetchMaybeMarket(client, address(position.market));
          if (!market.exists) continue;
          const named = names.markets.find((item) => item.address === position.market);
          rows.push({
            key: String(account.pubkey),
            fixtureId: String(market.data.fixtureId),
            title: named ? `${named.home} vs ${named.away}` : `Match ${market.data.fixtureId}`,
            status: STATUS[market.data.status] ?? "Unknown",
            stakes: position.stakes.map(String),
          });
        }
        if (active) setBets(rows);
      } catch {
        if (active) setError("Your bets could not be loaded. Refresh to try again.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [client, owner]);

  if (error) return <p role="alert" className="text-center text-sm text-destructive-foreground">{error}</p>;
  if (!bets) return <p className="text-center text-sm text-muted-foreground">Loading your bets...</p>;
  if (bets.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
        <h2 className="m-0 font-heading text-xl font-normal">No bets yet</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your bets and results will show up here.</p>
        <Link href="/markets" className="mt-4 inline-block text-sm text-foreground underline underline-offset-4">
          Browse markets
        </Link>
      </div>
    );
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {bets.map((bet) => (
        <li key={bet.key} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="m-0 font-medium">{bet.title}</p>
            <span className="rounded-full border border-border px-3 py-0.5 text-xs text-muted-foreground">{bet.status}</span>
          </div>
          <p className="m-0 mt-2 text-sm text-muted-foreground">
            {bet.stakes
              .map((stake, index) => (BigInt(stake) > BigInt(0) ? `${OUTCOMES[index]} ${formatUsdcAmount(stake)} USDC` : null))
              .filter(Boolean)
              .join(" · ")}
          </p>
          <Link href={`/verify/${bet.fixtureId}`} className="mt-3 inline-block text-sm text-foreground underline underline-offset-4">
            See the result evidence
          </Link>
        </li>
      ))}
    </ul>
  );
}
