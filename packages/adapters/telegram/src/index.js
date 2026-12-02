import "dotenv/config";
import { createTelegramServer } from "./server.js";

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const server = createTelegramServer({
  botToken: process.env.TELEGRAM_BOT_TOKEN,
  webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Huginn Telegram webhook listening on port ${port}`);
});
