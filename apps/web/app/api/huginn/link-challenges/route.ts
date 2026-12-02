import { createLinkChallenge, verifyInternalApiRequest } from "@/lib/huginn-profile";
import { profileApiError, readJsonBody } from "@/lib/profile-api-response";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    verifyInternalApiRequest(request);
    const body = await readJsonBody(request);
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Invalid chat identity." }, { status: 400 });
    }

    const { platform, userId } = body as Record<string, unknown>;
    if ((platform !== "telegram" && platform !== "discord") || typeof userId !== "string") {
      return Response.json({ error: "Invalid chat identity." }, { status: 400 });
    }
    const challenge = await createLinkChallenge(platform, userId);
    const webUrl = process.env.HUGINN_WEB_URL;
    if (!webUrl) throw new Error("HUGINN_WEB_URL is not configured");
    const url = new URL("/link", webUrl);
    url.searchParams.set("token", challenge.token);

    return Response.json(
      { url: url.toString(), expiresAt: challenge.expiresAt },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return profileApiError(error, "link challenge");
  }
}
