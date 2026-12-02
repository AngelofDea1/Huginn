import { NextRequest } from "next/server";
import { Redis } from "@upstash/redis";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      marketName?: string;
      contact?: string;
      notes?: string;
    } | null;

    const marketName = body?.marketName?.trim() ?? "";
    const contact = body?.contact?.trim() ?? "";
    const notes = body?.notes?.trim() ?? "";

    if (!marketName || !contact) {
      return Response.json(
        { error: "Market name and contact are required." },
        { status: 400 },
      );
    }

    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (url && token) {
      const redis = new Redis({ url, token });
      await redis.lpush(
        "huginn:partner_requests",
        JSON.stringify({ marketName, contact, notes, createdAt: Date.now() }),
      );
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Unable to save request." }, { status: 500 });
  }
}
