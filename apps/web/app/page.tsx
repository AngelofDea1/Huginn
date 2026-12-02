import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { HeroSection } from "@/components/landing/hero-section";
import { FooterSection } from "@/components/landing/footer-section";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />
      <HeroSection />

      <section className="border-t border-border bg-background px-6 py-22">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 flex max-w-[680px] flex-col gap-4 text-center">
            <h2 className="m-0 font-heading text-3xl font-normal leading-[1.15] tracking-normal text-foreground sm:text-[44px]">
              Three steps to your first bet
            </h2>
            <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
              Set up once on the website. After that, everything happens in chat.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-7">
              <div className="font-heading text-[15px] font-normal text-primary">Step 1</div>
              <h3 className="m-0 font-heading text-[22px] font-normal text-foreground">
                Connect your wallet
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
                Sign one message with your Solana wallet. Huginn never sees your keys.
              </p>
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-7">
              <div className="font-heading text-[15px] font-normal text-primary">Step 2</div>
              <h3 className="m-0 font-heading text-[22px] font-normal text-foreground">
                Link your chats
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
                Connect Telegram or Discord with a one-time link, then fund your vault with USDC.
              </p>
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-7">
              <div className="font-heading text-[15px] font-normal text-primary">Step 3</div>
              <h3 className="m-0 font-heading text-[22px] font-normal text-foreground">
                Bet from chat
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
                Use a capped chat key to bet in DMs or groups. Withdraw any time from the website.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card px-6 py-22">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 flex max-w-[680px] flex-col gap-4 text-center">
            <h2 className="m-0 font-heading text-3xl font-normal leading-[1.15] tracking-normal text-foreground sm:text-[44px]">
              Built to keep you in control
            </h2>
            <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
              Small bets from chat, with limits you set and results anyone can check.
            </p>
          </div>
          <div className="grid gap-10 rounded-2xl border border-border bg-card p-10 md:grid-cols-3">
            <div className="flex flex-col gap-2">
              <h3 className="m-0 font-heading text-[20px] font-normal text-foreground">
                Your own vault
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
                Funds sit in a vault only your wallet can withdraw from.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="m-0 font-heading text-[20px] font-normal text-foreground">
                Capped chat key
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
                Set a per-bet limit, a daily limit and an expiry. Revoke it in one click.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="m-0 font-heading text-[20px] font-normal text-foreground">
                Public results
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
                Every result shows two score sources and the settlement transaction.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-background px-6 py-22">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 flex max-w-[680px] flex-col gap-4 text-center">
            <h2 className="m-0 font-heading text-3xl font-normal leading-[1.15] tracking-normal text-foreground sm:text-[44px]">
              One wallet, every market
            </h2>
            <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
              Huginn works with more than one prediction market, and always tells you which one you are in.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-9">
              <h3 className="m-0 font-heading text-[26px] font-normal text-foreground">
                For fans
              </h3>
              <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
                Follow matches, bet before kickoff, and get goal and red card alerts in your DMs.
              </p>
              <Link
                href="/markets"
                className="mt-2 inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-transparent px-6.5 text-[15px] font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
              >
                See the markets
              </Link>
            </div>
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-9">
              <h3 className="m-0 font-heading text-[26px] font-normal text-foreground">
                For prediction markets
              </h3>
              <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
                Add a connector and your users can browse and bet on your markets from Telegram and Discord.
              </p>
              <Link
                href="/for-markets"
                className="mt-2 inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-transparent px-6.5 text-[15px] font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
              >
                Integrate your market
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card px-6 py-24">
        <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-5 text-center">
          <h2 className="m-0 font-heading text-3xl font-normal leading-[1.15] tracking-normal text-foreground sm:text-[40px]">
            Place your first bet in five minutes.
          </h2>
          <p className="m-0 text-[17px] leading-relaxed text-muted-foreground">
            Devnet only. Test USDC is free.
          </p>
          <Link
            href="/start"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6.5 text-[15px] font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
          >
            Get started
          </Link>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
