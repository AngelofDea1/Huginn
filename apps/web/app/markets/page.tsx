import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { MarketsExplorer } from "@/components/markets/markets-explorer";

export const metadata = { title: "Markets | Huginn" };

export default function MarketsPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <Navigation />
      <section className="px-5 py-14">
        <div className="mx-auto mb-10 max-w-[640px] text-center">
          <h1 className="m-0 font-heading text-4xl font-normal sm:text-5xl">Markets</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Pick a match, pick an outcome, bet before kickoff.
          </p>
        </div>
        <MarketsExplorer />
      </section>
      <FooterSection />
    </main>
  );
}
