import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { UserNavigation } from "@/components/app/user-navigation";

export default function PortfolioPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <UserNavigation />
        <section className="mb-10 max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Portfolio by market</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Positions will be grouped by the market that created them.
          </p>
        </section>
        <section className="rounded-3xl border border-border bg-card p-8 sm:p-10">
          <h2 className="text-xl font-semibold">No position data available</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            No external connectors are active, and the reference program is not deployed to devnet. This page does not invent balances or positions.
          </p>
          <Link
            href="/wallet"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Wallet setup
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
      <FooterSection />
    </main>
  );
}
