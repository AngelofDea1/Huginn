import { randomUUID } from "node:crypto";
import {
  createGroupPrediction,
  placeGroupBet,
  resolveGroupPrediction,
  type GroupPlatform,
} from "@/lib/group-predictions";
import { getWalletFromSession, isAllowedProfileOrigin, ProfileServiceError } from "@/lib/huginn-profile";
import { profileApiError } from "@/lib/profile-api-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  getGroupPrediction,
  listGroupPredictions,
  saveGroupPrediction,
} from "@/lib/group-predictions-store";

export const runtime = "nodejs";
const noStore = { "cache-control": "no-store" };

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (id) {
      const prediction = await getGroupPrediction(id);
      if (!prediction) throw new ProfileServiceError(404, "Prediction not found.");
      return Response.json({ prediction }, { headers: noStore });
    }
    const predictions = await listGroupPredictions(25);
    return Response.json({ predictions }, { headers: noStore });
  } catch (error) {
    return profileApiError(error, "group-predictions:get");
  }
}

export async function POST(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) throw new ProfileServiceError(403, "Request origin is not allowed.");
    const wallet = getWalletFromSession(request);
    if (!wallet) throw new ProfileServiceError(401, "Sign in with your wallet first.");

    const rate = await checkRateLimit("group-predictions:create", `${wallet}:${getClientIp(request)}`, 10, 3600);
    if (!rate.allowed) throw new ProfileServiceError(429, "Too many predictions created. Try again later.");

    const body = (await request.json().catch(() => null)) as {
      question?: string;
      options?: string[];
      platform?: GroupPlatform;
      groupId?: string;
      closesAt?: number;
    } | null;

    if (!body) throw new ProfileServiceError(400, "Invalid JSON body.");

    const prediction = createGroupPrediction({
      id: `gp_${randomUUID()}`,
      question: body.question ?? "",
      options: Array.isArray(body.options) ? body.options : [],
      platform: body.platform ?? "web",
      groupId: body.groupId ?? "web-community",
      creatorId: wallet,
      closesAt: Number(body.closesAt),
    });

    await saveGroupPrediction(prediction);
    return Response.json({ prediction }, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof Error && !(error instanceof ProfileServiceError)) {
      return Response.json({ error: error.message }, { status: 400, headers: noStore });
    }
    return profileApiError(error, "group-predictions:create");
  }
}

export async function PATCH(request: Request) {
  try {
    if (!isAllowedProfileOrigin(request)) throw new ProfileServiceError(403, "Request origin is not allowed.");
    const wallet = getWalletFromSession(request);
    if (!wallet) throw new ProfileServiceError(401, "Sign in with your wallet first.");

    const body = (await request.json().catch(() => null)) as {
      id?: string;
      action?: "bet" | "resolve";
      optionIndex?: number;
      amount?: number;
    } | null;

    if (!body?.id || !body.action) {
      throw new ProfileServiceError(400, "Prediction id and action are required.");
    }

    const existing = await getGroupPrediction(body.id);
    if (!existing) throw new ProfileServiceError(404, "Prediction not found.");

    const updated =
      body.action === "bet"
        ? placeGroupBet(existing, Number(body.optionIndex), Number(body.amount))
        : resolveGroupPrediction(existing, Number(body.optionIndex), wallet);

    await saveGroupPrediction(updated);
    return Response.json({ prediction: updated }, { headers: noStore });
  } catch (error) {
    if (error instanceof Error && !(error instanceof ProfileServiceError)) {
      return Response.json({ error: error.message }, { status: 400, headers: noStore });
    }
    return profileApiError(error, "group-predictions:patch");
  }
}
