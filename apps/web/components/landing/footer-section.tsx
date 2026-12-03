import Link from "next/link";
import { Logo } from "@/components/landing/navigation";

const links = [
  { href: "/markets", label: "Markets" },
  { href: "/live", label: "Live" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/for-markets", label: "For markets" },
  { href: "/docs", label: "Docs" },
  { href: "/legal", label: "Legal" },
];

export function FooterSection() {
  return (
    <footer className="border-t border-border px-5 py-12">
      <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-6 text-center">
        <Logo />
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="m-0 text-sm text-muted-foreground">
          Running on Solana devnet with test USDC. No real money is used.
        </p>
      </div>
    </footer>
  );
}
