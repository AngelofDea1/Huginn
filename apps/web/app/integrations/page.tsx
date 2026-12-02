import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

const integrationSteps = [
  {
    title: "Describe the market",
    description: "Share market identity, outcomes, status, and resolution rules in a consistent format.",
  },
  {
    title: "Prepare user actions",
    description: "Return quotes and unsigned transactions that the user's wallet can review and sign.",
  },
  {
    title: "Keep positions in context",
    description: "Expose positions and result events so Huginn can answer in the right market and room.",
  },
];

export default function IntegrationsPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-12 max-w-3xl">
          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Bring your market into chat.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Huginn is building a connector layer for prediction markets on Solana. Market identity stays visible, and every transaction stays under the user&apos;s control.
          </p>
        </section>

        <section className="mb-12 grid gap-4 md:grid-cols-3" aria-label="Market connection flow">
          {integrationSteps.map((step) => (
            <article key={step.title} className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold">{step.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
            </article>
          ))}
        </section>

        <section className="max-w-3xl rounded-2xl border border-border bg-secondary/10 p-6 sm:p-8">
          <h2 className="text-xl font-semibold">Current status</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            The connector contract is being defined. The SDK and external market connections are not live. The Connect Huginn flow creates only a local draft.
          </p>
          <Link
            href="/partner/connect"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Connect Huginn
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
      <FooterSection />
    </main>
  );
}
