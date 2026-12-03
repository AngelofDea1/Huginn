import {
  createChatKey,
  getWalletFromSession,
  isAllowedProfileOrigin,
  ProfileServiceError,
} from "@/lib/huginn-profile";
import { profileApiError } from "@/lib/profile-api-response";

export const runtime = "nodejs";

/**
 * Creates a fresh chat key for the signed-in wallet. The secret stays encrypted on the server for
 * the relayer. The wallet then authorises the returned public key on-chain with its own limits.
 */
export async function POST(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) throw new ProfileServiceError(403, "Request origin is not allowed.");
    const wallet = getWalletFromSession(request);
    if (!wallet) throw new ProfileServiceError(401, "Sign in with your wallet first.");
    return Response.json(await createChatKey(wallet), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return profileApiError(error, "chat key");
  }
}
