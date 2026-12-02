import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section className="relative flex min-h-[78vh] flex-col justify-center overflow-hidden px-6 pb-20 pt-36 text-center lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_60%)]"
      />
      <div className="mx-auto max-w-4xl">
        <h1 className="text-balance font-heading text-5xl leading-tight tracking-tight text-foreground sm:text-6xl lg:text-7xl">
          Predict and follow live markets in your chat.
        </h1>
        <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Connect your Solana wallet, link Telegram or Discord, and bet on live sports, crypto, and global events from DMs or group chats. Built for fans and prediction market teams.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/setup"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Connect wallet &amp; setup
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/markets"
            className="inline-flex min-h-12 items-center rounded-full border border-border px-6 text-sm font-semibold transition-colors hover:bg-secondary"
          >
            Open markets
          </Link>
        </div>
      </div>
    </section>
  );
}
