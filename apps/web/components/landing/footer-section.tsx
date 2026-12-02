import Link from "next/link";

export function FooterSection() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-[1120px] flex-wrap justify-between gap-10 px-6 pb-10 pt-14">
        <div className="flex max-w-[320px] flex-col gap-3.5">
          <div className="flex items-center gap-2.5">
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
              <rect width="28" height="28" rx="8" className="fill-primary" />
              <path
                d="M6 19 L14 7 L22 19 L16.5 15.5 L14 20 L11.5 15.5 Z"
                className="fill-primary-foreground"
              />
            </svg>
            <span className="font-heading text-[19px] font-normal tracking-normal text-foreground">
              Huginn
            </span>
          </div>
          <p className="m-0 text-[15px] leading-relaxed text-muted-foreground">
            Prediction markets inside Telegram and Discord, on Solana. Runs on devnet with test USDC.
          </p>
        </div>

        <div className="flex flex-wrap gap-14">
          <div className="flex min-w-[140px] flex-col gap-1.5">
            <div className="mb-1.5 text-[15px] font-semibold text-foreground">Product</div>
            <Link href="/markets" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Markets
            </Link>
            <Link href="/playground" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Playground
            </Link>
            <Link href="/start" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Get started
            </Link>
          </div>

          <div className="flex min-w-[140px] flex-col gap-1.5">
            <div className="mb-1.5 text-[15px] font-semibold text-foreground">Build</div>
            <Link href="/for-markets" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              For markets
            </Link>
            <Link href="/docs" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Docs
            </Link>
          </div>

          <div className="flex min-w-[140px] flex-col gap-1.5">
            <div className="mb-1.5 text-[15px] font-semibold text-foreground">Legal</div>
            <Link href="/legal#privacy" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Privacy
            </Link>
            <Link href="/legal#terms" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Terms
            </Link>
            <Link href="/legal#responsible" className="inline-flex min-h-8 items-center text-[15px] text-muted-foreground no-underline hover:text-foreground">
              Responsible use
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1120px] px-6 pb-10 text-sm text-muted-foreground">
        2026 Huginn. Unaudited software. Devnet only.
      </div>
    </footer>
  );
}
