"use client";

import { useEffect, useState } from "react";
import { useClient } from "@solana/react";
import {
  useConnect,
  useConnectedWallet,
  useSignMessage,
  useWallets,
} from "@solana/kit-plugin-wallet/react";
import type { HuginnSolanaClient } from "@/lib/solana-client";

type WalletChallenge = {
  message: string;
  expiresAt: number;
};

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return window.btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function readApiResponse(response: Response) {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Huginn returned an invalid response.");
  }
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `Huginn request failed (${response.status}).`;
    throw new Error(message);
  }
  return payload as Record<string, unknown>;
}

export function WalletIdentityFlow({ token }: { token?: string }) {
  const client = useClient<HuginnSolanaClient>();
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const connect = useConnect(client);
  const signMessage = useSignMessage(client);
  const [challenge, setChallenge] = useState<WalletChallenge | null>(null);
  const [loadingChallenge, setLoadingChallenge] = useState(Boolean(token));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- A new link token should show its loading state before the request resolves.
    setLoadingChallenge(true);
    fetch(`/api/huginn/link-challenges/${encodeURIComponent(token)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(readApiResponse)
      .then((payload) => {
        if (typeof payload.message !== "string" || typeof payload.expiresAt !== "number") {
          throw new Error("This wallet-link request is invalid.");
        }
        setChallenge({ message: payload.message, expiresAt: payload.expiresAt });
        setError("");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load this wallet-link request.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingChallenge(false);
      });

    return () => controller.abort();
  }, [token]);

  async function connectWallet(wallet: (typeof wallets)[number]) {
    setBusy(true);
    setError("");
    try {
      await connect.dispatchAsync(wallet);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect this wallet.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyWallet() {
    if (!connected?.signer) {
      setError("Connect a wallet that supports message signing.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      let activeToken = token;
      let activeChallenge = challenge;
      if (!activeToken) {
        const response = await fetch("/api/huginn/wallet-challenges", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ wallet: connected.account.address }),
        });
        const payload = await readApiResponse(response);
        if (typeof payload.token !== "string" || typeof payload.message !== "string") {
          throw new Error("Huginn returned an invalid wallet challenge.");
        }
        activeToken = payload.token;
        activeChallenge = { message: payload.message, expiresAt: Number(payload.expiresAt) };
      }

      if (!activeToken || !activeChallenge || activeChallenge.expiresAt <= Date.now()) {
        throw new Error("This wallet-link request has expired. Start again from the chat.");
      }

      const signature = await signMessage.dispatchAsync(new TextEncoder().encode(activeChallenge.message));
      const response = await fetch(
        `/api/huginn/link-challenges/${encodeURIComponent(activeToken)}/verify`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            wallet: connected.account.address,
            signature: bytesToBase64Url(signature),
          }),
        },
      );
      await readApiResponse(response);
      setNotice("Wallet linked. Your profile can now sync across Huginn chats.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl border border-border bg-card p-6 sm:p-8">
      <h2 className="mb-2 text-xl font-semibold">
        {token ? "Link this chat" : "Connect your wallet"}
      </h2>
      <p className="mb-6 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Sign a one-time message to prove wallet ownership. This does not create a transaction or move funds.
      </p>

      {connected ? (
        <div className="mb-5 rounded-xl border border-border bg-background p-4">
          <p className="text-xs text-muted-foreground">Connected wallet</p>
          <p className="mt-1 break-all font-mono text-sm">{connected.account.address}</p>
        </div>
      ) : (
        <div className="mb-5 grid gap-2 sm:grid-cols-2">
          {wallets.map((wallet) => (
            <button
              key={wallet.name}
              type="button"
              onClick={() => void connectWallet(wallet)}
              disabled={busy || connect.isRunning}
              className="min-h-11 rounded-xl border border-border px-4 text-left text-sm font-medium hover:bg-secondary disabled:opacity-50"
            >
              Connect {wallet.name}
            </button>
          ))}
          {wallets.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No Solana wallet was found. Install a Wallet Standard-compatible wallet, then refresh.
            </p>
          )}
        </div>
      )}

      {token && loadingChallenge && (
        <p className="mb-4 text-sm text-muted-foreground">Checking your one-time link…</p>
      )}
      {connected && (
        <button
          type="button"
          onClick={() => void verifyWallet()}
          disabled={busy || signMessage.isRunning || (Boolean(token) && (!challenge || loadingChallenge))}
          className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy || signMessage.isRunning ? "Waiting for wallet…" : "Sign and verify"}
        </button>
      )}

      {notice && (
        <p role="status" className="mt-4 text-sm text-primary">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
