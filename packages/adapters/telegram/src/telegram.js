const COMMAND_RE = /^\/([a-z0-9_]+)(?:@[a-z0-9_]+)?(?:\s|$)/i;

const REPLIES = {
  start: "Huginn's Telegram devnet pilot is being prepared. Wallets and betting are not enabled.",
  help: "Commands: /markets, /wallet, /bet, /status. Betting is not enabled in this pilot.",
  markets: "Market listings are not connected yet. No live markets are available in this bot.",
  wallet: "Wallet linking is not enabled yet. Never send a seed phrase or private key in chat.",
  bet: "Betting is disabled. Huginn will require a wallet-authorized limit before any chat bet.",
  status: "Telegram is in pilot mode. No wallet or on-chain actions are enabled.",
};

function isChatId(value) {
  return (
    (typeof value === "number" && Number.isSafeInteger(value)) ||
    (typeof value === "string" && /^-?\d+$/.test(value))
  );
}

export async function handleTelegramUpdate(update, sendMessage) {
  const message = update?.message;
  if (typeof message?.text !== "string" || !isChatId(message.chat?.id)) {
    return false;
  }

  const match = COMMAND_RE.exec(message.text.trim());
  if (!match) return false;

  const reply = REPLIES[match[1].toLowerCase()] ?? REPLIES.help;
  await sendMessage(message.chat.id, reply);
  return true;
}

export async function sendTelegramMessage(token, chatId, text, fetchImpl = fetch) {
  const response = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Telegram returned an invalid response");
  }

  if (!response.ok || result?.ok !== true) {
    throw new Error(`Telegram rejected sendMessage (HTTP ${response.status})`);
  }
}
