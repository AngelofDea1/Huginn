import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { HeroSection } from "@/components/landing/hero-section";
import { FooterSection } from "@/components/landing/footer-section";

const principles = [
  {
    title: "One Huginn identity",
    description: "Link your wallet and chat profiles once, then carry your preferences between rooms.",
  },
  {
    title: "Markets stay distinct",
    description: "Every message and confirmation names the market it belongs to.",
  },
  {
    title: "Your wallet stays yours",
    description: "Huginn routes market actions. It does not custody user funds.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <HeroSection />
      <section className="border-t border-border py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid gap-5 md:grid-cols-2">
            <article className="rounded-3xl border border-border bg-card p-8 sm:p-10">
              <h2 className="text-2xl font-semibold">For people</h2>
              <p className="mt-3 max-w-lg leading-relaxed text-muted-foreground">
                Follow markets from Telegram, Discord, or WhatsApp, with your active market visible in the conversation.
              </p>
              <Link
                href="/playground"
                className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                See the chat flow
              </Link>
            </article>
            <article className="rounded-3xl border border-border bg-card p-8 sm:p-10">
              <h2 className="text-2xl font-semibold">For market teams</h2>
              <p className="mt-3 max-w-lg leading-relaxed text-muted-foreground">
                Give users a chat interface for your market through a documented connector, without handing Huginn custody.
              </p>
              <Link
                href="/integrations"
                className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold transition-colors hover:bg-secondary"
              >
                Explore integrations
              </Link>
            </article>
          </div>
        </div>
      </section>
      <section className="border-t border-border bg-secondary/10 py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Markets in context</h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              A chat is a room. A market is always named. Your portfolio can span both.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {principles.map((principle) => (
              <article key={principle.title} className="rounded-2xl border border-border bg-card p-6">
                <h3 className="text-lg font-semibold">{principle.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{principle.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
