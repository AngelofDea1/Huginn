import Image from "next/image";
import Link from "next/link";

export function FooterSection() {
  return (
    <footer className="relative border-t border-border">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <Link href="/" className="mb-3 flex items-center gap-2">
              <Image
                src="/raven-logo-v2.jpeg"
                alt=""
                width={32}
                height={32}
                className="rounded-full object-cover"
              />
              <span className="font-heading tracking-tight">Huginn</span>
            </Link>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              One chat interface for many prediction markets. Connectors are not live yet.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Home</Link>
            <Link href="/markets" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Markets</Link>
            <Link href="/playground" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Playground</Link>
            <Link href="/integrations" className="text-sm text-muted-foreground hover:text-foreground transition-colors">For markets</Link>
            <Link href="/docs" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Docs</Link>
          </div>

        </div>

        <div className="py-5 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            © 2026 Huginn. Product preview. No market connectors are live.
          </p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Terms of Service
            </Link>
            <Link href="/responsible-use" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Responsible use
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
