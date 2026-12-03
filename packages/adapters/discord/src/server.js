import { createPublicKey, verify } from "node:crypto";
import { createServer } from "node:http";
import { buildCommandReply, isFixtureCommand, isProfileCommand } from "./commands.js";

const INTERACTIONS_PATH = "/discord/interactions";
const MAX_BODY_BYTES = 64 * 1024;
const MAX_SIGNATURE_AGE_MS = 5 * 60 * 1000;
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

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

function readPublicKey(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error("DISCORD_PUBLIC_KEY must be 64 hexadecimal characters");
  }
  return createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(value, "hex")]),
    format: "der",
    type: "spki",
  });
}

function hasValidSignature(request, body, publicKey, now) {
  const timestamp = request.headers["x-signature-timestamp"];
  const signature = request.headers["x-signature-ed25519"];
  if (
    typeof timestamp !== "string" ||
    !/^\d{1,12}$/.test(timestamp) ||
    typeof signature !== "string" ||
    !/^[a-f0-9]{128}$/i.test(signature)
  ) {
    return false;
  }

  const timestampMs = Number(timestamp) * 1000;
  if (!Number.isSafeInteger(timestampMs) || Math.abs(now - timestampMs) > MAX_SIGNATURE_AGE_MS) {
    return false;
  }

  try {
    return verify(
      null,
      Buffer.concat([Buffer.from(timestamp), body]),
      publicKey,
      Buffer.from(signature, "hex"),
    );
  } catch {
    return false;
  }
}

async function readBody(request) {
  const contentType = (request.headers["content-type"] ?? "").split(";")[0].trim();
  if (contentType !== "application/json") {
    throw new RequestError(415, "Expected application/json");
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new RequestError(413, "Request body is too large");
    chunks.push(chunk);
  }

  if (size === 0) throw new RequestError(400, "Request body is required");
  return Buffer.concat(chunks);
}

function interactionResponse(content, ephemeral = false) {
  return {
    type: 4,
    data: {
      content,
      ...(ephemeral ? { flags: 64 } : {}),
      allowed_mentions: { parse: [] },
    },
  };
}

async function updateDeferredResponse(interaction, apiUrl, fetchImpl, logger, profileOptions) {
  let content;
  try {
    const userId = interaction.member?.user?.id ?? interaction.user?.id;
    content = await buildCommandReply(interaction.data.name, apiUrl, fetchImpl, {
      ...profileOptions,
      userId,
      code: interaction.data.options?.find((o) => o.name === "code")?.value,
    });
  } catch (error) {
    logger.error("Discord command lookup failed:", error?.name ?? "Error");
    content = "This Huginn request is temporarily unavailable. Try again shortly.";
  }

  const endpoint = `https://discord.com/api/v10/webhooks/${encodeURIComponent(interaction.application_id)}/${encodeURIComponent(interaction.token)}/messages/@original`;
  const result = await fetchImpl(endpoint, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok) {
    throw new Error(`Discord rejected the deferred response (HTTP ${result.status})`);
  }
}

export function createDiscordServer({
  publicKey,
  apiUrl = process.env.HUGINN_API_URL,
  profileApiUrl = process.env.HUGINN_PROFILE_API_URL,
  internalToken = process.env.HUGINN_INTERNAL_API_TOKEN,
  fetchImpl = fetch,
  logger = console,
  now = Date.now,
}) {
  const parsedPublicKey = readPublicKey(publicKey);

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
    if (url.pathname !== INTERACTIONS_PATH) {
      return jsonResponse(response, 404, { error: "Not found" });
    }
    if (request.method !== "POST") {
      response.setHeader("allow", "POST");
      return jsonResponse(response, 405, { error: "Method not allowed" });
    }

    try {
      const body = await readBody(request);
      if (!hasValidSignature(request, body, parsedPublicKey, now())) {
        return jsonResponse(response, 401, { error: "Unauthorized" });
      }

      let interaction;
      try {
        interaction = JSON.parse(body.toString("utf8"));
      } catch {
        throw new RequestError(400, "Invalid JSON");
      }

      if (interaction?.type === 1) {
        return jsonResponse(response, 200, { type: 1 });
      }
      if (interaction?.type !== 2 || typeof interaction?.data?.name !== "string") {
        throw new RequestError(400, "Unsupported interaction");
      }

      const command = interaction.data.name;
      if (
        (isFixtureCommand(command) && apiUrl) ||
        (isProfileCommand(command) && profileApiUrl && internalToken)
      ) {
        if (
          typeof interaction.application_id !== "string" ||
          !/^\d+$/.test(interaction.application_id) ||
          typeof interaction.token !== "string" ||
          !/^[A-Za-z0-9._-]{1,256}$/.test(interaction.token)
        ) {
          throw new RequestError(400, "Invalid interaction response token");
        }

        jsonResponse(response, 200, {
          type: 5,
          ...(isProfileCommand(command) ? { data: { flags: 64 } } : {}),
        });
        void updateDeferredResponse(interaction, apiUrl, fetchImpl, logger, {
          profileApiUrl,
          internalToken,
        }).catch((error) => {
          logger.error("Discord deferred response failed:", error?.name ?? "Error");
        });
        return;
      }

      const content = await buildCommandReply(
        command,
        apiUrl,
        fetchImpl,
        {
          profileApiUrl,
          internalToken,
          userId: interaction.member?.user?.id ?? interaction.user?.id,
        },
      );
      return jsonResponse(
        response,
        200,
        interactionResponse(content, isProfileCommand(command)),
      );
    } catch (error) {
      if (error instanceof RequestError) {
        return jsonResponse(response, error.status, { error: error.message });
      }

      logger.error("Discord interaction failed:", error?.name ?? "Error");
      return jsonResponse(response, 500, { error: "Interaction processing failed" });
    }
  });
}
