"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const userLinks = [
  { name: "Overview", href: "/dashboard" },
  { name: "Portfolio", href: "/portfolio" },
  { name: "Chats", href: "/chats" },
  { name: "Wallet", href: "/wallet" },
];

export function UserNavigation() {
  const pathname = usePathname();

  return (
    <nav
      className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3"
      aria-label="Your Huginn"
    >
      <ul className="flex flex-wrap gap-1">
        {userLinks.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium ${
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"
                }`}
                aria-current={active ? "page" : undefined}
              >
                {link.name}
              </Link>
            </li>
          );
        })}
      </ul>
      <label className="flex items-center gap-2 px-2 text-xs text-muted-foreground">
        Market
        <select
          disabled
          aria-label="Active market"
          className="h-10 rounded-xl border border-input bg-background px-3 text-foreground disabled:cursor-not-allowed disabled:opacity-70"
        >
          <option>No connected markets</option>
        </select>
      </label>
    </nav>
  );
}
