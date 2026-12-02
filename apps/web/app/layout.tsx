import React from "react"
import type { Metadata } from 'next'
import { GeistPixelLine } from 'geist/font/pixel'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Huginn · Football pools in chat',
  description: 'Preview Huginn, a Solana football prediction pool designed for group chats.',
  generator: 'v0.app',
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

import { PushNotifications, IOSInstallBanner } from "@/components/push-notifications"
import { SolanaProvider } from "@/components/solana/solana-provider"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark" style={{ colorScheme: "dark" }}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="manifest" href="/manifest.json" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&family=JetBrains+Mono:wght@100..800&family=Tourney:wght@600;800&display=swap" rel="stylesheet" />
      </head>
      <body className={`font-sans antialiased ${GeistPixelLine.variable}`}>
        <SolanaProvider>
          {children}
          <IOSInstallBanner />
          <PushNotifications />
          <Analytics />
        </SolanaProvider>
      </body>
    </html>
  )
}
