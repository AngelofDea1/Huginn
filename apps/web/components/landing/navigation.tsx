import Link from "next/link";
import { WalletConnectButton } from "@/components/solana/wallet-connect-button";

const navItems = [
  { href: "/markets", label: "Markets" },
  { href: "/account", label: "Profile" },
  { href: "/for-markets", label: "For Markets" },
  { href: "/docs", label: "Docs" },
];

export function Navigation() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-6 py-3.5">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-2.5 text-lg font-semibold text-foreground no-underline"
        >
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="8" className="fill-primary" />
            <path
              d="M6 19 L14 7 L22 19 L16.5 15.5 L14 20 L11.5 15.5 Z"
              className="fill-primary-foreground"
            />
          </svg>
          <span className="font-heading text-[19px] font-normal tracking-normal text-foreground">
            Huginn
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-10 items-center rounded-[10px] px-4 text-[15px] font-medium text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <WalletConnectButton />
        </div>
      </div>
    </header>
  );
}
