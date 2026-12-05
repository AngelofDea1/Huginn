import React from "react";
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { GeistPixelLine } from "geist/font/pixel";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://huginn.markets";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Huginn · Prediction markets in chat",
    template: "%s · Huginn",
  },
  description:
    "Connect prediction markets to the chat communities where people follow them. Trade on Solana and Polymarket directly from Discord, Telegram, and the web.",
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Huginn",
    title: "Huginn · Prediction markets in chat",
    description:
      "Connect prediction markets to the chat communities where people follow them.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Huginn · Prediction markets in chat",
    description:
      "Connect prediction markets to the chat communities where people follow them.",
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
      <body className={`${inter.variable} ${jetbrainsMono.variable} ${GeistPixelLine.variable} font-sans antialiased`}>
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
                "Connect prediction markets to the chat communities where people follow them.",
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
