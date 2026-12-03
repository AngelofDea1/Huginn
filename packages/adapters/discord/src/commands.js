import { fetchFixtureFeed, formatFixtureReply } from "@huginn/core/fixtures";
import { createWalletLink, fetchChatProfile } from "@huginn/core/profile";

export const DISCORD_COMMANDS = [
  { name: "help", description: "See Huginn commands" },
  { name: "live", description: "Show live scores and upcoming fixtures" },
  { name: "schedule", description: "Show upcoming football fixtures" },
  { name: "markets", description: "List open Huginn markets" },
  { name: "link", description: "Link a wallet to your Huginn chat profile" },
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
  { profileApiUrl = process.env.HUGINN_PROFILE_API_URL, internalToken = process.env.HUGINN_INTERNAL_API_TOKEN, userId } = {},
) {
  if (isFixtureCommand(command)) {
    if (!apiUrl) return "Live fixtures are not configured on this service yet.";
    const feed = await fetchFixtureFeed(apiUrl, fetchImpl);
    return formatFixtureReply(command, feed);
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
      const accountUrl = new URL("/account", profileApiUrl).toString();
      return `Wallet: ${wallet}\nReply style: ${typeof style === "string" ? style : "Balanced"}\n\nPreferences: ${accountUrl}`;
    } catch (error) {
      throw new Error("Huginn profile lookup is temporarily unavailable", { cause: error });
    }
  }
  if (command === "portfolio" || command === "claim" || command === "alerts") {
    return profileApiUrl
      ? `Manage your positions, claims, and alerts on:\n${new URL("/account", profileApiUrl)}`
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
    return "Discord is in read-only pilot mode. Wallets and on-chain actions are not enabled.";
  }
  if (command === "help") {
    return "Commands: /live, /schedule, /markets, /wallet, /bet, /status. Fixture previews are read-only; betting is not enabled.";
  }

  return "That Huginn command is not available. Try /help.";
}
