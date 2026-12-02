import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function OperatorPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />

      <section className="px-6 py-16">
        <div className="mx-auto max-w-[760px]">
          <div className="mb-10 text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Operator console
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Manage your registered operator authority, resolver key, and market fee settings.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 text-center">
            <p className="m-0 mb-6 text-sm text-muted-foreground">
              Connect an authorized operator wallet to manage markets or request operator access.
            </p>
            <Link
              href="/for-markets"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline hover:bg-primary/90"
            >
              Request operator access
            </Link>
          </div>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
