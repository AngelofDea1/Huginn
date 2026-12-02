import { createWebWalletChallenge, isAllowedProfileOrigin } from "@/lib/huginn-profile";
import { profileApiError, readJsonBody } from "@/lib/profile-api-response";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) {
      return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
    }
    const body = await readJsonBody(request);
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Invalid wallet address." }, { status: 400 });
    }
    const challenge = await createWebWalletChallenge((body as Record<string, unknown>).wallet);
    return Response.json(challenge, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return profileApiError(error, "wallet challenge");
  }
}
