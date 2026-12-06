import { fetchFixtureFeed, formatFixtureReply } from "@huginn/core/fixtures";
import { createWalletLink, fetchChatProfile, redeemChatLinkCode } from "@huginn/core/profile";

const COMMAND_RE = /^\/([a-z0-9_]+)(?:@[a-z0-9_]+)?(?:\s|$)/i;

const REPLIES = {
  start: "Huginn brings Solana prediction markets and live match alerts into your chat. Use /help for commands.",
  help: "Choose an option below or type /markets to place a prediction.",
  status: "Huginn is live on Solana Devnet (test USDC). Use /markets to browse open markets.",
};

const FIXTURE_COMMANDS = new Set(["live", "schedule", "markets"]);
const PRIVATE_COMMANDS = new Set(["link", "wallet", "profile", "portfolio", "claim", "alerts"]);

function isChatId(value) {
  return (
    (typeof value === "number" && Number.isSafeInteger(value)) ||
    (typeof value === "string" && /^-?\d+$/.test(value))
  );
}

const MAIN_MENU_KEYBOARD = {
  inline_keyboard: [
    [
      { text: "Markets", callback_data: "cmd:markets" },
      { text: "Bet", callback_data: "cmd:bet" },
    ],
    [
      { text: "Portfolio", callback_data: "cmd:portfolio" },
      { text: "Claim", callback_data: "cmd:claim" },
    ],
    [
      { text: "Live", callback_data: "cmd:live" },
      { text: "Schedule", callback_data: "cmd:schedule" },
    ],
    [
      { text: "Alerts", callback_data: "cmd:alerts" },
      { text: "Link", callback_data: "cmd:link" },
    ],
    [
      { text: "Profile", callback_data: "cmd:profile" },
      { text: "Status", callback_data: "cmd:status" },
    ],
    [{ text: "Open Huginn", url: "https://www.huginnhq.xyz/markets" }],
  ],
};

