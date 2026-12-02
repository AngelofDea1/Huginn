import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function LeaderboardPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-5xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mb-10 max-w-3xl">
          <p className="mb-3 text-sm font-medium text-primary">Group play</p>
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">
            Room leaderboard
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Each chat gets its own rankings. Match pools are shared across rooms.
          </p>
        </section>

        <section className="rounded-3xl border border-border bg-card p-8 sm:p-12" aria-labelledby="leaderboard-empty">
          <Users className="mb-5 h-6 w-6 text-primary" aria-hidden="true" />
          <h2 id="leaderboard-empty" className="mb-2 text-xl font-semibold">
            No settled bets yet
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            The leaderboard will use confirmed on-chain positions. This preview has no live bet data.
          </p>
          <Link
            href="/markets"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Explore a sample match
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
      <FooterSection />
    </main>
  );
}
