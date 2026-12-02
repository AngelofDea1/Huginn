import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function TermsPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-10 max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Terms of service</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            These draft terms cover the Huginn product preview. They are not an offer to accept wagers or provide financial services.
          </p>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Preview limits</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The playground uses local sample interactions. External market connectors are not live. Do not send funds, treat sample information as a quote, or rely on this preview to place a bet.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Wallets and third-party services</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Huginn does not ask for seed phrases or private keys. Wallets, chat platforms, Solana RPC providers, and future market providers operate independently and have their own terms. Blockchain activity may be public and irreversible.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Future market access</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Any future market functionality will require separate terms, eligibility rules, and jurisdiction checks before launch. The preview is provided as available and may change. Questions can be sent to{" "}
              <a href="mailto:legal@huginn-sports.com" className="text-primary underline underline-offset-4">
                legal@huginn-sports.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
