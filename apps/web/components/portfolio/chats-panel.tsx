"use client";

import { useEffect, useState } from "react";
import { useSendTransaction } from "@solana/react";
import { address } from "@solana/kit";
import { getRevokeChatKeyInstructionAsync, getSetChatKeyInstructionAsync } from "@huginn/chain-client";
import { Check, Copy } from "lucide-react";
import { formatUsdcAmount, parseUsdcAmount } from "@/lib/huginn-chain";
import { notifyVaultChanged, useVault } from "@/components/solana/use-vault";
import type { Preferences, useSession } from "@/components/portfolio/use-session";
import { Switch } from "@/components/ui/switch";

type SessionApi = ReturnType<typeof useSession>;
type Platform = "telegram" | "discord";
type Pending = { platform: Platform; code: string; telegramUrl: string | null; telegramGroupUrl: string | null; expiresAt: number };

const SEVEN_DAYS = 7 * 24 * 60 * 60;
const DISCORD_INVITE = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

export function ChatsPanel({ auth }: { auth: SessionApi }) {
  const { session, refresh } = auth;
  const { client, connected, vault } = useVault();
  const sendTransaction = useSendTransaction(client);
  const [pending, setPending] = useState<Pending | null>(null);
  const [copied, setCopied] = useState(false);
  const [perBet, setPerBet] = useState("10");
  const [daily, setDaily] = useState("50");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [now] = useState(() => Date.now());

  // While a link code is waiting, check every 3 seconds whether the bot redeemed it.
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(async () => {
      if (Date.now() > pending.expiresAt) {
        setPending(null);
        return;
      }
      try {
        const response = await fetch("/api/huginn/chat-link", { cache: "no-store" });
        if (!response.ok) return;
        const linked = (await response.json()) as Record<Platform, boolean>;
        if (linked[pending.platform]) {
          setPending(null);
          setNotice(`${pending.platform === "telegram" ? "Telegram" : "Discord"} connected.`);
          refresh();
        }
      } catch {
        // keep polling
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [pending, refresh]);

  if (!session) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 text-center">
        <h2 className="m-0 font-heading text-2xl font-normal">Sign in to connect chats</h2>
        <p className="m-0 max-w-sm text-sm text-muted-foreground">
          Sign one message with your wallet. It does not move funds or cost anything.
        </p>
        <button
          type="button"
          disabled={auth.signingIn}
          onClick={() => void auth.signIn()}
          className="mt-2 h-11 cursor-pointer rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {auth.signingIn ? "Check your wallet" : "Sign in"}
        </button>
        {auth.error && <p role="alert" className="m-0 text-sm text-destructive-foreground">{auth.error}</p>}
      </div>
    );
  }

  const linked = session.linked;
  const anyLinked = linked.telegram || linked.discord;

  async function startLink(platform: Platform) {
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/huginn/chat-link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ platform }),
      });
      const payload = (await response.json()) as {
        error?: string;
        code?: string;
        telegramUrl?: string | null;
        telegramGroupUrl?: string | null;
        expiresAt?: number;
      };
      if (!response.ok || !payload.code || !payload.expiresAt) throw new Error(payload.error ?? "Could not create a link code.");
      setPending({
        platform,
        code: payload.code,
        telegramUrl: payload.telegramUrl ?? null,
        telegramGroupUrl: payload.telegramGroupUrl ?? null,
        expiresAt: payload.expiresAt,
      });
      if (platform === "telegram" && payload.telegramUrl) window.open(payload.telegramUrl, "_blank", "noopener");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create a link code.");
    }
  }

  async function unlink(platform: Platform) {
    setError("");
    try {
      const response = await fetch("/api/huginn/chat-link", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ platform }),
      });
      if (!response.ok) throw new Error("Could not disconnect. Try again.");
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not disconnect.");
    }
  }

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  async function enableChatBetting() {
    if (!connected?.signer) return;
    const perBetCap = parseUsdcAmount(perBet);
    const dailyCap = parseUsdcAmount(daily);
    if (perBetCap === null || dailyCap === null || perBetCap > dailyCap) {
      setError("Enter limits in USDC. The per-bet limit cannot be higher than the daily limit.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/huginn/chat-key", { method: "POST" });
      const payload = (await response.json()) as { error?: string; chatKey?: string };
      if (!response.ok || !payload.chatKey) throw new Error(payload.error ?? "Could not create a chat key.");
      const instruction = await getSetChatKeyInstructionAsync({
        owner: connected.signer,
        chatKey: address(payload.chatKey),
        perBetCap,
        dailyCap,
        expiresAt: BigInt(Math.floor(Date.now() / 1000) + SEVEN_DAYS),
      });
      await sendTransaction.dispatchAsync([instruction]);
      setNotice("Chat betting is on for 7 days.");
      notifyVaultChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chat betting could not be turned on.");
    } finally {
      setBusy(false);
    }
  }

  async function disableChatBetting() {
    if (!connected?.signer) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await sendTransaction.dispatchAsync([await getRevokeChatKeyInstructionAsync({ owner: connected.signer })]);
      setNotice("Chat betting is off.");
      notifyVaultChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not turn chat betting off.");
    } finally {
      setBusy(false);
    }
  }

  async function savePreference(type: string, on: boolean) {
    const current: Preferences = session!.preferences;
    const eventTypes = on
      ? Array.from(new Set([...current.eventTypes, type]))
      : current.eventTypes.filter((item) => item !== type);
    const response = await fetch("/api/huginn/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...current, eventTypes }),
    });
    if (!response.ok) setError("Could not save that setting.");
    refresh();
  }

  const chatKeyOn =
    vault?.chatKeyEnabled === true && vault.chatKeyExpiry > BigInt(Math.floor(now / 1000));

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-card p-6" aria-labelledby="chats-h">
        <h2 id="chats-h" className="m-0 mb-4 font-heading text-2xl font-normal">Chats</h2>
        <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
          {(["telegram", "discord"] as Platform[]).map((platform) => {
            const name = platform === "telegram" ? "Telegram" : "Discord";
            const isLinked = linked[platform];
            return (
              <li key={platform} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="m-0 font-medium">{name}</p>
                  <p className="m-0 text-sm text-muted-foreground">{isLinked ? "Connected" : "Not connected"}</p>
                </div>
                {isLinked ? (
                  <button
                    type="button"
                    onClick={() => void unlink(platform)}
                    className="h-11 cursor-pointer rounded-lg border border-border px-4 text-sm hover:border-destructive"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startLink(platform)}
                    className="h-11 cursor-pointer rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
                  >
                    Connect {name}
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {pending && (
          <div className="mt-5 rounded-xl border border-primary/40 p-4 text-center">
            {pending.platform === "telegram" ? (
              <div className="space-y-2 text-sm">
                <p className="m-0">
                  Telegram opened. Press <strong>Start</strong> in the chat with the Huginn bot.
                  {!pending.telegramUrl && " If it did not open, send this code to the bot:"}
                </p>
                {pending.telegramGroupUrl && (
                  <p className="m-0 text-xs text-muted-foreground">
                    Want to bet in a group chat?{" "}
                    <a href={pending.telegramGroupUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4 text-foreground">
                      Add Huginn to a Telegram group
                    </a>{" "}
                    after linking your account.
                  </p>
                )}
              </div>
            ) : (
              <p className="m-0 text-sm">
                In Discord, run <strong>/link</strong> and enter this code.
                {DISCORD_INVITE && (
                  <>
                    {" "}
                    <a href={DISCORD_INVITE} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      Add the Huginn bot
                    </a>{" "}
                    first if you have not.
                  </>
                )}
              </p>
            )}
            <button
              type="button"
              onClick={() => void copyCode(pending.code)}
              className="mx-auto mt-3 inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-4 font-mono text-lg tracking-widest"
            >
              {pending.code}
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            </button>
            <p className="m-0 mt-2 text-xs text-muted-foreground">Waiting for the bot. The code works for 10 minutes.</p>
          </div>
        )}
      </section>

      {anyLinked && (
        <section className="rounded-2xl border border-border bg-card p-6" aria-labelledby="chat-bet-h">
          {chatKeyOn && vault ? (
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 id="chat-bet-h" className="m-0 mb-1 font-heading text-2xl font-normal">Bet from chat</h2>
                <p className="m-0 text-sm text-muted-foreground">
                  On until {new Date(Number(vault.chatKeyExpiry) * 1000).toLocaleDateString()}. Up to{" "}
                  {formatUsdcAmount(vault.perBetCap)} USDC per bet and {formatUsdcAmount(vault.dailyCap)} USDC per day.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void disableChatBetting()}
                className="h-11 shrink-0 cursor-pointer rounded-lg border border-border px-4 text-sm hover:border-destructive disabled:opacity-50"
              >
                Turn off
              </button>
            </div>
          ) : (
            <>
              <h2 id="chat-bet-h" className="m-0 mb-1 font-heading text-2xl font-normal">Bet from chat</h2>
              <p className="m-0 mb-4 text-sm text-muted-foreground">
                Set limits, then place bets with /bet in your chats. Your funds stay in your vault.
              </p>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="mb-1.5 block text-muted-foreground">Per bet (USDC)</span>
                  <input
                    inputMode="decimal"
                    value={perBet}
                    onChange={(event) => setPerBet(event.target.value.trim())}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3"
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1.5 block text-muted-foreground">Per day (USDC)</span>
                  <input
                    inputMode="decimal"
                    value={daily}
                    onChange={(event) => setDaily(event.target.value.trim())}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3"
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={busy || !vault}
                onClick={() => void enableChatBetting()}
                className="h-11 cursor-pointer rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "Confirm in your wallet" : "Turn on chat betting"}
              </button>
              {!vault && <p className="m-0 mt-2 text-xs text-muted-foreground">Create your vault first.</p>}
            </>
          )}
        </section>
      )}

      {anyLinked && (
        <section className="rounded-2xl border border-border bg-card p-6" aria-labelledby="alerts-h">
          <h2 id="alerts-h" className="m-0 mb-4 font-heading text-2xl font-normal">Alerts</h2>
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {[
              { type: "Live match events", label: "Live score updates and settlement notices" },
              { type: "Market resolution", label: "Results and winnings" },
            ].map((row) => (
              <li key={row.type} className="flex items-center justify-between gap-4">
                <span className="text-sm">{row.label}</span>
                <Switch
                  aria-label={row.label}
                  checked={session.preferences.eventTypes.includes(row.type)}
                  onCheckedChange={(on) => void savePreference(row.type, on)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && <p role="alert" className="m-0 text-center text-sm text-destructive-foreground">{error}</p>}
      {notice && <p role="status" className="m-0 text-center text-sm text-primary">{notice}</p>}
    </div>
  );
}
