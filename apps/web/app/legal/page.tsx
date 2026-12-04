import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function LegalPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <Navigation />

      <section className="px-6 py-16">
        <div className="mx-auto flex max-w-[760px] flex-col gap-12">
          <div className="text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Legal
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Devnet only. Unaudited software. No real funds are accepted.
            </p>
          </div>

          <section id="privacy" className="rounded-2xl border border-border bg-card p-8">
            <h2 className="m-0 mb-3 font-heading text-2xl font-normal text-foreground">
              Privacy
            </h2>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Huginn stores only your linked wallet address, chat identity mappings, and alert preferences. Private keys never leave your wallet.
            </p>
          </section>

          <section id="terms" className="rounded-2xl border border-border bg-card p-8">
            <h2 className="m-0 mb-3 font-heading text-2xl font-normal text-foreground">
              Terms
            </h2>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Huginn runs on Solana Devnet with test USDC only. Markets, odds, and settlements are provided as-is for testing and hackathon evaluation.
            </p>
          </section>

          <section id="responsible" className="rounded-2xl border border-border bg-card p-8">
            <h2 className="m-0 mb-3 font-heading text-2xl font-normal text-foreground">
              Responsible use
            </h2>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Set conservative per-bet and daily chat key caps. Revoke your chat key at any time from your Account page.
            </p>
          </section>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
