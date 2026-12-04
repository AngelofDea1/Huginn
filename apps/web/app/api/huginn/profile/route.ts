import {
  getLinkedPlatforms,
  getProfilePreferences,
  getWalletFromSession,
  isAllowedProfileOrigin,
  saveProfilePreferences,
} from "@/lib/huginn-profile";
import { profileApiError, readJsonBody } from "@/lib/profile-api-response";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const wallet = getWalletFromSession(request);
    if (!wallet) {
      return Response.json({ error: "Connect and verify your wallet to view your profile." }, { status: 401 });
    }
    return Response.json(
      { wallet, preferences: await getProfilePreferences(wallet), linked: await getLinkedPlatforms(wallet) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return profileApiError(error, "profile lookup");
  }
}

export async function PUT(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) {
      return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
    }
    const wallet = getWalletFromSession(request);
    if (!wallet) {
      return Response.json({ error: "Connect and verify your wallet to save your profile." }, { status: 401 });
    }
    const body = await readJsonBody(request);
    const preferences = await saveProfilePreferences(wallet, body);
    return Response.json(
      { wallet, preferences },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return profileApiError(error, "profile update");
  }
}
