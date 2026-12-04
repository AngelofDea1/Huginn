import { getWalletFromSession, isAllowedProfileOrigin, ProfileServiceError } from "@/lib/huginn-profile";
import { profileApiError } from "@/lib/profile-api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** Sends 100 test USDC to the signed-in wallet through the relayer. Devnet only. */
export async function POST(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) throw new ProfileServiceError(403, "Request origin is not allowed.");
    const wallet = getWalletFromSession(request);
    if (!wallet) throw new ProfileServiceError(401, "Sign in with your wallet first.");

    const ip = getClientIp(request);
    const rate = await checkRateLimit("faucet", `${wallet}:${ip}`, 5, 3600);
    if (!rate.allowed) {
      throw new ProfileServiceError(429, "Too many faucet requests. Please try again later.");
    }

    const relayerUrl = process.env.RELAYER_URL;
    const token = process.env.HUGINN_INTERNAL_API_TOKEN;
    if (!relayerUrl || !token) throw new ProfileServiceError(503, "The test USDC faucet is not configured.");

    const response = await fetch(new URL("/faucet", relayerUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ wallet }),
      signal: AbortSignal.timeout(45_000),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: string; signature?: string; amount?: string };
    if (!response.ok) {
      throw new ProfileServiceError(response.status === 429 ? 429 : 502, payload.error ?? "The faucet is unavailable.");
    }
    return Response.json(
      { signature: payload.signature, amount: payload.amount },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return profileApiError(error, "faucet");
  }
}
