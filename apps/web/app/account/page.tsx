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
              Account
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Manage your vault, linked chats, chat key limits, and alert preferences.
            </p>
          </div>
          <WalletVault />
          <WalletIdentityFlow />
        </div>
      </section>
      <FooterSection />
    </main>
  );
}
