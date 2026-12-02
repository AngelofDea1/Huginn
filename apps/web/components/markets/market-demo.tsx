"use client";

import { useState } from "react";
import { Check, CircleAlert, MessageSquareText, ShieldCheck } from "lucide-react";

const outcomes = ["Brazil", "Draw", "Nigeria"] as const;
type Outcome = (typeof outcomes)[number];

export function MarketDemo() {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [amount, setAmount] = useState("5");
  const [showPreview, setShowPreview] = useState(false);

  const validAmount = /^\d+(\.\d{1,6})?$/.test(amount) && Number(amount) > 0;
  const canPreview = outcome !== null && validAmount;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.8fr)]">
      <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="sample-market-title">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-sm text-muted-foreground">Sample match</p>
            <h2 id="sample-market-title" className="text-2xl font-semibold">Brazil vs Nigeria</h2>
            <p className="mt-2 text-sm text-muted-foreground">Match winner</p>
          </div>
        </div>

        <p className="mb-6 text-sm text-muted-foreground">Sample only. No wallet or network is connected.</p>

        <fieldset className="mb-6">
          <legend className="mb-3 text-sm font-semibold">Choose an outcome</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {outcomes.map((item) => {
              const selected = outcome === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setOutcome(item);
                    setShowPreview(false);
                  }}
                  className={`min-h-14 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? "border-primary/60 bg-primary/5" : "border-border bg-background hover:bg-secondary/40"
                  }`}
                >
                  <span className="flex items-center justify-center gap-2">
                    {item}
                    {selected && <Check className="h-4 w-4 text-primary" />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="mb-6 max-w-xs">
          <label htmlFor="demo-amount" className="mb-2 block text-sm font-semibold">Amount (USDC)</label>
          <input
            id="demo-amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setShowPreview(false);
            }}
            aria-invalid={!validAmount}
            aria-describedby="demo-amount-note"
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <p id="demo-amount-note" className="mt-2 text-xs leading-relaxed text-muted-foreground">
            No transaction or payout is made.
          </p>
        </div>

        <button
          type="button"
          disabled={!canPreview}
          onClick={() => setShowPreview(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MessageSquareText className="h-4 w-4" />
          Preview chat bet
        </button>

        {showPreview && outcome && validAmount && (
          <div className="mt-6 space-y-3 rounded-2xl border border-border bg-secondary/10 p-4" aria-live="polite">
            <p className="text-xs font-medium text-muted-foreground">Nothing sent.</p>
            <div className="ml-auto max-w-[90%] rounded-2xl rounded-br-sm bg-primary/10 p-4 text-sm">
              Bet {amount} USDC on {outcome}.
            </div>
            <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-border bg-card p-4 text-sm leading-relaxed">
              Preview: {amount} USDC on {outcome}. This sample is not connected.
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Nothing is sent and no funds move.
            </p>
          </div>
        )}

        {!validAmount && (
          <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-destructive">
            <CircleAlert className="h-4 w-4" />
            Enter an amount above zero.
          </p>
        )}
      </section>

      <aside className="space-y-4">
        <div className="rounded-3xl border border-border bg-card p-6">
          <ShieldCheck className="mb-4 h-5 w-5 text-primary" />
          <h2 className="mb-3 text-lg font-semibold">How the pool works</h2>
          <ol className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <li>1. Choose home, draw, or away.</li>
            <li>2. Bets close at kickoff.</li>
            <li>3. Winners share the pool after fees.</li>
          </ol>
        </div>
        <div className="rounded-3xl border border-border bg-secondary/10 p-6">
          <p className="text-sm leading-relaxed text-muted-foreground">
            All chats use the same pool for this match.
          </p>
        </div>
      </aside>
    </div>
  );
}
