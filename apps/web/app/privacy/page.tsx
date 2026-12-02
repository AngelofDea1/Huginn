import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-10 max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Privacy policy</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            This draft describes data flows in the Huginn product preview. It will be reviewed before external market connectors launch.
          </p>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Data used by the preview</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Huginn processes messages sent to its chat integrations to respond to commands. If you link a wallet, Huginn stores the wallet address, linked chat identity, and preferences needed for the service. Some setup preferences may remain in your browser. If you enable web notifications, your browser provides a push subscription. Wallet addresses and signed transactions are public when used on Solana.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">How data is used</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Data is used to link your profile, remember preferences, respond to chat requests, and deliver enabled notifications. Chat platforms, wallet software, RPC providers, and any future connected market may process data according to their own policies. External market connectors are not active in this preview.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Your choices and contact</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              You can clear browser-stored setup preferences from the setup page or remove this site&apos;s local data in your browser. For questions or data requests, contact{" "}
              <a href="mailto:privacy@huginn-sports.com" className="text-primary underline underline-offset-4">
                privacy@huginn-sports.com
              </a>
              . Do not send private keys or seed phrases.
            </p>
          </section>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
