import { completeWalletLink, createWalletSession } from "@/lib/huginn-profile";
import { profileApiError, readJsonBody, sessionCookieHeader } from "@/lib/profile-api-response";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const body = await readJsonBody(request);
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Invalid wallet signature." }, { status: 400 });
    }

    const { wallet, signature } = body as Record<string, unknown>;
    const result = await completeWalletLink(token, wallet, signature);
    const session = createWalletSession(result.wallet);
    return Response.json(result, {
      headers: {
        "cache-control": "no-store",
        "set-cookie": sessionCookieHeader(session),
      },
    });
  } catch (error) {
    return profileApiError(error, "wallet link verification");
  }
}
