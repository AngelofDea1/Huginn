import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { LiveFeed } from "@/components/live/live-feed";

export const metadata = {
  title: "Live Scores & Fixtures",
  description: "Live football scores and upcoming fixtures tracked by Huginn on Solana devnet.",
  alternates: { canonical: "/live/" },
};

export default function LivePage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <Navigation />
      <section className="px-5 py-14">
        <div className="mx-auto mb-10 max-w-[640px] text-center">
          <h1 className="m-0 font-heading text-4xl font-normal sm:text-5xl">Live</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Scores update every minute.
          </p>
        </div>
        <LiveFeed />
      </section>
      <FooterSection />
    </main>
  );
}
