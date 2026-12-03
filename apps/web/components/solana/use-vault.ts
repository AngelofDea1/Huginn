"use client";

import { useEffect, useState } from "react";
import { useClient } from "@solana/react";
import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { address } from "@solana/kit";
import {
  fetchMaybeConfig,
  fetchMaybeUserVault,
  findConfigPda,
  findUserVaultPda,
  HUGINN_PROGRAM_ADDRESS,
  type Config,
  type UserVault,
} from "@huginn/chain-client";
import type { HuginnSolanaClient } from "@/lib/solana-client";

export const VAULT_CHANGED = "huginn:vault-changed";
export const OPEN_CONNECT = "huginn:open-connect";

export function notifyVaultChanged() {
  window.dispatchEvent(new Event(VAULT_CHANGED));
}

export function openConnectDialog() {
  window.dispatchEvent(new Event(OPEN_CONNECT));
}

type VaultState = {
  config: Config | null;
  vault: UserVault | null;
  loading: boolean;
  error: string;
};

const EMPTY: VaultState = { config: null, vault: null, loading: false, error: "" };

export function useVault() {
  const client = useClient<HuginnSolanaClient>();
  const connected = useConnectedWallet(client);
  const owner = connected?.account.address ?? null;
  const [state, setState] = useState<VaultState>(EMPTY);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const refresh = () => setTick((value) => value + 1);
    window.addEventListener(VAULT_CHANGED, refresh);
    return () => window.removeEventListener(VAULT_CHANGED, refresh);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!owner) {
        setState(EMPTY);
        return;
      }
      try {
        const [configAddress] = await findConfigPda();
        const maybeConfig = await fetchMaybeConfig(client, configAddress);
        if (!maybeConfig.exists || maybeConfig.programAddress !== HUGINN_PROGRAM_ADDRESS) {
          if (active) setState({ ...EMPTY, error: "Huginn is not set up on devnet yet." });
          return;
        }
        const [vaultAddress] = await findUserVaultPda({ owner: address(owner) });
        const maybeVault = await fetchMaybeUserVault(client, vaultAddress);
        const vault =
          maybeVault.exists &&
          maybeVault.programAddress === HUGINN_PROGRAM_ADDRESS &&
          maybeVault.data.owner === owner
            ? maybeVault.data
            : null;
        if (active) setState({ config: maybeConfig.data, vault, loading: false, error: "" });
      } catch (cause) {
        if (active) {
          setState({
            ...EMPTY,
            error: cause instanceof Error ? cause.message : "Could not read your vault.",
          });
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [client, owner, tick]);

  return { ...state, owner, connected, client };
}
