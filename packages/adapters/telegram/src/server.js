import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { handleTelegramUpdate, sendTelegramMessage } from "./telegram.js";

const WEBHOOK_PATH = "/telegram/webhook";
const MAX_UPDATE_BYTES = 64 * 1024;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function jsonResponse(response, status, value) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(value));
}

function hasValidSecret(expected, received) {
  if (
    typeof received !== "string" ||
    expected.length === 0 ||
    expected.length !== received.length
  ) {
    return false;
  }

  return timingSafeEqual(Buffer.from(expected), Buffer.from(received));
}

async function readUpdate(request) {
  const contentType = (request.headers["content-type"] ?? "").split(";")[0].trim();
  if (contentType !== "application/json") {
    throw new RequestError(415, "Expected application/json");
  }

  const chunks = [];
  let size = 0;
  let tooLarge = false;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_UPDATE_BYTES) {
      tooLarge = true;
      chunks.length = 0;
    } else if (!tooLarge) {
      chunks.push(chunk);
    }
  }

  if (tooLarge) throw new RequestError(413, "Request body is too large");
  if (size === 0) throw new RequestError(400, "Request body is required");

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "Invalid JSON");
  }
}

export function createTelegramServer({
  botToken,
  webhookSecret,
  apiUrl = process.env.HUGINN_API_URL,
  profileApiUrl = process.env.HUGINN_PROFILE_API_URL,
  internalToken = process.env.HUGINN_INTERNAL_API_TOKEN,
  fetchImpl = fetch,
  logger = console,
}) {
  if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is required");
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret ?? "")) {
    throw new Error("TELEGRAM_WEBHOOK_SECRET must use 1-256 letters, numbers, underscores, or hyphens");
  }

  return createServer(async (request, response) => {
    let url;
    try {
      url = new URL(request.url ?? "/", "http://localhost");
    } catch {
      return jsonResponse(response, 400, { error: "Invalid request URL" });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse(response, 200, { status: "ok" });
    }
    if (url.pathname !== WEBHOOK_PATH) {
      return jsonResponse(response, 404, { error: "Not found" });
    }
    if (request.method !== "POST") {
      response.setHeader("allow", "POST");
      return jsonResponse(response, 405, { error: "Method not allowed" });
    }
    if (!hasValidSecret(webhookSecret, request.headers["x-telegram-bot-api-secret-token"])) {
      return jsonResponse(response, 401, { error: "Unauthorized" });
    }

    try {
      const update = await readUpdate(request);
      if (update?.callback_query?.id) {
        await fetchImpl(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ callback_query_id: update.callback_query.id }),
        }).catch(() => {});
      }

      await handleTelegramUpdate(
        update,
        (chatId, text, replyMarkup) => sendTelegramMessage(botToken, chatId, text, fetchImpl, replyMarkup),
        {
          apiUrl,
          profileApiUrl,
          internalToken,
          fetchImpl,
          onError: (error) => logger.error("Telegram command failed:", error?.name ?? "Error"),
        },
      );
      return jsonResponse(response, 200, { ok: true });
    } catch (error) {
      if (error instanceof RequestError) {
        return jsonResponse(response, error.status, { error: error.message });
      }

      logger.error("Telegram webhook processing failed:", error?.name ?? "Error");
      return jsonResponse(response, 502, { error: "Update processing failed" });
    }
  });
}
