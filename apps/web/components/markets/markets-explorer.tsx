"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatUsdcAmount } from "@/lib/huginn-chain";
import { BetSlip } from "@/components/markets/bet-slip";
import {
  OUTCOMES,
  closesIn,
  kickoffLabel,
  sharePercents,
  totalPool,
  type MarketRow,
  type MarketsResponse,
} from "@/components/markets/types";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

type Source = "huginn";
type Day = "all" | "today" | "tomorrow";

const SOURCES: Array<{ id: Source; label: string; note: string }> = [
  { id: "huginn", label: "Huginn markets (on-chain, bettable)", note: "Pre-match football pools on Solana devnet. Bet here or from Telegram and Discord." },
];

function dayMatch(iso: string, day: Day) {
  if (day === "all") return true;
  const date = new Date(iso);
  const now = new Date();
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((start(date) - start(now)) / 86_400_000);
  return day === "today" ? diff === 0 : diff === 1;
}

export function MarketsExplorer({
  initialData = null,
  initialTimedOut = false,
}: {
  initialData?: MarketsResponse | null;
  initialTimedOut?: boolean;
}) {
  const [source, setSource] = useState<Source>("huginn");
  const [day, setDay] = useState<Day>("all");
  const [data, setData] = useState<MarketsResponse | null>(initialData);
  const [loadError, setLoadError] = useState("");
  const [slip, setSlip] = useState<{ market: MarketRow; outcome: number } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/huginn/markets", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<MarketsResponse>)
      .then((payload) => setData(payload))
      .catch(() => {
        if (!controller.signal.aborted) setLoadError("Markets could not be loaded. Refresh to try again.");
      });
    return () => controller.abort();
  }, []);

  const markets = useMemo(
    () =>
      (data?.markets ?? [])
        .filter((market) => dayMatch(market.kickoff, day))
        .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff)),
    [data, day],
  );

  return (
    <div className="mx-auto w-full max-w-[1120px]">
      <div className="mb-6 flex flex-col items-center gap-3">
        <div role="tablist" aria-label="Market source" className="inline-flex rounded-xl border border-border bg-card p-1">
          {SOURCES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={source === item.id}
              onClick={() => setSource(item.id)}
              className={`h-11 cursor-pointer rounded-lg px-5 text-sm font-medium transition-colors ${
                source === item.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="m-0 max-w-[480px] text-center text-sm text-muted-foreground">
          {!data && !loadError && initialTimedOut
            ? "Devnet markets are taking longer than usual to load. Refreshing in your browser…"
            : SOURCES.find((item) => item.id === source)?.note}
        </p>
      </div>

      {source === "huginn" && (
        <>
          <div className="mb-5 flex justify-center gap-2" role="group" aria-label="Day">
            {(["all", "today", "tomorrow"] as Day[]).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={day === value}
                onClick={() => setDay(value)}
                className={`h-11 cursor-pointer rounded-full border px-4 text-sm capitalize ${
                  day === value ? "border-primary text-foreground" : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {value === "all" ? "All matches" : value}
              </button>
            ))}
          </div>

          {loadError && <Empty title="Markets are unavailable" body={loadError} />}
          {!loadError && !data && <SkeletonGrid />}
          {data && data.configured === false && (
            <Empty title="Markets open soon" body="Huginn is being set up on devnet. Check back shortly." />
          )}
          {data && data.configured !== false && data.error && markets.length === 0 && (
            <Empty title="Matches are unavailable" body={data.error} />
          )}
          {data && data.configured !== false && !data.error && markets.length === 0 && (
            <Empty
              title="No open markets for this day"
              body="New matches are added before every kickoff. Try another day."
            />
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {markets.map((market) => {
              const shares = sharePercents(market.pools);
              return (
                <article key={market.address} className="rounded-2xl border border-border bg-card p-5">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="m-0 font-heading text-xl font-normal leading-snug">
                        {market.home} vs {market.away}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {kickoffLabel(market.kickoff)} · {closesIn(market.kickoff)}
                      </p>
                    </div>
                    <p className="m-0 shrink-0 text-right text-sm text-muted-foreground">
                      {formatUsdcAmount(totalPool(market.pools))} USDC
                      <br />
                      in pool
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {OUTCOMES.map((label, index) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setSlip({ market, outcome: index })}
                        className="flex h-16 cursor-pointer flex-col items-center justify-center rounded-xl border border-border bg-background text-sm transition-colors hover:border-primary"
                      >
                        <span className="font-medium">{label}</span>
                        <span className="text-xs text-muted-foreground">
                          {shares ? `${Math.round(shares[index])}%` : "Be first"}
                        </span>
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <p className="mx-auto mt-10 max-w-md text-center text-sm text-muted-foreground">
        Run a prediction market?{" "}
        <Link href="/for-markets" className="text-foreground underline underline-offset-4">
          Add it to Huginn
        </Link>
        .
      </p>

      <Sheet open={slip !== null} onOpenChange={(open) => !open && setSlip(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto p-6 sm:max-w-md">
          <SheetTitle className="sr-only">Place a bet</SheetTitle>
          <SheetDescription className="sr-only">Choose an outcome and an amount.</SheetDescription>
          {slip && data && (
            <div className="mt-8">
              <BetSlip
                key={`${slip.market.address}-${slip.outcome}`}
                market={slip.market}
                info={data}
                initialOutcome={slip.outcome}
              />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <h2 className="m-0 font-heading text-xl font-normal">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Loading markets">
      {[0, 1, 2, 3].map((key) => (
        <div key={key} className="h-36 animate-pulse rounded-2xl border border-border bg-card" />
      ))}
    </div>
  );
}
