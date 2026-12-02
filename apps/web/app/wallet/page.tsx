import Link from "next/link";
import { ArrowRight, Coins, Wallet } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { WalletIdentityFlow } from "@/components/solana/wallet-identity-flow";
import { WalletVault } from "@/components/solana/wallet-vault";

const setupSteps = [
  {
    icon: Wallet,
    title: "Connect a wallet",
    description: "Sign a message to link your profile. No transaction is sent.",
  },
  {
    icon: Coins,
    title: "Fund your vault",
    description: "Deposit the configured USDC mint from your wallet.",
  },
];

export default function WalletPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-10 max-w-3xl">
          <p className="mb-3 text-sm font-medium text-primary">Wallet setup</p>
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">
            Your wallet. Your limits.
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Fund once, then place capped bets from a linked chat.
          </p>
        </section>

        <div className="mb-8">
          <WalletIdentityFlow />
        </div>
        <WalletVault />

        <section className="mt-8 grid gap-4 sm:grid-cols-2" aria-label="Wallet setup steps">
          {setupSteps.map(({ icon: Icon, title, description }, index) => (
            <article key={title} className="rounded-2xl border border-border bg-card p-6">
              <span className="mb-5 block font-mono text-sm text-primary">0{index + 1}</span>
              <Icon className="mb-4 h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="mb-2 font-semibold">{title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 rounded-2xl border border-border bg-secondary/10 p-6 sm:p-8">
          <h2 className="mb-3 text-xl font-semibold">Your funds stay under your control</h2>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Betting and vault changes require your connected wallet to sign. Huginn never receives your seed phrase or private key. Only your wallet can withdraw funds.
          </p>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/markets"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            View a sample match
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/setup"
            className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 text-sm font-semibold transition-colors hover:bg-secondary"
          >
            Set alert preferences
          </Link>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
