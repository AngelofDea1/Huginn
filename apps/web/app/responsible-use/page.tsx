import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function ResponsibleUsePage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-10 max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Responsible use</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Huginn is currently a product preview. Live market participation is not available through this site.
          </p>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Do not send funds to the preview</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Sample chat messages are illustrative only. Do not use them as instructions to transfer assets or place a bet.
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Protect your wallet</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Never share a seed phrase or private key. Review every wallet prompt and transaction before approving it.
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Before any future launch</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Eligibility, local laws, risk controls, and support information must be addressed before any market participation is enabled.
            </p>
          </section>
        </div>

        <Link href="/terms" className="mt-7 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">
          Read the terms of service
        </Link>
      </div>
      <FooterSection />
    </main>
  );
}
