import { fetchFixtureFeed, formatFixtureReply } from "@huginn/core/fixtures";
import { createWalletLink, fetchChatProfile, redeemChatLinkCode } from "@huginn/core/profile";

export const DISCORD_COMMANDS = [
  { name: "start", description: "Open the Huginn main menu" },
  { name: "help", description: "See Huginn commands" },
  { name: "live", description: "Show live scores and upcoming fixtures" },
  { name: "schedule", description: "Show upcoming football fixtures" },
  { name: "markets", description: "List open Huginn markets" },
  {
    name: "link",
    description: "Link this Discord account to your Huginn wallet",
    options: [{ type: 3, name: "code", description: "Code from the Huginn Portfolio page", required: false }],
  },
  { name: "profile", description: "View your linked wallet and preferences" },
  { name: "wallet", description: "Link a wallet to your Huginn chat profile" },
  { name: "bet", description: "Place a pre-match bet from chat" },
  { name: "portfolio", description: "View your open bets and vault balance" },
  { name: "claim", description: "Claim finalized winnings to your vault" },
  { name: "alerts", description: "Manage live match alert preferences" },
  { name: "status", description: "Check Huginn service status" },
].map((command) => ({
  ...command,
  type: 1,
  integration_types: [0, 1],
  contexts: [0, 1, 2],
}));

const FIXTURE_COMMANDS = new Set(["live", "schedule", "markets"]);

export function isFixtureCommand(command) {
  return FIXTURE_COMMANDS.has(command);
}

export function isProfileCommand(command) {
  return command === "link" || command === "wallet" || command === "profile" || command === "bet";
}

