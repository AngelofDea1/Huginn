import React from "react";
import type { Metadata } from "next";
import { GeistPixelLine } from "geist/font/pixel";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: 'Huginn · Prediction markets in chat',
  description: 'Connect prediction markets to the chat communities where people follow them.',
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
      <body className={`font-sans antialiased ${GeistPixelLine.variable}`}>
        <SolanaProvider>
          {children}
          <Analytics />
        </SolanaProvider>
      </body>
    </html>
  )
}
