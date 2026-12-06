"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Fixture = {
  id: string;
  home: string;
  away: string;
  kickoff: string;
  status: string;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
};
type Feed = { live: Fixture[]; upcoming: Fixture[]; error?: string };

const REFRESH_MS = 60_000;

export function LiveFeed() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/huginn/fixtures", { cache: "no-store" });
        const payload = (await response.json()) as Feed;
        if (active) {
          setFeed(payload);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  if (failed && !feed) {
    return <Notice title="Live scores are unavailable" body="Refresh the page in a moment." />;
  }
  if (!feed) {
    return <div className="mx-auto h-40 max-w-[760px] animate-pulse rounded-2xl border border-border bg-card" aria-busy="true" />;
  }
  if (feed.error) {
    return <Notice title="Live scores are unavailable" body={feed.error} />;
  }

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-10">
      <section aria-labelledby="live-now">
        <h2 id="live-now" className="mb-4 text-center font-heading text-2xl font-normal">
          Live now
        </h2>
        {feed.live.length === 0 ? (
          <Notice title="No matches are live" body="Scores appear here as soon as a match kicks off." />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {feed.live.map((match) => (
              <li
                key={match.id}
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3.5 transition-colors hover:border-border/80 sm:gap-5 sm:px-5 sm:py-4"
              >
                <span className="truncate text-right text-sm font-medium sm:text-base" title={match.home}>
                  {match.home}
                </span>
                <span className="flex shrink-0 flex-col items-center gap-1 rounded-xl border border-border/60 bg-background/60 px-3 py-1.5 sm:px-4">
                  <span className="font-heading text-xl tabular-nums tracking-tight sm:text-2xl">
                    {match.homeScore ?? 0} - {match.awayScore ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-primary">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" aria-hidden="true" />
                    {match.status === "HT" ? "Half time" : match.minute ? `${match.minute}'` : "Live"}
                  </span>
                </span>
                <span className="truncate text-left text-sm font-medium sm:text-base" title={match.away}>
                  {match.away}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="up-next">
        <h2 id="up-next" className="mb-4 text-center font-heading text-2xl font-normal">
          Up next
        </h2>
        {feed.upcoming.length === 0 ? (
          <Notice title="No fixtures scheduled" body="Check again closer to match day." />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {feed.upcoming.slice(0, 12).map((match) => (
              <li
                key={match.id}
                className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm transition-colors hover:border-border/80 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground sm:w-28 sm:text-sm">
                  {new Date(match.kickoff).toLocaleString([], {
                    weekday: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium sm:text-base">
                  {match.home} <span className="text-muted-foreground">vs</span> {match.away}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Want goal alerts in chat?{" "}
          <Link href="/portfolio" className="text-foreground underline underline-offset-4">
            Connect Telegram or Discord
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border px-6 py-10 text-center">
      <p className="m-0 font-heading text-lg">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
