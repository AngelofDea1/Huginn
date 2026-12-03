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
                className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4"
              >
                <span className="text-right text-base font-medium">{match.home}</span>
                <span className="flex flex-col items-center">
                  <span className="font-heading text-2xl">
                    {match.homeScore ?? 0} - {match.awayScore ?? 0}
                  </span>
                  <span className="text-xs text-primary">
                    {match.status === "HT" ? "Half time" : match.minute ? `${match.minute}'` : "Live"}
                  </span>
                </span>
                <span className="text-base font-medium">{match.away}</span>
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
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {feed.upcoming.slice(0, 12).map((match) => (
              <li
                key={match.id}
                className="grid grid-cols-[5.5rem_1fr] items-center gap-4 rounded-xl border border-border px-4 py-3 text-sm"
              >
                <span className="text-muted-foreground">
                  {new Date(match.kickoff).toLocaleString([], {
                    weekday: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="font-medium">
                  {match.home} vs {match.away}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Want goal alerts in chat?{" "}
          <Link href="/portfolio?tab=chats" className="text-foreground underline underline-offset-4">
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
