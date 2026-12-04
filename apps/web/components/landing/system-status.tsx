"use client";

import { useEffect, useState } from "react";

type Status = { healthy: boolean; parts: Record<string, "ok" | "down" | "unset"> };

const LABELS: Record<string, string> = {
  chain: "Solana RPC",
  redis: "Data store",
  relayer: "Relayer",
  resolver: "Resolver",
  fixtures: "Match data",
};

export function SystemStatus() {
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/huginn/status", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<Status>)
      .then(setStatus)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!status) return null;
  const down = Object.entries(status.parts)
    .filter(([, value]) => value === "down")
    .map(([key]) => LABELS[key] ?? key);

  return (
    <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${status.healthy ? "bg-primary" : "bg-destructive"}`}
      />
      {status.healthy ? "All systems running" : `Not running: ${down.join(", ")}`}
    </p>
  );
}
