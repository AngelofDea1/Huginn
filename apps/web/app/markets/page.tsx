import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketsExplorer } from "@/components/markets/markets-explorer";
import { GET as getMarkets } from "@/app/api/huginn/markets/route";
import type { MarketsResponse } from "@/components/markets/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Devnet Markets",
  description: "On-chain parimutuel football markets on Solana devnet using test USDC.",
  alternates: { canonical: "/markets/" },
};

export default async function MarketsPage() {
  let initialData: MarketsResponse | null = null;
  let initialTimedOut = false;
  try {
    const res = await Promise.race([
      getMarkets(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    if (res === null) {
      initialTimedOut = true;
    } else if (res.ok) {
      initialData = (await res.json()) as MarketsResponse;
    }
  } catch {
    initialData = null;
  }

  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <Navigation />
      <section className="px-5 py-14">
        <div className="mx-auto mb-10 max-w-[640px] text-center">
          <h1 className="m-0 font-heading text-4xl font-normal sm:text-5xl">Markets</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Pick a match, pick an outcome, bet before kickoff.
          </p>
          {initialTimedOut && (
            <p className="mt-2 text-sm text-muted-foreground">
              Devnet markets are taking longer than usual to load. Refreshing in your browser…
            </p>
          )}
        </div>
        <MarketsExplorer initialData={initialData} />
      </section>
      <FooterSection />
    </main>
  );
}
