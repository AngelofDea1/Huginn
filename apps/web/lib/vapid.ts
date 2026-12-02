/**
 * Lazy VAPID key generation.
 * Keys are generated once per server process and re-used across all requests.
 * In production set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY env vars so keys
 * survive server restarts (otherwise subscribers need to re-subscribe).
 */
import webpush from "web-push";

let initialised = false;
let publicKey: string | undefined;

export function ensureVapid() {
  if (initialised) return;

  const configuredPublicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const mail = process.env.VAPID_EMAIL || "mailto:admin@huginn.app";

  if (configuredPublicKey && privateKey) {
    publicKey = configuredPublicKey;
    webpush.setVapidDetails(mail, configuredPublicKey, privateKey);
  } else if (configuredPublicKey || privateKey || process.env.NODE_ENV === "production") {
    throw new Error("Set both VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY before enabling web push");
  } else {
    const keys = webpush.generateVAPIDKeys();
    webpush.setVapidDetails(mail, keys.publicKey, keys.privateKey);
    publicKey = keys.publicKey;
    console.warn("[Huginn] Generated temporary development VAPID keys. They will not survive a restart.");
  }
  initialised = true;
}

export function getPublicKey() {
  ensureVapid();
  if (!publicKey) throw new Error("VAPID public key is unavailable");
  return publicKey;
}
