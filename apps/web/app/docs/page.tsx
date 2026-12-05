import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

const capabilities = [
  {
    title: "Markets and quotes",
    description: "List available markets and provide current quotes for the user-selected outcome.",
  },
  {
    title: "Unsigned transactions",
    description: "Prepare a transaction for the user's wallet to review and sign. Never return a signed transaction.",
  },
  {
    title: "Positions and results",
    description: "Read a wallet's positions and publish result events with enough evidence to review resolution.",
  },
];

export default function DocsPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
        <section className="mx-auto mb-12 max-w-2xl text-center">
          <h1 className="m-0 font-heading text-4xl font-normal leading-tight text-foreground sm:text-5xl">
            Market connector guide.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            A connector lets Huginn display your markets and prepare user-approved actions without ever taking custody of funds.
          </p>
        </section>

        <section className="mb-12 grid gap-6 md:grid-cols-3" aria-label="Connector capabilities">
          {capabilities.map((capability) => (
            <article key={capability.title} className="flex flex-col rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold">{capability.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{capability.description}</p>
            </article>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div>
              <h2 className="text-xl font-semibold">Connector contract</h2>
              <dl className="mt-5 space-y-4 text-sm">
                <div>
                  <dt className="font-mono text-primary">GET /markets</dt>
                  <dd className="mt-1 leading-relaxed text-muted-foreground">Returns market identity, status, outcomes, and resolution information.</dd>
                </div>
                <div>
                  <dt className="font-mono text-primary">GET /markets/:id/quote</dt>
                  <dd className="mt-1 leading-relaxed text-muted-foreground">Returns a quote for a specified outcome and amount.</dd>
                </div>
                <div>
                  <dt className="font-mono text-primary">POST /markets/:id/transactions</dt>
                  <dd className="mt-1 leading-relaxed text-muted-foreground">Returns an unsigned transaction and a human-readable summary for wallet review.</dd>
                </div>
                <div>
                  <dt className="font-mono text-primary">GET /positions</dt>
                  <dd className="mt-1 leading-relaxed text-muted-foreground">Provides wallet positions and market resolution updates.</dd>
                </div>
              </dl>
            </div>
            <div className="mt-6 border-t border-border pt-5">
              <Link
                href="/for-markets"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Request operator access
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
