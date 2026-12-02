"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";

type Message = {
  id: number;
  role: "user" | "huginn";
  text: string;
  market?: string;
};

const initialMessages: Message[] = [
  {
    id: 0,
    role: "huginn",
    text: "This is a local preview. Try /market or /portfolio. No message is sent and no transaction is created.",
    market: "Reference market preview",
  },
];

function getReply(command: string, activeMarket: string) {
  const normalized = command.trim();
  if (normalized === "/market") {
    return `Active market: ${activeMarket}. Market data is not connected in this preview.`;
  }
  if (normalized === "/portfolio") {
    return "Portfolio positions would be grouped by market. Connectors and wallet data are not connected in this preview.";
  }
  if (normalized.startsWith("/market ")) {
    const market = normalized.slice("/market ".length).trim().slice(0, 64);
    if (market) {
      return `Market context changed to ${market}. This is a local preview only.`;
    }
  }
  return "Try /market, /market [name], or /portfolio. This preview does not load market data.";
}

export function ChatPlayground() {
  const [platform, setPlatform] = useState("Telegram");
  const [activeMarket, setActiveMarket] = useState("Reference market preview");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(initialMessages);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;

    const marketCommand = text.startsWith("/market ");
    const nextMarket = marketCommand ? text.slice("/market ".length).trim().slice(0, 64) : "";
    const reply = getReply(text, activeMarket);

    setMessages((current) => [
      ...current,
      { id: current.length * 2 + 1, role: "user", text, market: activeMarket },
      { id: current.length * 2 + 2, role: "huginn", text: reply, market: nextMarket || activeMarket },
    ]);
    if (marketCommand && nextMarket) setActiveMarket(nextMarket);
    setInput("");
  }

  return (
    <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-border bg-card" aria-label="Chat preview">
      <header className="border-b border-border p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Active market</p>
            <h2 className="mt-1 text-lg font-semibold">{activeMarket}</h2>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Chat preview
            <select
              value={platform}
              onChange={(event) => setPlatform(event.target.value)}
              className="h-10 rounded-xl border border-input bg-background px-3 text-foreground"
              aria-label="Choose chat platform preview"
            >
              <option>Telegram</option>
              <option>Discord</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {platform} layout preview. No account is linked and nothing is sent.
        </p>
      </header>

      <div className="grid max-h-96 gap-3 overflow-y-auto p-5 sm:p-6" aria-live="polite">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-4 text-sm leading-relaxed ${
              message.role === "user"
                ? "ml-auto rounded-br-sm bg-primary/10"
                : "rounded-bl-sm border border-border bg-background"
            }`}
          >
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {message.role === "user" ? `You · ${message.market}` : `Huginn · ${message.market}`}
            </p>
            {message.text}
          </div>
        ))}
      </div>

      <form onSubmit={sendMessage} className="flex gap-2 border-t border-border p-4 sm:p-5">
        <label htmlFor="playground-message" className="sr-only">Message Huginn</label>
        <input
          id="playground-message"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Try /market or /portfolio"
          className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send
        </button>
      </form>
    </section>
  );
}
