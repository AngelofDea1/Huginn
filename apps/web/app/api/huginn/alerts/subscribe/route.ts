import { NextResponse } from "next/server";

const VALID_PLATFORMS = new Set(["telegram", "discord"]);

async function upstashCommand(command: (string | number)[]) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok ? res.json() : null;
}

export async function POST(request: Request) {
  const internalToken = process.env.HUGINN_INTERNAL_API_TOKEN;
  if (!internalToken) {
    return NextResponse.json({ error: "Internal API token not configured" }, { status: 503 });
  }
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${internalToken}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { platform?: string; chatId?: string; fixtureId?: string };
  try {
    body = (await request.json()) as { platform?: string; chatId?: string; fixtureId?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const platform = String(body.platform ?? "").trim().toLowerCase();
  const chatId = String(body.chatId ?? "").trim();
  const fixtureId = String(body.fixtureId ?? "").trim();

  if (!VALID_PLATFORMS.has(platform) || !chatId || !fixtureId) {
    return NextResponse.json({ error: "platform, chatId, and fixtureId are required" }, { status: 400 });
  }

  const key = `huginn:alerts:sub:${fixtureId}`;
  const member = `${platform}:${chatId}`;
  const added = await upstashCommand(["SADD", key, member]);
  if (added === null) {
    return NextResponse.json({ ok: true, persisted: false });
  }
  await upstashCommand(["EXPIRE", key, 7 * 24 * 60 * 60]);

  return NextResponse.json({ ok: true, persisted: true });
}
