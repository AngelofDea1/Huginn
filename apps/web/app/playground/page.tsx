import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { ChatPlayground } from "@/components/playground/chat-playground";

export default function PlaygroundPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-36 lg:px-8">
        <section className="mx-auto mb-10 max-w-3xl text-center">
          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Try Huginn in a chat.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            See how market context stays visible across a conversation. This local demo does not connect to a market, wallet, or chat platform.
          </p>
        </section>
        <ChatPlayground />
      </div>
      <FooterSection />
    </main>
  );
}
