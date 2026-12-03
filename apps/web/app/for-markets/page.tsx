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
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />

      <section className="px-6 py-16">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 flex max-w-[680px] flex-col gap-4 text-center">
            <h1 className="m-0 font-heading text-4xl font-normal leading-tight text-foreground sm:text-5xl">
              Bring your prediction market into chat.
            </h1>
            <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
              Implement one MarketConnector interface. Your users browse markets, place capped bets, and receive live updates in Telegram and Discord.
            </p>
          </div>

          <div className="mb-14 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-7 text-center">
              <h2 className="m-0 mb-2 font-heading text-xl font-normal text-foreground">
                Implement MarketConnector
              </h2>
              <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                Expose listMarkets, quote, buildBetTx, getPositions, and onResult.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-7 text-center">
              <h2 className="m-0 mb-2 font-heading text-xl font-normal text-foreground">
                Register an Operator PDA
              </h2>
              <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                Your markets are isolated under your own operator namespace on Solana.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-7 text-center">
              <h2 className="m-0 mb-2 font-heading text-xl font-normal text-foreground">
                Go live in Telegram &amp; Discord
              </h2>
              <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                Every bot reply names your market clearly and groups positions by operator.
              </p>
            </div>
          </div>

          <div className="mx-auto mb-14 max-w-[720px]">
            <h2 className="mb-4 text-center font-heading text-2xl font-normal">What you implement</h2>
            <pre className="m-0 overflow-x-auto rounded-2xl border border-border bg-card p-6 text-left text-sm leading-relaxed text-muted-foreground">
{`interface MarketConnector {
  listMarkets(): Promise<MarketSummary[]>
  quote(marketId, outcome, amount): Promise<OutcomeQuote>
  buildBetTx(wallet, marketId, outcome, amount): Promise<BuiltBetTx>
  getPositions(wallet): Promise<WalletPosition[]>
  onResult(callback): () => void
}`}
            </pre>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              Huginn already ships connectors for its own markets and a read-only Polymarket listing.
            </p>
          </div>

          <div className="mx-auto max-w-[560px] rounded-2xl border border-border bg-card p-8">
            <h2 className="m-0 mb-2 font-heading text-2xl font-normal text-foreground">
              Request operator access
            </h2>
            <p className="m-0 mb-6 text-sm text-muted-foreground">
              Or read the{" "}
              <Link href="/docs" className="text-primary underline">
                connector docs
              </Link>{" "}
              first.
            </p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input
                type="text"
                required
                placeholder="Market or protocol name"
                value={marketName}
                onChange={(e) => setMarketName(e.target.value)}
                className="min-h-11 rounded-xl border border-border bg-background px-4 text-sm text-foreground"
              />
              <input
                type="text"
                required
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
