"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { WalletMenu } from "@/components/solana/wallet-menu";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const navItems = [
  { href: "/markets", label: "Markets" },
  { href: "/live", label: "Live" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/for-markets", label: "For markets" },
];

export function Logo() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-foreground no-underline" aria-label="Huginn home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/apple-icon-v2.jpeg" alt="" width={32} height={32} className="size-8 rounded-lg" />
      <span className="font-heading text-xl">Huginn</span>
    </Link>
  );
}

export function Navigation() {
  const pathname = usePathname();
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 select-none border-b border-border/50 bg-background/95 backdrop-blur-xl">
      <div className="mx-auto grid h-20 max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-6 px-6 lg:px-8">
        <Logo />

        <nav aria-label="Main" className="hidden items-center justify-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active(item.href) ? "page" : undefined}
              className={`inline-flex h-11 items-center rounded-lg px-4 text-[15px] font-medium no-underline transition-colors ${
                active(item.href) ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="col-start-3 flex items-center justify-end gap-2 md:col-start-auto">
          <WalletMenu />
          <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open menu"
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg border border-border md:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <nav aria-label="Mobile" className="mt-12 flex flex-col gap-1 px-4">
                {navItems.map((item) => (
                  <SheetClose asChild key={item.href}>
                    <Link
                      href={item.href}
                      className="flex h-12 items-center rounded-lg px-3 text-base font-medium text-foreground no-underline hover:bg-secondary"
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
