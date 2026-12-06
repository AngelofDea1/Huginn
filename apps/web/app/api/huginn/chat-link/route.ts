import {
  createChatLinkCode,
  getLinkedPlatforms,
  getWalletFromSession,
  isAllowedProfileOrigin,
  ProfileServiceError,
  unlinkPlatform,
} from "@/lib/huginn-profile";
import { profileApiError, readJsonBody } from "@/lib/profile-api-response";

export const runtime = "nodejs";

function requireWallet(request: Request) {
  const wallet = getWalletFromSession(request);
  if (!wallet) throw new ProfileServiceError(401, "Sign in with your wallet first.");
  return wallet;
}

export async function GET(request: Request) {
  try {
    const wallet = requireWallet(request);
    return Response.json(await getLinkedPlatforms(wallet), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return profileApiError(error, "linked chats");
  }
}

export async function POST(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) throw new ProfileServiceError(403, "Request origin is not allowed.");
    const wallet = requireWallet(request);
    const body = (await readJsonBody(request)) as Record<string, unknown> | null;
    const platform = body?.platform;
    const { code, expiresAt } = await createChatLinkCode(wallet, String(platform));
    const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
    const telegramUrl = bot ? `https://t.me/${bot}?start=link_${code}` : null;
    const telegramGroupUrl = bot ? `https://t.me/${bot}?startgroup=true` : null;
    return Response.json(
      { code, expiresAt, telegramUrl, telegramGroupUrl },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return profileApiError(error, "chat link code");
  }
}

export async function DELETE(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) throw new ProfileServiceError(403, "Request origin is not allowed.");
    const wallet = requireWallet(request);
    const body = (await readJsonBody(request)) as Record<string, unknown> | null;
    await unlinkPlatform(wallet, body?.platform);
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return profileApiError(error, "chat unlink");
  }
}
