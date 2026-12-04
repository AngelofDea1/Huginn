import { fixturesConfigured, getFixtureFeed, toBotFeed } from "@/lib/fixtures";

export const runtime = "nodejs";

/** Bot-facing feed. Keeps the shape that @huginn/core/fixtures parses. */
export async function GET() {
  if (!fixturesConfigured()) {
    return Response.json({ live: [], upcoming: [] }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  try {
    return Response.json(toBotFeed(await getFixtureFeed()), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ live: [], upcoming: [] }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}
