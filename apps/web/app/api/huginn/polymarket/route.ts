export const runtime = "nodejs";

type GammaMarket = {
  id?: string;
  question?: string;
  outcomePrices?: string;
  endDate?: string;
  volumeNum?: number;
  liquidityNum?: number;
};
type GammaEvent = { slug?: string; title?: string; markets?: GammaMarket[] };

const noStore = { "cache-control": "no-store" };

function yesPrice(raw: string | undefined) {
  try {
    const parsed = JSON.parse(raw ?? "[]");
    const yes = Number(Array.isArray(parsed) ? parsed[0] : NaN);
    return Number.isFinite(yes) && yes >= 0 && yes <= 1 ? yes : null;
  } catch {
    return null;
  }
}

/** Read-only football listing from Polymarket. Huginn does not trade on Polymarket. */
export async function GET() {
  try {
    const url = new URL("https://gamma-api.polymarket.com/events");
    url.searchParams.set("tag_slug", "soccer");
    url.searchParams.set("active", "true");
    url.searchParams.set("closed", "false");
    url.searchParams.set("limit", "12");
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 120 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const events = (await res.json()) as GammaEvent[];
    const items = (Array.isArray(events) ? events : []).flatMap((event) =>
      (event.markets ?? []).slice(0, 1).flatMap((market) => {
        const yes = yesPrice(market.outcomePrices);
        const title = market.question ?? event.title;
        if (!title || yes === null || !event.slug) return [];
        return [
          {
            id: String(market.id ?? event.slug),
            title,
            yes,
            closes: market.endDate ?? null,
            volume: Math.round(Number(market.volumeNum) || 0),
            url: `https://polymarket.com/event/${encodeURIComponent(event.slug)}`,
          },
        ];
      }),
    );
    return Response.json({ items }, { headers: noStore });
  } catch {
    return Response.json(
      { items: [], error: "Polymarket is not reachable right now." },
      { status: 502, headers: noStore },
    );
  }
}
