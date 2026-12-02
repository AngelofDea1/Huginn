import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { WalletIdentityFlow } from "@/components/solana/wallet-identity-flow";

export default async function LinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const validToken = typeof token === "string" && /^[A-Za-z0-9_-]{40,64}$/.test(token) ? token : undefined;

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-4xl px-6 pb-20 pt-36 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <p className="mb-3 text-sm font-medium text-primary">Wallet link</p>
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-5xl">
            Connect your chat to your wallet.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Review the message in your wallet and sign only if you started this link from your own Huginn chat.
          </p>
        </div>
        {validToken ? (
          <WalletIdentityFlow token={validToken} />
        ) : (
          <section className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <p className="text-sm text-muted-foreground">
              This link is missing or invalid. Return to your Huginn chat and request a new one.
            </p>
            <Link href="/wallet" className="mt-5 inline-flex text-sm font-medium underline underline-offset-4">
              Open wallet setup
            </Link>
          </section>
        )}
      </div>
      <FooterSection />
    </main>
  );
}
