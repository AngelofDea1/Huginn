import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function LivePage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />

      <section className="px-6 py-16">
        <div className="mx-auto max-w-[1120px]">
          <div className="mx-auto mb-12 flex max-w-[680px] flex-col gap-4 text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Live matches
            </h1>
            <p className="m-0 text-base text-muted-foreground">
              Real-time fixtures and live score updates from connected feeds.
            </p>
          </div>

          <div className="mx-auto max-w-[640px] rounded-2xl border border-border bg-card p-8 text-center">
            <p className="m-0 mb-6 text-sm text-muted-foreground">
              Open markets and live fixtures are available on the Markets board.
            </p>
            <Link
              href="/markets"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline hover:bg-primary/90"
            >
              Browse markets
            </Link>
          </div>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
