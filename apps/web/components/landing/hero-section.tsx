import Link from "next/link";

export function HeroSection() {
  return (
    <section className="px-6 pb-18 pt-24">
      <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-7 text-center">
        <h1 className="m-0 max-w-[860px] font-heading text-4xl font-normal leading-[1.08] tracking-normal text-foreground sm:text-5xl lg:text-[64px]">
          Bet on football from any chat.
        </h1>
        <p className="m-0 max-w-[620px] text-[19px] leading-relaxed text-muted-foreground">
          Connect one Solana wallet, link Telegram or Discord, and place capped bets on any connected prediction market. Your funds stay in your own vault.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/start"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6.5 text-[15px] font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
          >
            Get started
          </Link>
          <Link
            href="/markets"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-transparent px-6.5 text-[15px] font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
          >
            Browse markets
          </Link>
        </div>

        <div className="mt-6 flex w-full max-w-[560px] flex-col gap-3 rounded-2xl border border-border bg-card p-7 text-left">
          <div className="flex justify-end">
            <div className="max-w-[78%] rounded-[14px] border border-primary/40 bg-primary/10 px-4 py-3">
              <div className="mb-1 text-[13px] text-muted-foreground">You</div>
              <div className="text-[15px] leading-normal text-foreground">/bet</div>
            </div>
          </div>

          <div className="flex justify-start">
            <div className="max-w-[78%] rounded-[14px] border border-border bg-secondary/40 px-4 py-3">
              <div className="mb-1 text-[13px] text-muted-foreground">
                Huginn, Reference market
              </div>
              <div className="whitespace-pre-line text-[15px] leading-normal text-foreground">
                {"Arsenal v Chelsea\nSat 17:30. Betting closes at kickoff.\nHome 42%   Draw 18%   Away 40%"}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="max-w-[78%] rounded-[14px] border border-primary/40 bg-primary/10 px-4 py-3">
              <div className="mb-1 text-[13px] text-muted-foreground">You</div>
              <div className="text-[15px] leading-normal text-foreground">Home, 10 USDC</div>
            </div>
          </div>

          <div className="flex justify-start">
            <div className="max-w-[78%] rounded-[14px] border border-border bg-secondary/40 px-4 py-3">
              <div className="mb-1 text-[13px] text-muted-foreground">
                Huginn, Reference market
              </div>
              <div className="whitespace-pre-line text-[15px] leading-normal text-foreground">
                {"Bet placed: 10 USDC on Home.\nVault balance 40 USDC. Transaction link sent."}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
