"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export function formatCountdown(remainingSeconds: number): string {
  if (remainingSeconds <= 0) return "Dispute window ended";
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s remaining`;
}

export function VerifyStatusBanner({
  status,
  disputeDeadlineSec,
  disputeEndLabel,
}: {
  status: number;
  disputeDeadlineSec: number | null;
  disputeEndLabel: string;
}) {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (status !== 2 || !disputeDeadlineSec) return;
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, [status, disputeDeadlineSec]);

  if (status === 2 && disputeDeadlineSec) {
    const remaining = Math.max(0, disputeDeadlineSec - nowSec);
    return (
      <div className="rounded-2xl border border-border bg-card p-5 text-center sm:p-6">
        <p className="m-0 text-sm font-semibold text-foreground">
          Claims open when the dispute window ends
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Ends {disputeEndLabel} ({formatCountdown(remaining)})
        </p>
      </div>
    );
  }

  if (status === 3) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-5 text-center sm:p-6">
        <p className="m-0 text-sm text-muted-foreground">
          This market is finalized. If you backed the winning outcome, you can claim your payout.
        </p>
        <Link
          href="/portfolio"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
        >
          Claim your winnings
        </Link>
      </div>
    );
  }

  return null;
}
