"use client";

import Link from "next/link";

export function FooterSection() {
  return (
    <footer className="relative border-t border-border">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">

          {/* Brand */}
          <div>
          <Link href="/" className="flex items-center gap-2 mb-3">
              <img
                src="/raven-logo-v2.jpeg"
                alt="Huginn logo"
                className="w-8 h-8 rounded-full object-cover border border-white/10"
              />
              <span className="font-semibold tracking-tight">Huginn</span>
            </Link>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              Football prediction pools for group chats. This preview does not accept funds or bets.
            </p>
          </div>

          {/* Nav links — only pages that exist */}
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Home</Link>
            <Link href="/markets" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Matches</Link>
            <Link href="/wallet" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Wallet</Link>
            <Link href="/setup" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Alert setup</Link>
            <Link href="/integrations" className="text-sm text-muted-foreground hover:text-foreground transition-colors">How it works</Link>
          </div>

        </div>

        {/* Bottom bar */}
        <div className="py-5 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            © 2026 Huginn · Product preview · Betting is not live
          </p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Terms of Service
            </Link>
            <span className="text-xs text-muted-foreground font-mono hidden sm:block">
              Built for Solana football pools
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
