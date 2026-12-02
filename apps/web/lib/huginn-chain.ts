import {
  address,
  getAddressEncoder,
  getProgramDerivedAddress,
  type Address,
} from "@solana/kit";

const USDC_BASE_UNITS = BigInt("1000000");

export const TOKEN_PROGRAM_ADDRESS = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ASSOCIATED_TOKEN_PROGRAM_ADDRESS = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

export async function findAssociatedTokenAddress(owner: Address, mint: Address) {
  const [associatedTokenAddress] = await getProgramDerivedAddress({
    programAddress: ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
    seeds: [
      getAddressEncoder().encode(owner),
      getAddressEncoder().encode(TOKEN_PROGRAM_ADDRESS),
      getAddressEncoder().encode(mint),
    ],
  });
  return associatedTokenAddress;
}

export function parseUsdcAmount(value: string): bigint | null {
  const match = /^(0|[1-9]\d{0,8})(?:\.(\d{1,6}))?$/.exec(value);
  if (!match) return null;
  const amount = BigInt(match[1]) * USDC_BASE_UNITS + BigInt((match[2] ?? "").padEnd(6, "0"));
  return amount > BigInt(0) ? amount : null;
}

export function formatUsdcAmount(amount: bigint | string) {
  const raw = typeof amount === "bigint" ? amount : BigInt(amount);
  const whole = raw / USDC_BASE_UNITS;
  const fraction = String(raw % USDC_BASE_UNITS).padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : String(whole);
}
