import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { Portfolio } from "@/components/portfolio/portfolio";

export const metadata = {
  title: "Portfolio & Chat Vault",
  description: "Manage your non-custodial vault, delegated chat keys, spending caps, and open bets on Solana devnet.",
  alternates: { canonical: "/portfolio/" },
};

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab = tab === "bets" || tab === "chats" ? tab : "vault";

  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <Navigation />
      <section className="px-5 py-14">
        <div className="mx-auto mb-8 max-w-[640px] text-center">
          <h1 className="m-0 font-heading text-4xl font-normal sm:text-5xl">Portfolio</h1>
        </div>
        <Portfolio initialTab={initialTab} />
      </section>
      <FooterSection />
    </main>
  );
}
