import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldCheck, Workflow } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

const flow = [
  {
    title: "Link your chat",
    description: "Connect a chat identity to your wallet with a one-time code.",
  },
  {
    title: "Bet into one pool",
    description: "Confirm a capped bet. Every room shares the same match pool.",
  },
  {
    title: "Check the result",
    description: "Compare score sources, review the evidence, then claim from your wallet.",
  },
];

const platforms = [
  {
    name: "Telegram",
    status: "Adapter prototype. Not live.",
  },
  {
    name: "Discord",
    status: "Next after the Telegram pilot.",
  },
  {
    name: "WhatsApp",
    status: "Alerts only. Betting is not live.",
  },
];

export default function IntegrationsPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-14 max-w-3xl">
          <p className="mb-3 text-sm font-medium text-primary">How it works</p>
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">
            One match. Every chat.
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Huginn brings football pools to group chats. All rooms bet into one on-chain pool per match.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Preview only. Chat linking and bets are not connected.
          </p>
        </section>

        <section className="mb-12">
          <h2 className="mb-5 text-2xl font-semibold tracking-tight">The flow</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {flow.map((step, index) => (
              <article key={step.title} className="rounded-2xl border border-border bg-card p-6">
                <span className="mb-4 block font-mono text-sm text-primary">0{index + 1}</span>
                <h3 className="mb-2 font-semibold">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="mb-5 text-2xl font-semibold tracking-tight">Chat rollout</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {platforms.map((platform) => (
              <article key={platform.name} className="rounded-2xl border border-border bg-card p-6">
                <div className="mb-3 flex items-center gap-3">
                  <MessageCircle className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">{platform.name}</h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{platform.status}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-5 rounded-2xl border border-border bg-secondary/10 p-6 sm:grid-cols-2 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your wallet controls withdrawals. Chat keys only place bets within limits.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <Workflow className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Results use a trusted resolver with public evidence, not a trustless oracle.
            </p>
          </div>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/wallet"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Wallet flow
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/verify/demo"
            className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 text-sm font-semibold transition-colors hover:bg-secondary"
          >
            Sample result evidence
          </Link>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
