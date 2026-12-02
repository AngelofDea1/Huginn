"use client";

import { useState, type FormEvent } from "react";

const capabilities = [
  "Market list",
  "Quote",
  "Unsigned transaction",
  "Wallet positions",
  "Result events",
];

type ConnectorDraft = {
  marketName: string;
  connectorUrl: string;
  capabilities: string[];
};

export function ConnectorWizard({ initialMarket }: { initialMarket: string }) {
  const [step, setStep] = useState(0);
  const [marketName, setMarketName] = useState(initialMarket);
  const [connectorUrl, setConnectorUrl] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ConnectorDraft | null>(null);

  function continueToChecklist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!marketName.trim()) {
      setError("Enter a market name.");
      return;
    }

    try {
      const url = new URL(connectorUrl);
      if (url.protocol !== "https:" || url.username || url.password) {
        setError("Use a public HTTPS connector URL.");
        return;
      }
    } catch {
      setError("Enter a valid HTTPS connector URL.");
      return;
    }

    setStep(1);
  }

  function toggleCapability(capability: string) {
    setError("");
    setSelected((current) =>
      current.includes(capability)
        ? current.filter((item) => item !== capability)
        : [...current, capability],
    );
    setDraft(null);
  }

  function createDraft() {
    if (selected.length === 0) {
      setError("Select at least one connector capability.");
      return;
    }

    setError("");
    setDraft({
      marketName: marketName.trim(),
      connectorUrl: connectorUrl.trim(),
      capabilities: selected,
    });
    setStep(2);
  }

  return (
    <section className="mx-auto max-w-3xl rounded-3xl border border-border bg-card p-6 sm:p-8" aria-label="Partner connector draft">
      <ol className="mb-8 flex flex-wrap gap-2 text-sm" aria-label="Connector draft steps">
        {["Market details", "Capabilities", "Draft preview"].map((label, index) => (
          <li
            key={label}
            aria-current={step === index ? "step" : undefined}
            className={`rounded-full border px-3 py-2 ${
              step === index ? "border-primary text-foreground" : "border-border text-muted-foreground"
            }`}
          >
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form onSubmit={continueToChecklist} className="space-y-5">
          <div>
            <label htmlFor="market-name" className="mb-2 block text-sm font-semibold">Market name</label>
            <input
              id="market-name"
              value={marketName}
              onChange={(event) => {
                setMarketName(event.target.value);
                setDraft(null);
              }}
              maxLength={80}
              required
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label htmlFor="connector-url" className="mb-2 block text-sm font-semibold">Connector base URL</label>
            <input
              id="connector-url"
              type="url"
              value={connectorUrl}
              onChange={(event) => {
                setConnectorUrl(event.target.value);
                setDraft(null);
              }}
              placeholder="https://market.example"
              required
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Continue
          </button>
        </form>
      )}

      {step === 1 && (
        <div>
          <h2 className="text-xl font-semibold">Connector capabilities</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Select the interfaces your market plans to provide. This checklist does not make network requests or verify endpoints.
          </p>
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
          <fieldset className="mt-5 space-y-3">
            <legend className="sr-only">Available connector interfaces</legend>
            {capabilities.map((capability) => (
              <label key={capability} className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-4 text-sm">
                <input
                  type="checkbox"
                  checked={selected.includes(capability)}
                  onChange={() => toggleCapability(capability)}
                  className="h-4 w-4 accent-primary"
                />
                {capability}
              </label>
            ))}
          </fieldset>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-secondary"
            >
              Back
            </button>
            <button
              type="button"
              onClick={createDraft}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Create local draft
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2 className="text-xl font-semibold">Draft preview</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This draft exists only in this page. It has not been submitted, saved, or checked against your connector.
          </p>
          {draft && (
            <pre className="mt-5 max-h-80 overflow-auto rounded-2xl border border-border bg-background p-4 text-xs leading-relaxed text-foreground">
              {JSON.stringify(draft, null, 2)}
            </pre>
          )}
          <button
            type="button"
            onClick={() => setStep(1)}
            className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-secondary"
          >
            Edit capabilities
          </button>
        </div>
      )}
    </section>
  );
}
