import { getLinkedChatProfile, verifyInternalApiRequest } from "@/lib/huginn-profile";
import { profileApiError } from "@/lib/profile-api-response";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    verifyInternalApiRequest(request);
    const url = new URL(request.url);
    const platform = url.searchParams.get("platform");
    const userId = url.searchParams.get("userId");
    const result = await getLinkedChatProfile(
      platform as "telegram" | "discord",
      userId ?? "",
    );
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return profileApiError(error, "chat profile lookup");
  }
}
