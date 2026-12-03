import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketBoard } from "@/components/markets/market-board";

export default function MarketsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />
      <section className="px-6 py-16">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 max-w-[680px] text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Live Markets
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              Active prediction pools settled on Solana Devnet. Switch operators, inspect live odds, and place bets directly from Telegram or Discord.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/account"
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
              >
                Link Telegram or Discord
              </Link>
              <Link
                href="/for-markets"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-medium text-foreground no-underline transition-colors hover:border-primary/50"
              >
                List your market
              </Link>
            </div>
          </div>

          <MarketBoard />
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
