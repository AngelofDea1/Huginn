export type MarketRow = {
  operator: string;
  address: string;
  marketId: string;
  home: string;
  away: string;
  kickoff: string;
  pools: string[];
};

export type MarketsResponse = {
  configured?: boolean;
  paused?: boolean;
  usdcMint?: string;
  perUserCap?: string;
  feeBps?: number;
  markets: MarketRow[];
  error?: string;
};

export const OUTCOMES = ["Home", "Draw", "Away"] as const;

export function totalPool(pools: string[]) {
  return pools.reduce((sum, value) => sum + BigInt(value), BigInt(0));
}

/** Share of the pool on each outcome, as whole percentages. Null when the pool is empty. */
export function sharePercents(pools: string[]) {
  const total = totalPool(pools);
  if (total === BigInt(0)) return null;
  return pools.map((value) => Number((BigInt(value) * BigInt(1000)) / total) / 10);
}

export function kickoffLabel(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((dayStart(date) - dayStart(now)) / 86_400_000);
  if (diffDays === 0) return `Today ${time}`;
  if (diffDays === 1) return `Tomorrow ${time}`;
  return `${date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} ${time}`;
}

export function closesIn(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "Closed";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `Closes in ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Closes in ${hours}h ${minutes % 60}m`;
  return `Closes in ${Math.floor(hours / 24)}d`;
}