export async function handleTelegramUpdate(
  update,
  sendMessage,
  options = {},
) {
  const {
    apiUrl,
    profileApiUrl = process.env.HUGINN_PROFILE_API_URL,
    internalToken = process.env.HUGINN_INTERNAL_API_TOKEN,
    fetchImpl = fetch,
    onError = (error) => console.error("Telegram command failed:", error?.name ?? "Error"),
  } = options;
  const callbackQuery = update?.callback_query;
  let callbackText = "";
  if (callbackQuery?.data) {
    const data = String(callbackQuery.data);
    if (data.startsWith("cmd:")) {
      callbackText = `/${data.slice(4)}`;
    } else if (data.startsWith("pick:")) {
      callbackText = `/pick ${data.slice(5)}`;
    } else if (data.startsWith("picko:")) {
      const [, mId, out] = data.split(":");
      callbackText = `/picko ${mId} ${out}`;
    } else if (data.startsWith("follow:")) {
      callbackText = `/follow ${data.slice(7)}`;
    } else if (data.startsWith("claim:")) {
      callbackText = `/claim ${data.slice(6)}`;
    } else if (data.startsWith("bet:")) {
      const [, mId, out, amt] = data.split(":");
      callbackText = `/bet ${mId} ${out} ${amt}`;
    }
  }
  const message = callbackQuery?.message
    ? {
        ...callbackQuery.message,
        from: callbackQuery.from,
        text: callbackText,
      }
    : update?.message;
  if (typeof message?.text !== "string" || !isChatId(message.chat?.id)) {
    return false;
  }

  const match = COMMAND_RE.exec(message.text.trim());
  if (!match) return false;

  const command = match[1].toLowerCase();
  let reply;
  let replyMarkup =
    command === "help" || (command === "start" && message.text.trim() === "/start")
      ? MAIN_MENU_KEYBOARD
      : undefined;

  if (PRIVATE_COMMANDS.has(command) && message.chat?.type !== "private") {
    reply = "Open a direct chat with Huginn to link a wallet or view your profile.";
  } else if (command === "group") {
    const bot = (process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "").replace(/^@/, "");
    reply = bot
      ? `Add Huginn to your Telegram group:\nhttps://t.me/${bot}?startgroup=true\n\nOnce added, anyone in the group can run /markets, /live, and /bet.`
      : "Open Huginn's bot profile in Telegram and tap 'Add to Group or Channel' to use /markets, /live, and /bet in your group.";
  } else if (
    (command === "start" || command === "link") &&
    /^(?:link_)?[A-HJKMNP-Z2-9]{8}$/i.test(message.text.trim().split(/\s+/)[1] ?? "")
  ) {
    const code = message.text.trim().split(/\s+/)[1].replace(/^link_/i, "").toUpperCase();
    if (!profileApiUrl || !internalToken || !isChatId(message.from?.id)) {
      reply = "Linking is not configured on this service yet.";
    } else {
      try {
        const result = await redeemChatLinkCode(profileApiUrl, internalToken, "telegram", String(message.from.id), code, fetchImpl);
        reply = result.ok
          ? "Telegram is linked to your wallet. Set your betting limits on the Portfolio page, then use /markets."
          : `${result.error} Create a new code on the Portfolio page.`;
      } catch (error) {
        onError(error);
        reply = "Linking is temporarily unavailable. Try again shortly.";
      }
    }
  } else if (command === "link" || command === "wallet") {
    if (!profileApiUrl || !internalToken || !isChatId(message.from?.id)) {
      reply = "Wallet linking is not configured on this service yet.";
    } else {
      try {
        const url = await createWalletLink(
          profileApiUrl,
          internalToken,
          "telegram",
          String(message.from.id),
          fetchImpl,
        );
        reply = `Link your wallet with this one-time link:\n${url}\n\nIt expires in 10 minutes. Huginn will never ask for your seed phrase or private key.`;
      } catch (error) {
        onError(error);
        reply = "Wallet linking is temporarily unavailable. Try again shortly.";
      }
    }
  } else if (command === "portfolio") {
    const relayerUrl = process.env.RELAYER_URL;
    const fetchPositions = options.fetchPositions ?? (relayerUrl && internalToken
      ? async ({ platform, platformUserId }) => {
          try {
            const res = await fetchImpl(
              new URL(`/positions?platform=${encodeURIComponent(platform)}&platformUserId=${encodeURIComponent(platformUserId)}`, relayerUrl),
              { headers: { authorization: `Bearer ${internalToken}` }, signal: AbortSignal.timeout(12000) },
            );
            if (!res.ok) return [];
            const data = await res.json();
            return Array.isArray(data?.positions) ? data.positions : [];
          } catch {
            return [];
          }
        }
      : null);
    if (fetchPositions) {
      const positions = await fetchPositions({ platform: "telegram", platformUserId: String(message.from?.id ?? "") });
      const active = positions.filter((p) => p.status !== "Lost");
      if (active.length) {
        const openCount = active.filter((p) => p.status === "Open" || p.status === "Locked").length;
        const claimableCount = active.filter((p) => p.status === "Won" || p.status === "Refundable").length;
        const lines = active.map((p) => `• ${p.title || p.marketId} · ${p.outcome} · ${p.amountUsdc} USDC (${p.status})`);
        reply = `Portfolio · Open: ${openCount} · Claimable: ${claimableCount}\n\n${lines.join("\n")}`;
      } else {
        reply = "You have no open or claimable positions.";
      }
    } else {
      reply = profileApiUrl
        ? `View your open bets, vault balance, and claimable winnings:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
        : "Open /portfolio on the Huginn website to view your portfolio.";
    }
  } else if (command === "claim") {
    const relayerUrl = process.env.RELAYER_URL;
    const claimWinnings = options.claimWinnings ?? (relayerUrl && internalToken
      ? async ({ platform, platformUserId, marketId }) => {
          try {
            const res = await fetchImpl(new URL("/claim", relayerUrl), {
              method: "POST",
              headers: { "content-type": "application/json", authorization: `Bearer ${internalToken}` },
              body: JSON.stringify({ platform, platformUserId, marketId }),
              signal: AbortSignal.timeout(14000),
            });
            if (!res.ok) return { claimedUsdc: 0, message: "No finalized claimable winnings found." };
            return await res.json();
          } catch {
            return { claimedUsdc: 0, message: "Claim timed out. Please try again or claim on https://www.huginnhq.xyz/portfolio" };
          }
        }
      : null);
    const explicitMarketId = message.text.trim().split(/\s+/)[1];
    if (!explicitMarketId) {
      const fetchPositions = options.fetchPositions ?? (relayerUrl && internalToken
        ? async ({ platform, platformUserId }) => {
            try {
              const res = await fetchImpl(new URL("/positions", relayerUrl), {
                method: "POST",
                headers: { "content-type": "application/json", authorization: `Bearer ${internalToken}` },
                body: JSON.stringify({ platform, platformUserId }),
                signal: AbortSignal.timeout(8000),
              });
              if (!res.ok) return [];
              const data = await res.json();
              return Array.isArray(data.positions) ? data.positions : [];
            } catch {
              return [];
            }
          }
        : null);
      if (fetchPositions) {
        const positions = await fetchPositions({ platform: "telegram", platformUserId: String(message.from?.id ?? "") });
        const claimable = positions.filter((p) => p.status === "Won" || p.status === "Refundable");
        if (claimable.length === 0) {
          reply = "No finalized claimable winnings found.";
        } else {
          reply = "Select a match to claim:";
          replyMarkup = {
            inline_keyboard: claimable.slice(0, 10).map((p) => [
              {
                text: `${p.title || p.marketId} (${p.outcome} · ${p.amountUsdc} USDC)`,
                callback_data: `claim:${p.marketId}`,
              },
            ]),
          };
        }
      } else {
        reply = profileApiUrl
          ? `Claim finalized winnings to your vault on:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
          : "Open /portfolio on the Huginn website to claim winnings.";
      }
    } else if (claimWinnings) {
      const result = await claimWinnings({ platform: "telegram", platformUserId: String(message.from?.id ?? ""), marketId: explicitMarketId });
      reply = result.signature
        ? `${result.message || "Claimed winnings to your vault."}\nTx: https://explorer.solana.com/tx/${result.signature}?cluster=devnet`
        : result.message || "No finalized claimable winnings found.";
    } else {
      reply = profileApiUrl
        ? `Claim finalized winnings to your vault on:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
        : "Open /portfolio on the Huginn website to claim winnings.";
    }
  } else if (command === "alerts") {
    reply = profileApiUrl
      ? `Manage your match status, full-time settlement, and quiet-hours preferences:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
      : "Open /account on the Huginn website to manage alert preferences.";
  } else if (command === "profile") {
    if (!profileApiUrl || !internalToken || !isChatId(message.from?.id)) {
      reply = "Your profile service is not configured yet.";
    } else {
      try {
        const profile = await fetchChatProfile(
          profileApiUrl,
          internalToken,
          "telegram",
          String(message.from.id),
          fetchImpl,
        );
        if (!profile?.linked) {
          reply = "No wallet is linked. Use /link in this direct chat to connect one.";
        } else {
          const wallet = profile.wallet;
          const walletSummary =
            typeof wallet === "string" ? `${wallet.slice(0, 5)}…${wallet.slice(-5)}` : "linked";
          const style = profile.preferences?.responseStyle;
          const accountUrl = new URL("/portfolio?tab=chats", profileApiUrl).toString();
          reply = `Wallet: ${walletSummary}\nReply style: ${typeof style === "string" ? style : "Balanced"}\n\nPreferences: ${accountUrl}`;
        }
      } catch (error) {
        onError(error);
        reply = "Your profile is temporarily unavailable. Try again shortly.";
      }
    }
  } else if (command === "pick") {
    const marketId = message.text.trim().split(/\s+/)[1];
    if (!marketId) {
      reply = "Select a match from /markets first.";
      replyMarkup = MAIN_MENU_KEYBOARD;
    } else {
      let homeName = "Home";
      let awayName = "Away";
      let kickoffLabel = "";
      if (apiUrl) {
        try {
          const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
          const matchItem = [...(feed?.upcoming ?? []), ...(feed?.live ?? [])].find(
            (f) => String(f.id) === String(marketId),
          );
          if (matchItem) {
            homeName = matchItem.home ?? matchItem.home_team?.name ?? "Home";
            awayName = matchItem.away ?? matchItem.away_team?.name ?? "Away";
            const ko = matchItem.kickoff ?? matchItem.kickoff_time;
            if (ko) {
              kickoffLabel = `\nKickoff: ${new Date(ko).toUTCString().replace(":00 GMT", " UTC")}`;
            }
          }
        } catch {
          // fallback to generic labels if feed unavailable
        }
      }
      reply = `${homeName} vs ${awayName}${kickoffLabel}\n\nWho will win?`;
      replyMarkup = {
        inline_keyboard: [
          [{ text: `${homeName} to win`, callback_data: `picko:${marketId}:HOME` }],
          [{ text: "Draw", callback_data: `picko:${marketId}:DRAW` }],
          [{ text: `${awayName} to win`, callback_data: `picko:${marketId}:AWAY` }],
          [{ text: "Follow Live Alerts", callback_data: `follow:${marketId}` }],
          [{ text: "Back to Markets", callback_data: "cmd:markets" }],
        ],
      };
    }
  } else if (command === "picko") {
    const [, marketId, outcome] = message.text.trim().split(/\s+/);
    if (!marketId || !outcome) {
      reply = "Select a match from /markets first.";
      replyMarkup = MAIN_MENU_KEYBOARD;
    } else {
      let label = outcome === "DRAW" ? "Draw" : `${outcome} to win`;
      let matchTitle = `Market ${marketId}`;
      if (apiUrl) {
        try {
          const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
          const matchItem = [...(feed?.upcoming ?? []), ...(feed?.live ?? [])].find(
            (f) => String(f.id) === String(marketId),
          );
          if (matchItem) {
            const h = matchItem.home ?? matchItem.home_team?.name ?? "Home";
            const a = matchItem.away ?? matchItem.away_team?.name ?? "Away";
            matchTitle = `${h} vs ${a}`;
            label = outcome === "HOME" ? `${h} to win` : outcome === "AWAY" ? `${a} to win` : "Draw";
          }
        } catch {
          // fallback
        }
      }
      reply = `${matchTitle}\nPrediction: ${label}\n\nChoose stake (USDC):`;
      replyMarkup = {
        inline_keyboard: [
          [
            { text: "1 USDC", callback_data: `bet:${marketId}:${outcome}:1` },
            { text: "5 USDC", callback_data: `bet:${marketId}:${outcome}:5` },
            { text: "10 USDC", callback_data: `bet:${marketId}:${outcome}:10` },
            { text: "25 USDC", callback_data: `bet:${marketId}:${outcome}:25` },
          ],
          [{ text: "Change Outcome", callback_data: `pick:${marketId}` }],
          [{ text: "Back to Markets", callback_data: "cmd:markets" }],
        ],
      };
    }
  } else if (command === "follow") {
    const marketId = message.text.trim().split(/\s+/)[1];
    let matchLabel = marketId ? `match ${marketId}` : "this match";
    if (apiUrl && marketId) {
      try {
        const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
        const matchItem = [...(feed?.upcoming ?? []), ...(feed?.live ?? [])].find(
          (f) => String(f.id) === String(marketId),
        );
        if (matchItem) {
          matchLabel = `${matchItem.home ?? matchItem.home_team?.name ?? "Home"} vs ${matchItem.away ?? matchItem.away_team?.name ?? "Away"}`;
        }
      } catch {
        // fallback
      }
    }
    if (profileApiUrl && message.chat?.id && marketId) {
      await fetchImpl(`${profileApiUrl.replace(/\/$/, "")}/api/huginn/alerts/subscribe`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(internalToken ? { authorization: `Bearer ${internalToken}` } : {}),
        },
        body: JSON.stringify({
          platform: "telegram",
          chatId: String(message.chat.id),
          fixtureId: marketId,
        }),
        signal: AbortSignal.timeout(5_000),
      }).catch(() => {});
    }
    reply = `You are now following ${matchLabel} for match status and full-time settlement alerts in this chat. Manage alert settings on https://www.huginnhq.xyz/portfolio`;
    replyMarkup = {
      inline_keyboard: [[{ text: "Back to Markets", callback_data: "cmd:markets" }]],
    };
  } else if (command === "bet") {
    const parts = message.text.trim().split(/\s+/);
    const relayerUrl = process.env.RELAYER_URL;
    if (parts.length === 4 && relayerUrl && internalToken && isChatId(message.from?.id)) {
      const [, marketId, pickRaw, amountRaw] = parts;
      const outcome = pickRaw.toUpperCase();
      const amount = Number(amountRaw);
      if (!["HOME", "DRAW", "AWAY"].includes(outcome) || !Number.isFinite(amount) || amount < 1) {
        reply = "Usage: /bet <marketId> <home|draw|away> <amount> (minimum 1 USDC).";
      } else {
        try {
          const res = await fetchImpl(new URL("/bets", relayerUrl).toString(), {
            method: "POST",
            headers: {
              "content-type": "application/json",
              authorization: `Bearer ${internalToken}`,
            },
            body: JSON.stringify({
              userId: String(message.from.id),
              platform: "telegram",
              marketId,
              outcome,
              amount,
              idempotencyKey: `tg:${message.chat.id}:${update.callback_query?.id ?? message.message_id ?? Date.now()}`,
            }),
            signal: AbortSignal.timeout(10_000),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            reply = data.error || "Bet could not be placed.";
          } else {
            reply = `Bet placed: ${amount} USDC on ${outcome} (Market ${marketId}).\nExplorer: https://explorer.solana.com/tx/${data.signature}?cluster=devnet`;
          }
        } catch (error) {
          onError(error);
          reply = "Relayer is temporarily unavailable. Try again shortly.";
        }
      }
    } else if (!profileApiUrl || !internalToken || !isChatId(message.from?.id)) {
      reply = "Open the Huginn website to view markets and connect your wallet.";
    } else {
      try {
        const profile = await fetchChatProfile(
          profileApiUrl,
          internalToken,
          "telegram",
          String(message.from.id),
          fetchImpl,
        );
        if (!profile?.linked) {
          reply = "Link your wallet first with /link, then return to /bet.";
        } else {
          const marketsUrl = new URL("/markets", profileApiUrl).toString();
          reply = `Choose an open match and confirm the bet in your wallet:\n${marketsUrl}`;
        }
      } catch (error) {
        onError(error);
        reply = "Markets are temporarily unavailable. Try again shortly.";
      }
    }
  } else if (FIXTURE_COMMANDS.has(command)) {
    if (!apiUrl) {
      reply = "Live fixtures are not configured on this service yet.";
    } else {
      try {
        const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
        reply =
          command === "markets" && Array.isArray(feed?.upcoming) && feed.upcoming.length > 0
            ? "Open Huginn markets (Solana devnet). Tap a match to predict:"
            : formatFixtureReply(command, feed);
        if (command === "markets" && Array.isArray(feed?.upcoming) && feed.upcoming.length > 0) {
          replyMarkup = {
            inline_keyboard: [
              ...feed.upcoming.slice(0, 10).map((f) => {
                const ko = f.kickoff ?? f.kickoff_time;
                const time = ko ? new Date(ko).toISOString().slice(11, 16) + " UTC" : "";
                const h = f.home ?? f.home_team?.name ?? "Home";
                const a = f.away ?? f.away_team?.name ?? "Away";
                return [
                  {
                    text: `${h} vs ${a}${time ? ` · ${time}` : ""}`,
                    callback_data: `pick:${f.id}`,
                  },
                ];
              }),
              [{ text: "Main Menu", callback_data: "cmd:help" }],
            ],
          };
        }
      } catch (error) {
        onError(error);
        reply = "Live fixtures are temporarily unavailable. Try again shortly.";
      }
    }
  } else {
    reply = Object.hasOwn(REPLIES, command) ? REPLIES[command] : REPLIES.help;
  }

  await sendMessage(message.chat.id, reply, replyMarkup);
  return true;
}

export async function sendTelegramMessage(token, chatId, text, fetchImpl = fetch, replyMarkup = undefined) {
  const response = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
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
