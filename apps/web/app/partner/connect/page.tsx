import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { ConnectorWizard } from "@/components/partners/connector-wizard";

export default async function PartnerConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ market?: string }>;
}) {
  const { market } = await searchParams;
  const initialMarket =
    typeof market === "string" && market.length <= 80 ? market.replace(/[<>]/g, "") : "";

  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mx-auto mb-10 max-w-3xl text-center">
          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Prepare a market connector.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Create a local draft of the information Huginn will need. Nothing is submitted, stored, or tested yet.
          </p>
        </section>
        <ConnectorWizard initialMarket={initialMarket} />
      </div>
      <FooterSection />
    </main>
  );
}