export async function buildCommandReply(
  command,
  apiUrl,
  fetchImpl = fetch,
  { profileApiUrl = process.env.HUGINN_PROFILE_API_URL, internalToken = process.env.HUGINN_INTERNAL_API_TOKEN, userId, code } = {},
) {
  if (isFixtureCommand(command)) {
    if (!apiUrl) return "Live fixtures are not configured on this service yet.";
    const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
    return formatFixtureReply(command, feed);
  }

  if (command === "link" && typeof code === "string" && code.trim()) {
    if (!profileApiUrl || !internalToken || typeof userId !== "string") {
      return "Linking is not configured on this service yet.";
    }
    const result = await redeemChatLinkCode(profileApiUrl, internalToken, "discord", userId, code.trim().toUpperCase(), fetchImpl);
    return result.ok
      ? "Discord is linked to your wallet. Set your betting limits on the Portfolio page, then use /markets."
      : `${result.error} Create a new code on the Portfolio page.`;
  }
  if (command === "link" || command === "wallet") {
    if (!profileApiUrl || !internalToken || typeof userId !== "string") {
      return "Wallet linking is not configured on this service yet.";
    }
    try {
      const url = await createWalletLink(profileApiUrl, internalToken, "discord", userId, fetchImpl);
      return `Link your wallet with this one-time link:\n${url}\n\nIt expires in 10 minutes. Huginn never needs your seed phrase or private key.`;
    } catch (error) {
      throw new Error("Huginn wallet linking is temporarily unavailable", { cause: error });
    }
  }
  if (command === "profile") {
    if (!profileApiUrl || !internalToken || typeof userId !== "string") {
      return "Your profile service is not configured yet.";
    }
    try {
      const profile = await fetchChatProfile(profileApiUrl, internalToken, "discord", userId, fetchImpl);
      if (!profile?.linked) return "No wallet is linked. Use /link in a direct message to connect one.";
      const wallet =
        typeof profile.wallet === "string"
          ? `${profile.wallet.slice(0, 5)}…${profile.wallet.slice(-5)}`
          : "linked";
      const style = profile.preferences?.responseStyle;
      const accountUrl = new URL("/portfolio?tab=chats", profileApiUrl).toString();
      return `Wallet: ${wallet}\nReply style: ${typeof style === "string" ? style : "Balanced"}\n\nPreferences: ${accountUrl}`;
    } catch (error) {
      throw new Error("Huginn profile lookup is temporarily unavailable", { cause: error });
    }
  }
  if (command === "start") {
    return "Huginn · Prediction markets in chat.\n\nUse:\n/markets - Browse open markets\n/live - Live scores\n/bet - Place a capped bet\n/portfolio - View your positions\n/claim - Claim finalized winnings\n/alerts - Manage match alerts\n/link - Connect your Solana wallet";
  }
  if (command === "portfolio") {
    const relayerUrl = process.env.RELAYER_URL;
    const fetchPositions = relayerUrl && internalToken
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
      : null;
    if (fetchPositions) {
      const positions = await fetchPositions({ platform: "discord", platformUserId: String(userId ?? "") });
      const active = positions.filter((p) => p.status !== "Lost");
      if (active.length) {
        const openCount = active.filter((p) => p.status === "Open" || p.status === "Locked").length;
        const claimableCount = active.filter((p) => p.status === "Won" || p.status === "Refundable").length;
        const lines = active.map((p) => `• ${p.title || p.marketId} · ${p.outcome} · ${p.amountUsdc} USDC (${p.status})`);
        return `Portfolio · Open: ${openCount} · Claimable: ${claimableCount}\n\n${lines.join("\n")}`;
      }
      return "You have no open or claimable positions.";
    }
    return profileApiUrl
      ? `View your open bets, vault balance, and claimable winnings on:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
      : "Open /portfolio on the Huginn website.";
  }
  if (command === "claim") {
    const relayerUrl = process.env.RELAYER_URL;
    const explicitMarketId = options.marketId ? String(options.marketId) : undefined;
    if (!explicitMarketId && relayerUrl && internalToken) {
      try {
        const res = await fetchImpl(new URL("/positions", relayerUrl), {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${internalToken}` },
          body: JSON.stringify({ platform: "discord", platformUserId: String(userId ?? "") }),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = await res.json();
          const positions = Array.isArray(data.positions) ? data.positions : [];
          const claimable = positions.filter((p) => p.status === "Won" || p.status === "Refundable");
          if (claimable.length === 0) {
            return "No finalized claimable winnings found.";
          }
          const rows = [];
          for (let i = 0; i < Math.min(claimable.length, 25); i += 5) {
            rows.push({
              type: 1,
              components: claimable.slice(i, i + 5).map((p) => ({
                type: 2,
                style: 1,
                label: `${p.title || p.marketId} (${p.outcome} · ${p.amountUsdc} USDC)`.slice(0, 80),
                custom_id: `claim:${p.marketId}`,
              })),
            });
          }
          return { content: "Select a match to claim:", components: rows };
        }
      } catch {
        // fall through to direct claim
      }
    }
    const claimWinnings = relayerUrl && internalToken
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
      : null;
    if (claimWinnings) {
      const result = await claimWinnings({ platform: "discord", platformUserId: String(userId ?? ""), marketId: explicitMarketId });
      return result.signature
        ? `${result.message || "Claimed winnings to your vault."}\nTx: https://explorer.solana.com/tx/${result.signature}?cluster=devnet`
        : result.message || "No finalized claimable winnings found.";
    }
    return profileApiUrl
      ? `Claim finalized winnings to your vault on:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
      : "Open /portfolio on the Huginn website.";
  }
  if (command === "alerts") {
    return profileApiUrl
      ? `Manage your positions, claims, and alerts on:\n${new URL("/portfolio?tab=chats", profileApiUrl)}`
      : "Open /account on the Huginn website.";
  }
  if (command === "bet") {
    if (!profileApiUrl || !internalToken || typeof userId !== "string") {
      return "Open the Huginn website to view markets and connect your wallet.";
    }
    try {
      const profile = await fetchChatProfile(profileApiUrl, internalToken, "discord", userId, fetchImpl);
      if (!profile?.linked) return "Link your wallet first with /link, then return to /bet.";
      return `Choose an open match and confirm the bet in your wallet:\n${new URL("/markets", profileApiUrl)}`;
    } catch (error) {
      throw new Error("Huginn market lookup is temporarily unavailable", { cause: error });
    }
  }
  if (command === "status") {
    return "Huginn is live on Solana devnet with test USDC. Use /markets to see open matches.";
  }
  if (command === "help") {
    return {
      content: "Huginn · Choose a command:",
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 1, label: "Markets", custom_id: "cmd:markets" },
            { type: 2, style: 1, label: "Bet", custom_id: "cmd:bet" },
            { type: 2, style: 2, label: "Portfolio", custom_id: "cmd:portfolio" },
            { type: 2, style: 3, label: "Claim", custom_id: "cmd:claim" },
            { type: 2, style: 2, label: "Live", custom_id: "cmd:live" },
          ],
        },
        {
          type: 1,
          components: [
            { type: 2, style: 2, label: "Schedule", custom_id: "cmd:schedule" },
            { type: 2, style: 2, label: "Alerts", custom_id: "cmd:alerts" },
            { type: 2, style: 2, label: "Link", custom_id: "cmd:link" },
            { type: 2, style: 2, label: "Profile", custom_id: "cmd:profile" },
            { type: 2, style: 2, label: "Status", custom_id: "cmd:status" },
          ],
        },
      ],
    };
  }

  return "That Huginn command is not available. Try /help.";
}
