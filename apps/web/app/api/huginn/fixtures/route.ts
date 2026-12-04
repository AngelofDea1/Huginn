import { fixturesConfigured, getFixtureFeed } from "@/lib/fixtures";

export const runtime = "nodejs";

export async function GET() {
  if (!fixturesConfigured()) {
    return Response.json(
      { error: "Match data is not configured.", live: [], upcoming: [] },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
  try {
    return Response.json(await getFixtureFeed(), {
      headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=60" },
    });
  } catch {
    return Response.json(
      { error: "Match data is temporarily unavailable.", live: [], upcoming: [] },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
