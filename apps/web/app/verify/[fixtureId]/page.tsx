import Link from "next/link";
import { ArrowRight, CircleCheck, FileSearch, Radio } from "lucide-react";
import { notFound } from "next/navigation";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export function generateStaticParams() {
  return [{ fixtureId: "demo" }];
}

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ fixtureId: string }>;
}) {
  const { fixtureId } = await params;
  if (fixtureId !== "demo") notFound();

  const evidence = [
    { icon: Radio, label: "Market result source", value: "Not connected" },
    { icon: CircleCheck, label: "Independent resolution check", value: "Not connected" },
    { icon: FileSearch, label: "On-chain settlement", value: "No transaction" },
  ];

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-10 max-w-3xl">
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">
            Review market evidence
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Review the reported outcome, resolution source, and settlement record.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Preview only. This market has no result or on-chain proof.
          </p>
        </section>

        <section className="mb-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Market evidence</h2>
            <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
              Preview
            </span>
          </div>
          <p className="text-sm text-muted-foreground">Reference ID: {fixtureId}</p>
        </section>

        <section className="grid gap-4 md:grid-cols-3" aria-label="Result evidence status">
          {evidence.map(({ icon: Icon, label, value }) => (
            <article key={label} className="rounded-2xl border border-border bg-card p-6">
              <Icon className="mb-4 h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="mb-2 font-semibold">{label}</h2>
              <p className="text-sm text-muted-foreground">{value}</p>
            </article>
          ))}
        </section>

        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Huginn does not resolve markets autonomously in this preview. A live connector must disclose its result source and evidence.
        </p>

        <Link
          href="/markets"
          className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Return to markets
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <FooterSection />
    </main>
  );
}
