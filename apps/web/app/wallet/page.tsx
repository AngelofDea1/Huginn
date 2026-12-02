import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { WalletIdentityFlow } from "@/components/solana/wallet-identity-flow";
import { WalletVault } from "@/components/solana/wallet-vault";
import { UserNavigation } from "@/components/app/user-navigation";

export default function WalletPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <UserNavigation />
        <section className="mb-10 max-w-3xl">
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">
            Wallet and limits.
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Link a wallet by signing a message. The vault interface is a devnet prototype and requires a deployed program to transact.
          </p>
        </section>

        <div className="mb-8">
          <WalletIdentityFlow />
        </div>
        <p className="mb-5 rounded-2xl border border-border bg-secondary/10 p-4 text-sm leading-relaxed text-muted-foreground">
          The Huginn program is not deployed to devnet. Do not send funds or treat this page as a live betting service.
        </p>
        <WalletVault />

        <section className="mt-6 rounded-2xl border border-border bg-secondary/10 p-6 sm:p-8">
          <h2 className="mb-3 text-xl font-semibold">Your funds stay under your control</h2>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Huginn never asks for a seed phrase or private key. Review every wallet prompt and transaction before approving it.
          </p>
        </section>

        <div className="mt-8">
          <Link
            href="/setup"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Set preferences
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
