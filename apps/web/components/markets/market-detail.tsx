"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BetSlip } from "@/components/markets/bet-slip";
import type { MarketsResponse } from "@/components/markets/types";

export function MarketDetail({ marketId }: { marketId: string }) {
  const [data, setData] = useState<MarketsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/huginn/markets", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<MarketsResponse>)
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const market = data?.markets.find((item) => item.marketId === marketId);

  if (failed || (data && !market)) {
    return (
      <div className="mx-auto max-w-md text-center">
        <p className="font-heading text-xl">This market is not open</p>
        <p className="mt-2 text-sm text-muted-foreground">It may have closed at kickoff.</p>
        <Link href="/markets" className="mt-4 inline-block text-sm underline underline-offset-4">
          See open markets
        </Link>
      </div>
    );
  }
  if (!data || !market) {
    return <div className="mx-auto h-72 max-w-md animate-pulse rounded-2xl border border-border bg-card" aria-busy="true" />;
  }
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6">
      <BetSlip market={market} info={data} initialOutcome={0} />
    </div>
  );
}
