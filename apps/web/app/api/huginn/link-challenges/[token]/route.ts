import { readLinkChallenge } from "@/lib/huginn-profile";
import { profileApiError } from "@/lib/profile-api-response";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    return Response.json(await readLinkChallenge(token), {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return profileApiError(error, "link challenge lookup");
  }
}
