import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { WalletVault } from "@/components/solana/wallet-vault";
import { WalletIdentityFlow } from "@/components/solana/wallet-identity-flow";

export default function AccountPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />
      <section className="px-6 py-16">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-10">
          <div className="mx-auto max-w-[680px] text-center">
            <h1 className="m-0 font-heading text-4xl font-normal text-foreground sm:text-5xl">
              Profile &amp; Vault
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              Connect your Solana wallet in the top right, link your Discord and Telegram accounts, and manage your USDC vault and capped chat key.
            </p>
          </div>
          <WalletIdentityFlow />
          <WalletVault />
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
