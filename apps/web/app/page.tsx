import { Navigation } from "@/components/landing/navigation";
import { HeroSection } from "@/components/landing/hero-section";
import { FooterSection } from "@/components/landing/footer-section";

const principles = [
  {
    number: "01",
    title: "One pool per match",
    description: "Every chat joins the same home, draw, and away pools.",
  },
  {
    number: "02",
    title: "Your funds stay yours",
    description: "A capped chat key can place bets, but cannot withdraw.",
  },
  {
    number: "03",
    title: "Evidence before claims",
    description: "Planned score checks with a trusted resolver and public evidence.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <HeroSection />
      <section id="settlement" className="border-t border-border bg-secondary/10 py-20 scroll-mt-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="mb-4 text-3xl font-semibold tracking-tight lg:text-5xl">
              One match. One shared pool.
            </h2>
            <p className="leading-relaxed text-muted-foreground">
              Product preview. Wallet and betting actions are not live.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {principles.map((principle) => (
              <article key={principle.number} className="rounded-2xl border border-border bg-card p-7">
                <span className="mb-5 block font-mono text-xs tracking-widest text-primary">
                  {principle.number}
                </span>
                <h3 className="mb-3 text-xl font-semibold">{principle.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{principle.description}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="/setup" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90">
              Alert preferences
            </a>
            <a href="/integrations" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 text-sm font-semibold transition-colors hover:bg-secondary">
              How it works
            </a>
          </div>
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
