import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section className="flex min-h-[76vh] flex-col justify-center px-6 pb-20 pt-36 text-center lg:px-8">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-balance font-heading text-5xl leading-tight tracking-tight text-foreground sm:text-6xl lg:text-7xl">
          Your markets, together in chat.
        </h1>
        <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Huginn connects prediction markets to the conversations where people follow them. Keep each market clear and every wallet in its owner&apos;s control.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/markets"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Browse markets
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/integrations"
            className="inline-flex min-h-12 items-center rounded-full border border-border px-6 text-sm font-semibold transition-colors hover:bg-secondary"
          >
            For market teams
          </Link>
        </div>
      </div>
    </section>
  );
}
