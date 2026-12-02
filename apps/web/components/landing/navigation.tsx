"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const navLinks = [
  { name: "Home", href: "/" },
  { name: "Markets", href: "/markets" },
  { name: "Playground", href: "/playground" },
  { name: "For markets", href: "/integrations" },
  { name: "Docs", href: "/docs" },
  { name: "Dashboard", href: "/dashboard" },
];

export function Navigation() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  function isActive(href: string) {
    return href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <nav
      className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-6xl -translate-x-1/2"
      aria-label="Main navigation"
    >
      <div className="flex items-center justify-between gap-3 rounded-full border border-border bg-background/95 p-2 shadow-lg backdrop-blur">
        <Link href="/" className="flex h-10 shrink-0 items-center gap-2 rounded-full px-3" aria-label="Huginn home">
          <Image
            src="/raven-logo-v2.jpeg"
            alt=""
            width={28}
            height={28}
            className="rounded-full object-cover"
          />
          <span className="font-heading text-base">Huginn</span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  {link.name}
                </Link>
              </li>
            );
          })}
        </ul>

        <Link
          href="/wallet"
          className="hidden min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold transition-colors hover:bg-secondary sm:inline-flex"
        >
          Wallet
        </Link>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          />
          <div
            id="mobile-navigation"
            className="absolute right-0 top-14 z-50 w-full rounded-2xl border border-border bg-background p-3 shadow-xl md:hidden"
          >
            <ul className="grid gap-1">
              {navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`flex min-h-11 items-center rounded-xl px-4 text-sm font-medium ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                    >
                      {link.name}
                    </Link>
                  </li>
                );
              })}
              <li>
                <Link
                  href="/wallet"
                  className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-secondary"
                  onClick={() => setMobileOpen(false)}
                >
                  Wallet
                </Link>
              </li>
            </ul>
          </div>
        </>
      )}
    </nav>
  );
}
