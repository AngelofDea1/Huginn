import "dotenv/config";
import { registerDiscordCommands } from "../scripts/register-commands.js";
import { createDiscordServer } from "./server.js";

const port = Number(process.env.PORT ?? 3002);
if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const server = createDiscordServer({
  publicKey: process.env.DISCORD_PUBLIC_KEY,
  apiUrl: process.env.HUGINN_API_URL,
});

await registerDiscordCommands();

server.listen(port, "0.0.0.0", () => {
  console.log(`Huginn Discord adapter listening on port ${port}`);
});
