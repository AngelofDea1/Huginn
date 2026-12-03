import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketDetail } from "@/components/markets/market-detail";

export default async function MarketPage({
  params,
}: {
  params: Promise<{ operator: string; market: string }>;
}) {
  const { market } = await params;
  const marketId = /^\d{1,20}$/.test(market) ? market : "";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />
      <section className="px-5 py-14">
        {marketId ? <MarketDetail marketId={marketId} /> : <p className="text-center">Market not found.</p>}
      </section>
      <FooterSection />
    </main>
  );
}
