import { redeemChatLinkCode, verifyInternalApiRequest } from "@/lib/huginn-profile";
import { profileApiError, readJsonBody } from "@/lib/profile-api-response";

export const runtime = "nodejs";

/** Called by the Telegram and Discord bots with the internal token. */
export async function POST(request: Request) {
  try {
    verifyInternalApiRequest(request);
    const body = ((await readJsonBody(request)) ?? {}) as Record<string, unknown>;
    const { wallet } = await redeemChatLinkCode(body.platform, body.userId, body.code);
    return Response.json({ ok: true, wallet }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return profileApiError(error, "chat link redeem");
  }
}
