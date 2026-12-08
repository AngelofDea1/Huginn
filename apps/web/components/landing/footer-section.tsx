import Link from "next/link";
import { Logo } from "@/components/landing/navigation";
import { SystemStatus } from "@/components/landing/system-status";
import { HUGINN_LINKS } from "@/lib/links";

const footerLinks = {
  Product: [
    { href: "/markets", label: "Markets" },
    { href: "/live", label: "Live" },
    { href: "/portfolio", label: "Portfolio" },
  ],
  Developers: [
    { href: "/for-markets", label: "For markets" },
    { href: "/docs", label: "Docs" },
    { href: HUGINN_LINKS.githubRepoUrl, label: "GitHub", external: true },
  ],
  Legal: [
    { href: "/legal", label: "Terms and privacy" },
  ],
};

export function FooterSection() {
  return (
    <footer className="mt-auto select-none border-t border-border">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="py-16">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
            <div className="col-span-2 md:col-span-3">
              <div className="mb-4">
                <Logo />
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Bet on football from your chat. Every bet and result lives on Solana devnet with test USDC.
              </p>
            </div>

            {Object.entries(footerLinks).map(([title, links]) => (
              <div key={title}>
                <h3 className="m-0 mb-2 text-sm font-medium text-foreground">{title}</h3>
                <ul className="m-0 list-none space-y-0 p-0">
                  {links.map((link) => (
                    <li key={link.href}>
                      {"external" in link && link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 min-w-11 items-center text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="inline-flex min-h-11 min-w-11 items-center text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-border py-6 md:flex-row">
          <p className="m-0 text-sm text-muted-foreground">
            Running on Solana devnet with test USDC. No real money is used.{" "}
            <a
              href={HUGINN_LINKS.programExplorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4 hover:text-primary/80"
            >
              View on Solana Explorer (Devnet)
            </a>
          </p>
          <SystemStatus />
        </div>
      </div>
    </footer>
  );
}
