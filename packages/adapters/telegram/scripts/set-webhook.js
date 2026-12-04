import "dotenv/config";

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL;

if (!token) throw new Error("TELEGRAM_BOT_TOKEN is required");
if (!/^[A-Za-z0-9_-]{1,256}$/.test(secret ?? "")) {
  throw new Error("TELEGRAM_WEBHOOK_SECRET must use 1-256 letters, numbers, underscores, or hyphens");
}

let parsedUrl;
try {
  parsedUrl = new URL(webhookUrl);
} catch {
  throw new Error("TELEGRAM_WEBHOOK_URL must be a valid HTTPS URL");
}

if (
  parsedUrl.protocol !== "https:" ||
  parsedUrl.pathname !== "/telegram/webhook" ||
  parsedUrl.search ||
  parsedUrl.hash ||
  parsedUrl.username ||
  parsedUrl.password
) {
  throw new Error("TELEGRAM_WEBHOOK_URL must be HTTPS and end with /telegram/webhook");
}

try {
  const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: parsedUrl.toString(),
      secret_token: secret,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: false,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const result = await response.json();

  if (!response.ok || result?.ok !== true) {
    throw new Error(`Telegram setWebhook failed (HTTP ${response.status})`);
  }

  console.log("Telegram webhook registered.");
} catch (error) {
  console.error("Could not register Telegram webhook:", error?.name ?? "Error");
  process.exitCode = 1;
}
