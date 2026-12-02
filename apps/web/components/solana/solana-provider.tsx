"use client";

import type { ReactNode } from "react";
import { ClientProvider } from "@solana/react";
import { solanaClient } from "@/lib/solana-client";

export function SolanaProvider({ children }: { children: ReactNode }) {
  return <ClientProvider client={solanaClient}>{children}</ClientProvider>;
}
