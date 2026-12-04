"use client";

import { useEffect, useState } from "react";
import { formatUsdcAmount } from "@/lib/huginn-chain";

type Stats = {
  markets: number;
  settled: number;
  bets: number;
  volume: string;
  linkedUsers: number | null;
};

export function StatsStrip() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/huginn/stats", { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as Stats | { error: string } | null;
        return response.ok && body && !("error" in body) ? body : null;
      })
      .then((data) => data && setStats(data))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!stats) return null;
  const items = [
    { label: "Markets on-chain", value: String(stats.markets) },
    { label: "Bets placed", value: String(stats.bets) },
    { label: "Volume (test USDC)", value: formatUsdcAmount(stats.volume) },
    { label: "Markets settled", value: String(stats.settled) },
    ...(stats.linkedUsers === null ? [] : [{ label: "Linked chats", value: String(stats.linkedUsers) }]),
  ];

  return (
    <section className="border-t border-border px-5 py-12" aria-label="Live devnet totals">
      <dl className="mx-auto m-0 flex max-w-[1120px] flex-wrap justify-center gap-x-12 gap-y-6 text-center">
        {items.map((item) => (
          <div key={item.label} className="min-w-[120px]">
            <dd className="m-0 font-heading text-3xl tabular-nums text-foreground">{item.value}</dd>
            <dt className="mt-1 text-sm text-muted-foreground">{item.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
