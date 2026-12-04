import Link from "next/link";
import { VerifyStatusBanner } from "@/components/markets/verify-status-banner";
import { notFound } from "next/navigation";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { OUTCOME_LABELS, STATUS_LABELS, getMarketProof } from "@/lib/market-proof";
import { formatUsdcAmount } from "@/lib/huginn-chain";

export const dynamic = "force-dynamic";

function time(seconds: number) {
  if (!seconds) return "Not yet";
  return new Date(seconds * 1000).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }) + " UTC";
}

function explorer(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

function txLink(value: unknown) {
  return typeof value === "string" && value.length > 40
    ? `https://explorer.solana.com/tx/${value}?cluster=devnet`
    : null;
}

type SourceRow = { provider: string; score: string };

function sourceRows(evidence: Record<string, unknown> | null): SourceRow[] {
  if (!evidence) return [];
  const raw = evidence.sources ?? evidence.results ?? evidence.providers;
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Object.entries(raw as Record<string, unknown>).map(([provider, value]) => ({
          provider,
          ...(typeof value === "object" && value ? value : { score: value }),
        }))
      : [];
  return list
    .map((item) => {
      const row = item as Record<string, unknown>;
      const home = row.homeScore ?? row.home_score ?? row.home;
      const away = row.awayScore ?? row.away_score ?? row.away;
      const score =
        typeof row.score === "string"
          ? row.score
          : typeof home === "number" && typeof away === "number"
            ? `${home} to ${away}`
            : "";
      const provider = String(row.provider ?? row.source ?? row.name ?? "");
      return provider ? { provider, score: score || "Reported" } : null;
    })
    .filter((row): row is SourceRow => row !== null);
}

export default async function VerifyPage({ params }: { params: Promise<{ fixtureId: string }> }) {
  const { fixtureId } = await params;
  const proof = await getMarketProof(fixtureId);
  if (!proof) notFound();

  const title = proof.home && proof.away ? `${proof.home} vs ${proof.away}` : `Fixture ${proof.fixtureId}`;
  const sources = sourceRows(proof.evidence);
  const settled = proof.status === 2 || proof.status === 3;
  const signatures = proof.evidence
    ? (["proposeTx", "finalizeTx"] as const)
        .map((key) => ({ key, href: txLink(proof.evidence?.[key]) }))
        .filter((item): item is { key: (typeof item)["key"]; href: string } => item.href !== null)
    : [];
  const labels: Record<string, string> = {
    proposeTx: "Result proposal transaction",
    finalizeTx: "Finalize transaction",
  };

  const rows: Array<{ label: string; value: string }> = [
    { label: "Status", value: STATUS_LABELS[proof.status] ?? "Unknown" },
    { label: "Kickoff", value: time(proof.kickoffAt) },
    {
      label: "Reported result",
      value: settled ? (OUTCOME_LABELS[proof.outcome] ?? "Unknown") : "Not proposed yet",
    },
    { label: "Result proposed at", value: time(proof.proposedAt) },
    { label: "Dispute window ends", value: time(proof.disputeDeadline) },
    {
      label: "Pools (home, draw, away)",
      value: proof.pools.map((pool) => formatUsdcAmount(pool)).join(" / ") + " test USDC",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-hidden">
      <Navigation />
      <div className="mx-auto flex max-w-[720px] flex-col gap-8 px-5 pb-20 pt-16 sm:pt-24">
        <header className="flex flex-col items-center gap-3 text-center">
          <h1 className="m-0 font-heading text-3xl font-normal sm:text-4xl">{title}</h1>
          <p className="m-0 max-w-[520px] text-base leading-relaxed text-muted-foreground">
            What Huginn recorded on Solana for this match, and where the result came from.
          </p>
        </header>

        <VerifyStatusBanner
          status={proof.status}
          disputeDeadlineSec={proof.disputeDeadline ?? null}
          disputeEndLabel={
            proof.disputeDeadline
              ? new Date(proof.disputeDeadline * 1000).toUTCString()
              : "Not yet"
          }
        />

        <section aria-label="On-chain record" className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <dl className="m-0 grid gap-4">
            {rows.map((row) => (
              <div key={row.label} className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-6">
                <dt className="text-sm text-muted-foreground">{row.label}</dt>
                <dd className="m-0 text-sm text-foreground sm:text-right">{row.value}</dd>
              </div>
            ))}
          </dl>
          <a
            href={explorer(proof.address)}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
          >
            View market account on Solana Explorer
          </a>
        </section>

        <section aria-label="Result sources" className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <h2 className="m-0 mb-4 font-heading text-xl font-normal">Result sources</h2>
          {sources.length > 0 ? (
            <ul className="m-0 grid list-none gap-3 p-0">
              {sources.map((source) => (
                <li key={source.provider} className="flex justify-between gap-4 text-sm">
                  <span className="text-muted-foreground">{source.provider}</span>
                  <span className="text-foreground">{source.score}</span>
                </li>
              ))}
            </ul>
          ) : proof.pendingNote ? (
            <p className="m-0 text-sm text-muted-foreground">
              Waiting for a second source to confirm. Huginn does not settle on one source.
            </p>
          ) : (
            <p className="m-0 text-sm text-muted-foreground">
              No result has been recorded yet. Huginn settles only when two independent sources agree on the final score.
            </p>
          )}
          {signatures.length > 0 && (
            <ul className="m-0 mt-5 grid list-none gap-1 p-0">
              {signatures.map((item) => (
                <li key={item.key}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
                  >
                    {labels[item.key]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="m-0 text-center text-sm leading-relaxed text-muted-foreground">
          The resolver is a trusted service, not trustless. Its result and evidence are public, and there is a dispute window before payouts.
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/markets"
            className="inline-flex h-12 items-center justify-center rounded-xl border border-border px-7 text-base font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
          >
            Back to markets
          </Link>
          <Link
            href="/portfolio"
            className="inline-flex h-12 items-center justify-center rounded-xl border border-border px-7 text-base font-semibold text-foreground no-underline transition-colors hover:bg-secondary"
          >
            Back to portfolio
          </Link>
        </div>
      </div>
      <FooterSection />
    </main>
  );
}
