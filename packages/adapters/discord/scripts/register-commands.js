import { config } from "dotenv";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DISCORD_COMMANDS } from "../src/commands.js";

config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

export async function registerDiscordCommands({
  applicationId = process.env.DISCORD_APPLICATION_ID,
  botToken = process.env.DISCORD_BOT_TOKEN,
  fetchImpl = fetch,
} = {}) {
  if (!/^\d+$/.test(applicationId ?? "")) {
    throw new Error("DISCORD_APPLICATION_ID must be a Discord application ID");
  }
  if (typeof botToken !== "string" || botToken.length === 0) {
    throw new Error("DISCORD_BOT_TOKEN is required");
  }

  const response = await fetchImpl(
    `https://discord.com/api/v10/applications/${applicationId}/commands`,
    {
      method: "PUT",
      headers: {
        authorization: `Bot ${botToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(DISCORD_COMMANDS),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) {
    throw new Error(`Discord command registration failed (HTTP ${response.status})`);
  }
  return response.json();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await registerDiscordCommands();
    console.log("Huginn Discord commands registered.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
