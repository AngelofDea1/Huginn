import { createPublicKey, verify } from "node:crypto";
import { createServer } from "node:http";
import { fetchFixtureFeed } from "@huginn/core/fixtures";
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

async function resolveMatchInfo(apiUrl, fetchImpl, marketId) {
  let home = "Home";
  let away = "Away";
  if (apiUrl) {
    const feed = await fetchFixtureFeed(apiUrl, fetchImpl).catch(() => null);
    const match = feed?.upcoming?.find((f) => String(f.id) === String(marketId));
    if (match) {
      home = match.home ?? match.home_team?.name ?? "Home";
      away = match.away ?? match.away_team?.name ?? "Away";
    }
  }
  return { home, away, title: `${home} vs ${away}` };
}

function outcomeLabel(outcome, home, away) {
  if (outcome === "HOME") return `${home} to win`;
  if (outcome === "AWAY") return `${away} to win`;
  return "Draw";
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
  let components;
  try {
    const userId = interaction.member?.user?.id ?? interaction.user?.id;
    if (interaction.data.name === "markets" && apiUrl) {
      const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
      const upcoming = Array.isArray(feed?.upcoming) ? feed.upcoming.slice(0, 5) : [];
      if (upcoming.length === 0) {
        content = "No open Huginn markets right now. Check back shortly.";
      } else {
        content = "Open Huginn markets (Solana devnet) — tap a match below:";
        components = upcoming.map((f) => {
          const home = f.home ?? f.home_team?.name ?? "Home";
          const away = f.away ?? f.away_team?.name ?? "Away";
          const time = f.kickoff ? new Date(f.kickoff).toISOString().slice(11, 16) + " UTC" : "";
          const label = time ? `${home} vs ${away} · ${time}` : `${home} vs ${away}`;
          return {
            type: 1,
            components: [
              {
                type: 2,
                style: 1,
                label: label.slice(0, 80),
                custom_id: `pick:${f.id}`,
              },
            ],
          };
        });
      }
    } else {
      const reply = await buildCommandReply(interaction.data.name, apiUrl, fetchImpl, {
        ...profileOptions,
        userId,
        code: interaction.data.options?.find((o) => o.name === "code")?.value,
      });
      if (typeof reply === "string") {
        content = reply;
      } else {
        content = reply.content;
        components = reply.components;
      }
    }
  } catch (error) {
    logger.error("Discord command lookup failed:", error?.name ?? "Error");
    content = "This Huginn request is temporarily unavailable. Try again shortly.";
  }

  const endpoint = `https://discord.com/api/v10/webhooks/${encodeURIComponent(interaction.application_id)}/${encodeURIComponent(interaction.token)}/messages/@original`;
  const result = await fetchImpl(endpoint, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      content,
      allowed_mentions: { parse: [] },
      ...(components ? { components } : {}),
    }),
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
  // Keeps work alive after the deferred reply is sent. On a serverless host,
  // pass its waitUntil() so the follow-up message is not cut off.
  defer = (promise) => promise,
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
      if (interaction?.type === 3 && typeof interaction?.data?.custom_id === "string") {
        const customId = interaction.data.custom_id;
        if (customId.startsWith("cmd:")) {
          const cmd = customId.slice(4);
          const userId = interaction.member?.user?.id ?? interaction.user?.id ?? "";
          if ((cmd === "portfolio" || cmd === "claim") && process.env.RELAYER_URL && internalToken) {
            jsonResponse(response, 200, { type: 5, data: { flags: 64 } });
            void defer((async () => {
              let content = "This Huginn request is temporarily unavailable. Try again shortly.";
              let components;
              try {
                const reply = await buildCommandReply(cmd, apiUrl, fetchImpl, {
                  profileApiUrl,
                  internalToken,
                  userId,
                });
                if (typeof reply === "string") {
                  content = reply;
                } else {
                  content = reply.content;
                  components = reply.components;
                }
              } catch (err) {
                logger.error("Discord deferred cmd failed:", err?.name ?? "Error");
              }
              const endpoint = `https://discord.com/api/v10/webhooks/${encodeURIComponent(interaction.application_id)}/${encodeURIComponent(interaction.token)}/messages/@original`;
              await fetchImpl(endpoint, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  content,
                  allowed_mentions: { parse: [] },
                  ...(components ? { components } : {}),
                }),
              });
            })().catch((err) => logger.error("Discord deferred cmd webhook failed:", err?.name ?? "Error")));
            return;
          }
          const reply = await buildCommandReply(cmd, apiUrl, fetchImpl, {
            profileApiUrl,
            internalToken,
            userId,
          });
          return jsonResponse(response, 200, {
            type: 4,
            data: {
              flags: 64,
              ...(typeof reply === "string" ? { content: reply } : reply),
            },
          });
        }
        if (customId.startsWith("claim:")) {
          const marketId = customId.slice(6).split(":")[0];
          const userId = interaction.member?.user?.id ?? interaction.user?.id ?? "";
          jsonResponse(response, 200, { type: 5, data: { flags: 64 } });
          void defer((async () => {
            let content = "Could not process claim.";
            try {
              const reply = await buildCommandReply("claim", apiUrl, fetchImpl, {
                profileApiUrl,
                internalToken,
                userId,
                marketId,
              });
              content = typeof reply === "string" ? reply : reply.content;
            } catch {
              content = "Claim timed out. Please try again or claim on https://www.huginnhq.xyz/portfolio";
            }
            const endpoint = `https://discord.com/api/v10/webhooks/${encodeURIComponent(interaction.application_id)}/${encodeURIComponent(interaction.token)}/messages/@original`;
            await fetchImpl(endpoint, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
            });
          })().catch((err) => logger.error("Discord deferred claim failed:", err?.name ?? "Error")));
          return;
        }
        if (customId.startsWith("pick:")) {
          const marketId = customId.slice(5);
          const { home, away, title } = await resolveMatchInfo(apiUrl, fetchImpl, marketId);
          return jsonResponse(response, 200, {
            type: 4,
            data: {
              flags: 64,
              content: `${title}\nChoose your outcome:`,
              components: [
                { type: 1, components: [{ type: 2, style: 1, label: `${home} to win`.slice(0, 80), custom_id: `outcome:${marketId}:HOME` }] },
                { type: 1, components: [{ type: 2, style: 2, label: "Draw", custom_id: `outcome:${marketId}:DRAW` }] },
                { type: 1, components: [{ type: 2, style: 1, label: `${away} to win`.slice(0, 80), custom_id: `outcome:${marketId}:AWAY` }] },
                { type: 1, components: [{ type: 2, style: 3, label: "Follow Live Alerts", custom_id: `alert:${marketId}` }] },
              ],
            },
          });
        }
        if (customId.startsWith("outcome:")) {
          const [, marketId, outcome] = customId.split(":");
          const { home, away, title } = await resolveMatchInfo(apiUrl, fetchImpl, marketId);
          const label = outcomeLabel(outcome, home, away);
          return jsonResponse(response, 200, {
            type: 4,
            data: {
              flags: 64,
              content: `${title} — ${label}\nChoose your stake (USDC):`,
              components: [
                {
                  type: 1,
                  components: [
                    { type: 2, style: 1, label: "1 USDC", custom_id: `bet:${marketId}:${outcome}:1` },
                    { type: 2, style: 1, label: "5 USDC", custom_id: `bet:${marketId}:${outcome}:5` },
                    { type: 2, style: 1, label: "10 USDC", custom_id: `bet:${marketId}:${outcome}:10` },
                    { type: 2, style: 1, label: "25 USDC", custom_id: `bet:${marketId}:${outcome}:25` },
                  ],
                },
              ],
            },
          });
        }
        if (customId.startsWith("alert:")) {
          const fixtureId = customId.slice(6);
          const { title } = await resolveMatchInfo(apiUrl, fetchImpl, fixtureId);
          const channelId = interaction.channel_id ? String(interaction.channel_id) : "";
          if (profileApiUrl && channelId) {
            await fetchImpl(`${profileApiUrl.replace(/\/$/, "")}/api/huginn/alerts/subscribe`, {
              method: "POST",
              headers: {
                "content-type": "application/json",
                ...(internalToken ? { authorization: `Bearer ${internalToken}` } : {}),
              },
              body: JSON.stringify({
                platform: "discord",
                chatId: channelId,
                fixtureId,
              }),
              signal: AbortSignal.timeout(5_000),
            }).catch(() => {});
          }
          return jsonResponse(response, 200, interactionResponse(`You are now following **${title}** for live goals and full-time alerts in this channel.`, true));
        }
        if (customId.startsWith("bet:")) {
          const [, marketId, outcome, amountRaw] = customId.split(":");
          const relayerUrl = process.env.RELAYER_URL;
          const userId = interaction.member?.user?.id ?? interaction.user?.id;
          if (!relayerUrl || !internalToken || !userId) {
            return jsonResponse(response, 200, {
              type: 4,
              data: { flags: 64, content: "Betting from Discord is not configured on this service yet." },
            });
          }
          try {
            const res = await fetchImpl(new URL("/bets", relayerUrl).toString(), {
              method: "POST",
              headers: {
                "content-type": "application/json",
                authorization: `Bearer ${internalToken}`,
              },
              body: JSON.stringify({
                userId: String(userId),
                platform: "discord",
                marketId,
                outcome,
                amount: Number(amountRaw),
                idempotencyKey: `dc:${interaction.id}`,
              }),
              signal: AbortSignal.timeout(10_000),
            });
            const data = await res.json().catch(() => ({}));
            const { home, away, title } = res.ok ? await resolveMatchInfo(apiUrl, fetchImpl, marketId) : { home: "Home", away: "Away", title: "" };
            const label = outcomeLabel(outcome, home, away);
            const content = res.ok
              ? `Bet placed: **${amountRaw} USDC** on **${label}** for **${title}**.\nExplorer: https://explorer.solana.com/tx/${data.signature}?cluster=devnet`
              : data.error || "Bet could not be placed.";
            return jsonResponse(response, 200, { type: 4, data: { flags: 64, content } });
          } catch {
            return jsonResponse(response, 200, {
              type: 4,
              data: { flags: 64, content: "Relayer is temporarily unavailable. Try again shortly." },
            });
          }
        }
      }
      if (interaction?.type !== 2 || typeof interaction?.data?.name !== "string") {
        throw new RequestError(400, "Unsupported interaction");
      }

      const command = interaction.data.name;
      const isRelayerAction = (command === "portfolio" || command === "claim") && Boolean(process.env.RELAYER_URL && internalToken);
      if (
        (isFixtureCommand(command) && apiUrl) ||
        (isProfileCommand(command) && profileApiUrl && internalToken) ||
        isRelayerAction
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
          ...(isProfileCommand(command) || isRelayerAction ? { data: { flags: 64 } } : {}),
        });
        void defer(updateDeferredResponse(interaction, apiUrl, fetchImpl, logger, {
          profileApiUrl,
          internalToken,
        }).catch((error) => {
          logger.error("Discord deferred response failed:", error?.name ?? "Error");
        }));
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
