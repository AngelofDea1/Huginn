import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { UserNavigation } from "@/components/app/user-navigation";

const platforms = [
  {
    name: "Telegram",
    instruction: "Open a private chat with the Huginn bot and send /link to start wallet linking.",
  },
  {
    name: "Discord",
    instruction: "Use /link in a direct message or private response to start wallet linking.",
  },
  {
    name: "WhatsApp",
    instruction: "The existing WhatsApp service sends football alerts. Cross-market wallet linking is not available there.",
  },
];

export default function ChatsPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <UserNavigation />
        <section className="mb-10 max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Chats and alerts</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Link supported chats privately, then choose which markets and events to follow.
          </p>
        </section>
        <section className="grid gap-4 md:grid-cols-3" aria-label="Chat platform linking instructions">
          {platforms.map((platform) => (
            <article key={platform.name} className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold">{platform.name}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{platform.instruction}</p>
            </article>
          ))}
        </section>
        <Link
          href="/setup"
          className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Set alert preferences
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <FooterSection />
    </main>
  );
}
