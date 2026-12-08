"use client";

import { useState } from "react";
import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function ForMarketsPage() {
  const [marketName, setMarketName] = useState("");
  const [contact, setContact] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!marketName.trim() || !contact.trim()) return;
    setStatus("submitting");
    try {
      const res = await fetch("/api/huginn/partner-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ marketName, contact, notes }),
      });
      if (!res.ok) throw new Error("Request failed");
      setStatus("done");
      setMarketName("");
      setContact("");
      setNotes("");
    } catch {
      setStatus("error");
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <Navigation />

      <section className="mx-auto w-full max-w-6xl flex-1 px-6 py-16 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-3 inline-flex items-center rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
            Solana devnet · test USDC · no real money
          </p>
          <h1 className="m-0 font-heading text-4xl font-normal leading-tight text-foreground sm:text-5xl">
            Bring your prediction market into chat.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Connect your Solana or off-chain prediction market to Telegram and Discord. Your users browse markets, place capped bets, and get live alerts without leaving their chat.
          </p>
        </div>

        <div className="mb-12 grid gap-6 md:grid-cols-3">
          <article className="flex flex-col rounded-2xl border border-border bg-card p-6">
            <span className="mb-3 font-mono text-xs text-primary">01 · Connect</span>
            <h2 className="m-0 mb-2 font-heading text-xl font-normal text-foreground">
              Expose your market feed
            </h2>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Provide your active markets, live quotes, and unsigned bet transactions so users always sign in their own wallet.
            </p>
          </article>
          <article className="flex flex-col rounded-2xl border border-border bg-card p-6">
            <span className="mb-3 font-mono text-xs text-primary">02 · Isolate</span>
            <h2 className="m-0 mb-2 font-heading text-xl font-normal text-foreground">
              Keep your brand &amp; fees
            </h2>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Your markets run under your own isolated operator namespace on Solana with your fee recipient and resolution rules.
            </p>
          </article>
          <article className="flex flex-col rounded-2xl border border-border bg-card p-6">
            <span className="mb-3 font-mono text-xs text-primary">03 · Launch</span>
            <h2 className="m-0 mb-2 font-heading text-xl font-normal text-foreground">
              Go live in Discord &amp; Telegram
            </h2>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Every bot reply labels your market clearly, routes unlinked users to <code className="font-mono text-foreground">/link</code>, and groups positions by operator.
            </p>
          </article>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div>
              <h2 className="m-0 mb-2 font-heading text-2xl font-normal text-foreground">
                What your integration provides
              </h2>
              <p className="m-0 mb-5 text-sm leading-relaxed text-muted-foreground">
                Huginn ships the <code className="font-mono text-foreground">MarketConnector</code> interface and its own Solana parimutuel connector. External teams only need four simple endpoints:
              </p>
              <dl className="space-y-3 text-sm">
                <div className="rounded-xl border border-border/60 bg-background/60 p-3.5">
                  <dt className="font-mono text-xs text-primary">GET /markets</dt>
                  <dd className="mt-1 text-muted-foreground">List open markets, outcomes, and close times.</dd>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/60 p-3.5">
                  <dt className="font-mono text-xs text-primary">GET /markets/:id/quote</dt>
                  <dd className="mt-1 text-muted-foreground">Return current odds and estimated payout for an amount.</dd>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/60 p-3.5">
                  <dt className="font-mono text-xs text-primary">POST /markets/:id/transactions</dt>
                  <dd className="mt-1 text-muted-foreground">Build an unsigned transaction for the user&apos;s wallet to sign.</dd>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/60 p-3.5">
                  <dt className="font-mono text-xs text-primary">GET /positions</dt>
                  <dd className="mt-1 text-muted-foreground">Return user positions and settlement status.</dd>
                </div>
              </dl>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              Read the{" "}
              <Link href="/docs" className="text-primary underline">
                connector guide
              </Link>{" "}
              for full details.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="m-0 mb-2 font-heading text-2xl font-normal text-foreground">
              Request operator access
            </h2>
            <p className="m-0 mb-6 text-sm text-muted-foreground">
              Tell us about your market or community and we&apos;ll help you get set up.
            </p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input
                type="text"
                required
                aria-label="Market or protocol name"
                placeholder="Market or protocol name"
                value={marketName}
                onChange={(e) => setMarketName(e.target.value)}
                className="min-h-11 rounded-xl border border-border bg-background px-4 text-sm text-foreground"
              />
              <input
                type="text"
                required
                aria-label="Telegram handle, Discord, or email"
                placeholder="Telegram handle, Discord, or email"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="min-h-11 rounded-xl border border-border bg-background px-4 text-sm text-foreground"
              />
              <textarea
                rows={3}
                placeholder="Notes (chains, market types, volume)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded-xl border border-border bg-background p-4 text-sm text-foreground"
              />
              <button
                type="submit"
                disabled={status === "submitting"}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {status === "submitting" ? "Sending..." : "Submit request"}
              </button>
              {status === "done" && (
                <p className="m-0 text-sm text-primary">Request received. We will reach out shortly.</p>
              )}
              {status === "error" && (
                <p className="m-0 text-sm text-destructive-foreground" role="alert">Could not send request. Please try again.</p>
              )}
            </form>
          </div>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
