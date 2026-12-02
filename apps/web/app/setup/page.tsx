import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { SetupWizard } from "@/components/onboarding/setup-wizard";
import { UserNavigation } from "@/components/app/user-navigation";

export default function SetupPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <UserNavigation />
        <div className="mb-10 max-w-3xl">
          <h1 className="mb-4 text-4xl font-semibold tracking-tight lg:text-6xl">Personalize Huginn.</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Choose the chats, markets, and events you want to follow. These preferences do not connect a market or place a bet.
          </p>
        </div>
        <SetupWizard />
      </div>
      <FooterSection />
    </main>
  );
}
