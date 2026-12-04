import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { StatsStrip } from "@/components/landing/stats-strip";
import { OpenMarkets } from "@/components/landing/open-markets";
import { AsciiWave } from "@/components/landing/ascii-wave";

const steps = [
  {
    title: "Connect your wallet",
    body: "Use any Solana wallet. Fund a vault with test USDC. Only your wallet can withdraw from it.",
  },
  {
    title: "Connect your chat",
    body: "Link Telegram or Discord, then set a daily limit for betting from chat.",
  },
  {
    title: "Bet and get paid",
    body: "Bet before kickoff. Goals reach your DMs live. Winnings land in your vault after the result.",
  },
];

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex min-h-dvh flex-col bg-background text-foreground outline-none">
      <Navigation />

      <section className="relative flex min-h-[calc(100dvh-4rem)] flex-col justify-center overflow-hidden px-6 py-16 text-center lg:px-8">
        <div className="pointer-events-none absolute inset-0 grid-pattern opacity-50" />
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30">
          <AsciiWave className="h-full w-full" />
        </div>
        <div className="relative z-10 mx-auto flex max-w-[760px] flex-col items-center gap-6">
          <h1 className="m-0 font-heading text-5xl font-normal leading-[1.05] sm:text-7xl">
            Bet on football from your chat.
          </h1>
          <p className="m-0 max-w-[560px] text-lg leading-relaxed text-muted-foreground">
            Pick a match, back an outcome and follow the game in Telegram or Discord. Every bet and result
            lives on Solana.
          </p>
          <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row">
            <Link
              href="/markets"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-7 text-base font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
            >
              Browse markets
            </Link>
            <Link
              href="/portfolio"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-border px-7 text-base font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
            >
              Connect Telegram or Discord
            </Link>
          </div>
          <p className="m-0 text-sm text-muted-foreground">Devnet with free test USDC.</p>
        </div>
      </section>

      <OpenMarkets />

      <StatsStrip />

      <section className="border-t border-border px-5 py-20" aria-labelledby="how">
        <div className="mx-auto max-w-[1120px]">
          <h2 id="how" className="mb-10 text-center font-heading text-3xl font-normal sm:text-4xl">
            How it works
          </h2>
          <div className="mx-auto grid max-w-[520px] gap-5 lg:max-w-none lg:grid-cols-3">
            {steps.map((step) => (
              <div key={step.title} className="rounded-2xl border border-border bg-card p-7 text-center">
                <h3 className="m-0 font-heading text-xl font-normal">{step.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border px-5 py-20" aria-labelledby="partners">
        <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4 text-center">
          <h2 id="partners" className="m-0 font-heading text-3xl font-normal sm:text-4xl">
            Run a prediction market?
          </h2>
          <p className="m-0 text-base leading-relaxed text-muted-foreground">
            Connect your market to Huginn and your users can browse and bet on it from Telegram and Discord.
          </p>
          <Link
            href="/for-markets"
            className="mt-2 inline-flex h-12 items-center justify-center rounded-xl border border-border px-7 text-base font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
          >
            Add your market
          </Link>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
