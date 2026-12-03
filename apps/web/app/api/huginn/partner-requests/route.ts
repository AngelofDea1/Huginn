import { Redis } from "@upstash/redis";
import { isAllowedProfileOrigin } from "@/lib/huginn-profile";

export const runtime = "nodejs";

const MAX = { marketName: 80, contact: 120, notes: 1000 };
const noStore = { "cache-control": "no-store" };

export async function POST(request: Request) {
  if (!isAllowedProfileOrigin(request)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: noStore });
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return Response.json({ error: "Requests are not open right now. Please try again later." }, { status: 503, headers: noStore });
  }

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const read = (key: keyof typeof MAX) => (typeof body?.[key] === "string" ? (body[key] as string).trim() : "");
    const marketName = read("marketName");
    const contact = read("contact");
    const notes = read("notes");

    if (!marketName || !contact) {
      return Response.json({ error: "Market name and contact are required." }, { status: 400, headers: noStore });
    }
    if (marketName.length > MAX.marketName || contact.length > MAX.contact || notes.length > MAX.notes) {
      return Response.json({ error: "One of the fields is too long." }, { status: 400, headers: noStore });
    }

    const redis = new Redis({ url, token });
    const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0]!.trim();
    const key = `huginn:partner_requests:rate:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 3600);
    if (count > 5) {
      return Response.json({ error: "Too many requests. Try again in an hour." }, { status: 429, headers: noStore });
    }

    await redis.lpush(
      "huginn:partner_requests",
      JSON.stringify({ marketName, contact, notes, createdAt: Date.now() }),
    );
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json({ error: "Could not save your request. Try again." }, { status: 500, headers: noStore });
  }
}
