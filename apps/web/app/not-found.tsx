import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />

      <section className="px-6 py-24 text-center">
        <div className="mx-auto flex max-w-[560px] flex-col items-center gap-5">
          <h1 className="m-0 font-heading text-5xl font-normal text-foreground">404</h1>
          <p className="m-0 text-base text-muted-foreground">
            This page could not be found.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground no-underline hover:bg-primary/90"
          >
            Back to home
          </Link>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}
