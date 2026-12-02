import Link from "next/link";

const navItems = [
  { href: "/markets", label: "Markets" },
  { href: "/playground", label: "Playground" },
  { href: "/for-markets", label: "For markets" },
  { href: "/docs", label: "Docs" },
];

export function Navigation() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-6 py-3.5">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 text-lg font-semibold text-foreground no-underline"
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

        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center rounded-[10px] px-4 text-[15px] font-medium text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/account"
            className="inline-flex min-h-11 items-center px-3.5 text-[15px] font-medium text-muted-foreground no-underline transition-colors hover:text-foreground"
          >
            Account
          </Link>
          <Link
            href="/start"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
