import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketBoard } from "@/components/markets/market-board";

export default function MarketsPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <div className="mb-10 max-w-3xl">
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">Markets</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            The devnet reference is a football match-pool prototype, not a generic market integration. External market connectors are not active yet.
          </p>
        </div>

        <MarketBoard />

        <p className="mt-8 text-sm text-muted-foreground">
          See the <Link href="/playground" className="text-foreground underline underline-offset-4">chat playground</Link> or read the <Link href="/docs" className="text-foreground underline underline-offset-4">connector proposal</Link>.
        </p>
      </div>
      <FooterSection />
    </main>
  );
}
