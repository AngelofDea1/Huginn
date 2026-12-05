"use client";

import { useCallback, useEffect, useState } from "react";
import { formatSolanaError } from "@/lib/format-solana-error";
import { useClient } from "@solana/react";
import { useConnectedWallet, useSignMessage } from "@solana/kit-plugin-wallet/react";
import type { HuginnSolanaClient } from "@/lib/solana-client";

export type Preferences = {
  channels: string[];
  teams: string[];
  eventTypes: string[];
  chatScope: string;
  responseStyle: string;
};

export type Session = {
  wallet: string;
  preferences: Preferences;
  linked: { telegram: boolean; discord: boolean };
};

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return window.btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function json(response: Response) {
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof payload.error === "string" ? payload.error : `Request failed (${response.status}).`);
  }
  return payload;
}

/** Wallet sign-in. The wallet signs one message that moves no funds, then Huginn sets a session cookie. */
export function useSession() {
  const client = useClient<HuginnSolanaClient>();
  const connected = useConnectedWallet(client);
  const signMessage = useSignMessage(client);
  const owner = connected?.account.address ? String(connected.account.address) : null;
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!owner) {
        setSession(null);
        setChecked(true);
        return;
      }
      try {
        const response = await fetch("/api/huginn/profile", { cache: "no-store" });
        if (!response.ok) {
          if (active) setSession(null);
        } else {
          const payload = (await response.json()) as Session;
          if (active) setSession(payload.wallet === owner ? payload : null);
        }
      } catch {
        if (active) setSession(null);
      } finally {
        if (active) setChecked(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [owner, tick]);

  async function signIn() {
    if (!connected?.signer || !owner) return false;
    setSigningIn(true);
    setError("");
    try {
      const challenge = await json(
        await fetch("/api/huginn/wallet-challenges", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ wallet: owner }),
        }),
      );
      if (typeof challenge.token !== "string" || typeof challenge.message !== "string") {
        throw new Error("Huginn returned an invalid sign-in request.");
      }
      const signature = await signMessage.dispatchAsync(new TextEncoder().encode(challenge.message));
      await json(
        await fetch(`/api/huginn/link-challenges/${encodeURIComponent(challenge.token)}/verify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ wallet: owner, signature: toBase64Url(signature) }),
        }),
      );
      refresh();
      return true;
    } catch (cause) {
      setError(formatSolanaError(cause, "Sign-in failed."));
      return false;
    } finally {
      setSigningIn(false);
    }
  }

  return { session, checked, signingIn, error, signIn, refresh, owner };
}
