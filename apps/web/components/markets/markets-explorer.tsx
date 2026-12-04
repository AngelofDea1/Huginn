"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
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

type Source = "huginn" | "polymarket";
type Day = "all" | "today" | "tomorrow";

type PolyItem = { id: string; title: string; yes: number; closes: string | null; volume: number; url: string };

const SOURCES: Array<{ id: Source; label: string; note: string }> = [
  { id: "huginn", label: "Huginn", note: "Pre-match football pools. Bet here or from Telegram." },
  { id: "polymarket", label: "Polymarket", note: "Read-only. Bets are placed on Polymarket." },
];

function dayMatch(iso: string, day: Day) {
  if (day === "all") return true;
  const date = new Date(iso);
  const now = new Date();
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((start(date) - start(now)) / 86_400_000);
  return day === "today" ? diff === 0 : diff === 1;
}

export function MarketsExplorer() {
  const [source, setSource] = useState<Source>("huginn");
  const [day, setDay] = useState<Day>("all");
  const [data, setData] = useState<MarketsResponse | null>(null);
  const [poly, setPoly] = useState<{ items: PolyItem[]; error?: string } | null>(null);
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

  useEffect(() => {
    if (source !== "polymarket" || poly) return;
    const controller = new AbortController();
    fetch("/api/huginn/polymarket", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<{ items: PolyItem[]; error?: string }>)
      .then((payload) => setPoly(payload))
      .catch(() => {
        if (!controller.signal.aborted) setPoly({ items: [], error: "Polymarket is not reachable right now." });
      });
    return () => controller.abort();
  }, [source, poly]);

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
        <p className="m-0 max-w-[480px] text-center text-sm text-muted-foreground">{SOURCES.find((item) => item.id === source)?.note}</p>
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

      {source === "polymarket" && (
        <>
          {!poly && <SkeletonGrid />}
          {poly?.error && <Empty title="Polymarket is unavailable" body={poly.error} />}
          {poly && !poly.error && poly.items.length === 0 && (
            <Empty title="No football markets found" body="Polymarket has no open football markets right now." />
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {poly?.items.map((item) => (
              <article key={item.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5">
                <div>
                  <h2 className="m-0 text-base font-medium leading-snug">{item.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.closes ? `Ends ${new Date(item.closes).toLocaleDateString()}` : "No end date"} ·{" "}
                    ${item.volume.toLocaleString()} traded
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="m-0 text-sm">
                    <span className="font-medium">Yes {Math.round(item.yes * 100)}%</span>
                    <span className="text-muted-foreground"> · No {Math.round((1 - item.yes) * 100)}%</span>
                  </p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm text-foreground no-underline hover:border-primary"
                  >
                    Open on Polymarket <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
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
