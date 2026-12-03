"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OUTCOMES, closesIn, kickoffLabel, sharePercents, type MarketsResponse } from "@/components/markets/types";

export function OpenMarkets() {
  const [data, setData] = useState<MarketsResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/huginn/markets", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<MarketsResponse>)
      .then(setData)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const markets = (data?.markets ?? [])
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))
    .slice(0, 3);
  if (markets.length === 0) return null;

  return (
    <section className="px-5 pb-20" aria-labelledby="open-now">
      <div className="mx-auto max-w-[1120px]">
        <h2 id="open-now" className="mb-6 text-center font-heading text-2xl font-normal">
          Open for betting
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {markets.map((market) => {
            const shares = sharePercents(market.pools);
            return (
              <Link
                key={market.address}
                href={`/markets/${market.operator}/${market.marketId}`}
                className="rounded-2xl border border-border bg-card p-5 text-foreground no-underline transition-colors hover:border-primary"
              >
                <p className="m-0 font-heading text-lg leading-snug">
                  {market.home} vs {market.away}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {kickoffLabel(market.kickoff)} · {closesIn(market.kickoff)}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                  {OUTCOMES.map((label, index) => (
                    <div key={label} className="rounded-lg border border-border py-2">
                      <div className="text-muted-foreground">{label}</div>
                      <div className="font-medium">{shares ? `${Math.round(shares[index])}%` : "-"}</div>
                    </div>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
