import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { StatsStrip } from "@/components/landing/stats-strip";
import { HUGINN_LINKS } from "@/lib/links";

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
    body: "Bet before kickoff. Live score updates and settlement notices reach your DMs. Winnings land in your vault after the result.",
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
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/markets"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-card px-7 text-base font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
            >
              Browse markets
            </Link>
            <Link
              href="/portfolio#connect-chat"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-7 text-base font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
            >
              Link chat &amp; vault
            </Link>
            {HUGINN_LINKS.technicalDemoUrl && (
              <a
                href={HUGINN_LINKS.technicalDemoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-card px-6 text-base font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
              >
                Watch the demo
              </a>
            )}
            <a
              href={HUGINN_LINKS.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-border px-6 text-base font-semibold text-muted-foreground no-underline transition-colors hover:bg-secondary hover:text-foreground"
            >
              GitHub
            </a>
          </div>
          <p className="m-0 text-sm text-muted-foreground">Solana devnet · free test USDC · no real money.</p>
        </div>
      </section>

      <StatsStrip />

      <section className="border-t border-border bg-card/40 px-5 py-12" aria-labelledby="v2-strip">
        <div className="mx-auto max-w-[1120px]">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="v2-strip" className="m-0 font-heading text-xl font-normal">
                What is new in v2
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                v1 delivered live match intelligence in chats. v2 adds non-custodial vaults, delegated capped chat keys,
                on-chain parimutuel markets, two-source resolution with a 30-minute dispute window, and claim to vault.
              </p>
            </div>
            {(HUGINN_LINKS.telegramBotUrl || HUGINN_LINKS.discordInviteUrl || HUGINN_LINKS.pitchVideoUrl) && (
              <div className="flex shrink-0 flex-wrap gap-2">
                {HUGINN_LINKS.telegramBotUrl && (
                  <a
                    href={HUGINN_LINKS.telegramBotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline hover:bg-primary/90"
                  >
                    Open in Telegram
                  </a>
                )}
                {HUGINN_LINKS.discordInviteUrl && (
                  <a
                    href={HUGINN_LINKS.discordInviteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground no-underline hover:bg-secondary"
                  >
                    Add to Discord
                  </a>
                )}
                {HUGINN_LINKS.pitchVideoUrl && (
                  <a
                    href={HUGINN_LINKS.pitchVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-muted-foreground no-underline hover:bg-secondary hover:text-foreground"
                  >
                    Pitch video
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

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

      <section className="border-t border-border px-5 py-16" aria-labelledby="why-solana">
        <div className="mx-auto max-w-[1120px] grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-7">
            <h2 id="why-solana" className="m-0 font-heading text-2xl font-normal">
              Who it is for
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Group chats of football fans who already argue over lineups and scores in Telegram and Discord. Instead of
              leaving the chat for a separate app, you can back a match in seconds from the same thread.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-7">
            <h2 className="m-0 font-heading text-2xl font-normal">Why Solana</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Cheap, fast transactions make small match bets practical. Your vault, per-bet cap, and daily spending cap
              are enforced on-chain by the Anchor program, and only your wallet can withdraw.
            </p>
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
