import React from "react";
import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { GeistPixelLine } from "geist/font/pixel";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.huginnhq.xyz";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "Huginn · Bet on football from your chat",
    template: "%s · Huginn",
  },
  description:
    "Bet on football from Telegram and Discord. Markets, bets and results live on Solana devnet with test USDC.",
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Huginn",
    title: "Huginn · Bet on football from your chat",
    description:
      "Bet on football from Telegram and Discord. Markets, bets and results live on Solana devnet with test USDC.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Huginn · Bet on football from your chat",
    description:
      "Bet on football from Telegram and Discord. Markets, bets and results live on Solana devnet with test USDC.",
  },
  icons: {
    icon: [
      {
        url: '/favicon.ico',
        type: 'image/x-icon',
      },
    ],
    apple: '/apple-icon-v2.jpeg',
    shortcut: '/favicon.ico',
  },
}

import { SolanaProvider } from "@/components/solana/solana-provider"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark" style={{ colorScheme: "dark" }}>
      <body className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelLine.variable} font-sans antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "Huginn",
              url: siteUrl,
              applicationCategory: "FinanceApplication",
              operatingSystem: "Web, Discord, Telegram",
              description:
                "Bet on football from Telegram and Discord. Markets, bets and results live on Solana devnet with test USDC.",
            }),
          }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>
        <SolanaProvider>
          {children}
          <Analytics />
        </SolanaProvider>
      </body>
    </html>
  )
}
