import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketDemo } from "@/components/markets/market-demo";
import { MarketBoard } from "@/components/markets/market-board";

export default function MarketsPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <div className="mb-10 max-w-3xl">
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">Match market</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Review open devnet pools and confirm any bet in your connected wallet.
          </p>
        </div>

        <MarketBoard />

        <MarketDemo />

        <p className="mt-8 text-sm text-muted-foreground">
          Learn about the <Link href="/wallet" className="text-foreground underline underline-offset-4">wallet flow</Link>,{" "}
          <Link href="/leaderboard" className="text-foreground underline underline-offset-4">room leaderboard</Link>, or{" "}
          <Link href="/verify/demo" className="text-foreground underline underline-offset-4">sample result evidence</Link>.
        </p>
      </div>
      <FooterSection />
    </main>
  );
}
