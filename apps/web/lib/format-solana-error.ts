/**
 * Translates raw `@solana/errors` / Codama / wallet errors into clean,
 * user-facing messages so `Solana error #...; Decode this error...` never appears in the UI.
 */
export function formatSolanaError(cause: unknown, fallback: string): string {
  const parts = [
    cause instanceof Error ? cause.message : "",
    cause instanceof Error && cause.cause instanceof Error ? cause.cause.message : "",
  ];
  const combined = parts.join(" ");

  if (/User rejected/i.test(combined) || /VXNlciByZWplY3RlZA/.test(combined)) {
    return "Transaction cancelled in wallet.";
  }
  if (/5663037|PositionSettled|0x178f|6031|AlreadyClaimed|0x178c/i.test(combined)) {
    return "This position was already settled and claimed.";
  }
  if (/Solana error #\d+/i.test(combined)) {
    return fallback;
  }
  if (cause instanceof Error && cause.message.trim()) {
    return cause.message;
  }
  return fallback;
}
