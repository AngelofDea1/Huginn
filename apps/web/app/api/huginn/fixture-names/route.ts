import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const idsParam = searchParams.get("ids") || "";
  const ids = idsParam
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
    .slice(0, 20);

  const fdKey = process.env.FOOTBALL_DATA_API_KEY;
  if (!fdKey || ids.length === 0) {
    return NextResponse.json({ names: {} });
  }

  const names: Record<string, string> = {};
  await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await fetch(`https://api.football-data.org/v4/matches/${id}`, {
          headers: { "X-Auth-Token": fdKey },
          signal: AbortSignal.timeout(4000),
          next: { revalidate: 3600 },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          homeTeam?: { name?: string };
          awayTeam?: { name?: string };
        };
        if (data.homeTeam?.name && data.awayTeam?.name) {
          names[id] = `${data.homeTeam.name} vs ${data.awayTeam.name}`;
        }
      } catch {
        // skip
      }
    }),
  );

  return NextResponse.json({ names });
}
