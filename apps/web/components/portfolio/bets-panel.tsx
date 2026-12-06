"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSendTransaction } from "@solana/react";
import { address, getBase64Encoder } from "@solana/kit";
import {
  fetchMaybeMarket,
  findUserVaultPda,
  getClaimInstructionAsync,
  getPositionDecoder,
  getRefundInstructionAsync,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import { findAssociatedTokenAddress, formatUsdcAmount } from "@/lib/huginn-chain";
import { OUTCOMES } from "@/components/markets/types";
import { notifyVaultChanged, useVault } from "@/components/solana/use-vault";

type Bet = {
  key: string;
  marketAddress: string;
  fixtureId: string;
  title: string;
  statusCode: number;
  status: string;
  claimed: boolean;
  won: boolean;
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
  const { client, connected, config, owner, vault } = useVault();
  const sendTransaction = useSendTransaction(client);
  const [bets, setBets] = useState<Bet[] | null>(null);
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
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
            .then((response) => response.json() as Promise<{ markets: Array<{ address: string; fixtureId?: string; home: string; away: string }> }>)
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
          const named = names.markets.find(
            (item) => item.address === String(position.market) || (item.fixtureId && item.fixtureId === String(market.data.fixtureId)),
          );
          position.stakes.forEach((stake, idx) => {
            if (BigInt(stake) <= BigInt(0)) return;
            const won =
              market.data.status === 4 ||
              (market.data.status === 3 && Number(market.data.outcome) === idx);
            rows.push({
              key: `${account.pubkey}-${idx}`,
              marketAddress: String(position.market),
              fixtureId: String(market.data.fixtureId),
              title: named ? `${named.home} vs ${named.away}` : `Match ${market.data.fixtureId}`,
              statusCode: market.data.status,
              status: STATUS[market.data.status] ?? "Unknown",
              claimed: Boolean(position.settled),
              won,
              stakes: position.stakes.map((s, i) => (i === idx ? String(s) : "0")),
            });
          });
        }
        if (active) setBets(rows);

        const missingIds = Array.from(
          new Set(
            rows
              .filter((r) => r.title.startsWith("Match "))
              .map((r) => r.fixtureId),
          ),
        );
        if (missingIds.length > 0) {
          fetch(`/api/huginn/fixture-names?ids=${encodeURIComponent(missingIds.join(","))}`)
            .then((r) => r.json() as Promise<{ names?: Record<string, string> }>)
            .then(({ names: resolved }) => {
              if (!active || !resolved) return;
              setBets((prev) =>
                prev
                  ? prev.map((b) => (resolved[b.fixtureId] ? { ...b, title: resolved[b.fixtureId] } : b))
                  : null,
              );
            })
            .catch(() => {});
        }
      } catch {
        if (active) setError("Your bets could not be loaded. Refresh to try again.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [client, owner]);

  async function handleClaim(bet: Bet) {
    if (!connected?.signer || !config || !vault) {
      setError("Connect your wallet to claim winnings.");
      return;
    }
    if (!connected.supportedTransactionVersions.has(1)) {
      setError("Your wallet does not support Solana transaction v1. Update it and try again.");
      return;
    }
    setClaimingKey(bet.key);
    setError("");
    setNotice("");
    try {
      const marketAddr = address(bet.marketAddress);
      const [userVaultAddr] = await findUserVaultPda({ owner: connected.signer.address });
      const [marketTokenAccount, userVaultTokenAccount, feeTreasuryTokenAccount] = await Promise.all([
        findAssociatedTokenAddress(marketAddr, config.usdcMint),
        findAssociatedTokenAddress(userVaultAddr, config.usdcMint),
        findAssociatedTokenAddress(config.feeTreasury, config.usdcMint),
      ]);
      const ix =
        bet.statusCode === 4
          ? await getRefundInstructionAsync({
              owner: connected.signer,
              market: marketAddr,
              userVault: userVaultAddr,
              marketTokenAccount,
              userVaultTokenAccount,
              usdcMint: config.usdcMint,
            })
          : await getClaimInstructionAsync({
              owner: connected.signer,
              market: marketAddr,
              userVault: userVaultAddr,
              marketTokenAccount,
              userVaultTokenAccount,
              feeTreasuryTokenAccount,
              usdcMint: config.usdcMint,
            });
      await sendTransaction.dispatchAsync([ix]);
      setBets((prev) => prev?.map((item) => (item.marketAddress === bet.marketAddress ? { ...item, claimed: true } : item)) ?? null);
      setNotice(`Claimed payout for ${bet.title} into your Huginn vault.`);
      notifyVaultChanged();
    } catch (cause) {
      const msg = [
        cause instanceof Error ? cause.message : "",
        cause instanceof Error && cause.cause instanceof Error ? cause.cause.message : "",
      ].join(" ");
      if (/5663037|PositionSettled|0x178f|6031|AlreadyClaimed|0x178c/i.test(msg)) {
        setBets((prev) => prev?.map((item) => (item.marketAddress === bet.marketAddress ? { ...item, claimed: true } : item)) ?? null);
        setError("This position was already settled and claimed.");
      } else if (/User rejected/i.test(msg) || /VXNlciByZWplY3RlZA/.test(msg)) {
        setError("Transaction cancelled in wallet.");
      } else {
        setError("Could not claim payout. Please try again.");
      }
    } finally {
      setClaimingKey(null);
    }
  }

  if (error && !bets) return <p role="alert" className="text-center text-sm text-destructive-foreground">{error}</p>;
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
    <div className="flex flex-col gap-3">
      {error && <p role="alert" className="m-0 text-center text-sm text-destructive-foreground">{error}</p>}
      {notice && <p className="m-0 text-center text-sm text-foreground">{notice}</p>}
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {bets.map((bet) => {
          const canClaim = !bet.claimed && ((bet.statusCode === 3 && bet.won) || bet.statusCode === 4);
          const statusLabel = bet.claimed
            ? "Claimed"
            : bet.statusCode === 3
              ? bet.won
                ? "Won"
                : "Lost"
              : bet.status;
          return (
            <li key={bet.key} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="m-0 font-medium">{bet.title}</p>
                <span className="rounded-full border border-border px-3 py-0.5 text-xs text-muted-foreground">
                  {statusLabel}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="m-0 text-sm text-muted-foreground">
                  {bet.stakes
                    .map((stake, index) => (BigInt(stake) > BigInt(0) ? `${OUTCOMES[index]} ${formatUsdcAmount(stake)} USDC` : null))
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {canClaim && (
                  <button
                    type="button"
                    disabled={claimingKey === bet.key}
                    onClick={() => void handleClaim(bet)}
                    className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {claimingKey === bet.key ? "Claiming..." : "Claim USDC"}
                  </button>
                )}
              </div>
              <Link href={`/verify/${bet.fixtureId}`} className="mt-3 inline-block text-sm text-foreground underline underline-offset-4">
                See the result evidence
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
