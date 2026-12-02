import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { SetupWizard } from "@/components/onboarding/setup-wizard";

export default function StartPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />
      <section className="px-6 py-16">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-10 max-w-[680px] text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Get started
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Connect your Solana wallet, fund your vault, link Telegram or Discord, and set your chat key limits.
            </p>
          </div>
          <SetupWizard />
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
