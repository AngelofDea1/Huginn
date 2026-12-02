import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketBoard } from "@/components/markets/market-board";

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ operator: string; market: string }>;
}) {
  const { operator, market } = await params;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />
      <section className="px-6 py-16">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-10 max-w-[680px] text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Market {market}
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Operator: {operator}
            </p>
          </div>
          <MarketBoard />
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
