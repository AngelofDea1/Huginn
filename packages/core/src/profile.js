function profileApiOrigin(value) {
  if (!value) throw new Error("HUGINN_PROFILE_API_URL is not configured");

  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error("HUGINN_PROFILE_API_URL must be an HTTP(S) origin without a path");
  }

  return url.origin;
}

function isValidIdentity(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function profileHeaders(token) {
  if (typeof token !== "string" || token.length < 32) {
    throw new Error("HUGINN_INTERNAL_API_TOKEN is not configured");
  }

  return {
    accept: "application/json",
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
}

async function readJsonResponse(response, operation) {
  if (!response.ok) throw new Error(`Huginn profile service ${operation} failed (HTTP ${response.status})`);
  try {
    return await response.json();
  } catch {
    throw new Error(`Huginn profile service ${operation} returned invalid JSON`);
  }
}

export async function createWalletLink(
  apiUrl,
  internalToken,
  platform,
  userId,
  fetchImpl = fetch,
) {
  if (!["telegram", "discord"].includes(platform) || !isValidIdentity(userId)) {
    throw new Error("Invalid chat identity");
  }

  const response = await fetchImpl(new URL("/api/huginn/link-challenges", profileApiOrigin(apiUrl)), {
    method: "POST",
    headers: profileHeaders(internalToken),
    body: JSON.stringify({ platform, userId }),
    signal: AbortSignal.timeout(10_000),
  });
  const payload = await readJsonResponse(response, "link");
  if (typeof payload?.url !== "string") {
    throw new Error("Huginn profile service returned an invalid link");
  }
  return payload.url;
}

export async function fetchChatProfile(
  apiUrl,
  internalToken,
  platform,
  userId,
  fetchImpl = fetch,
) {
  if (!["telegram", "discord"].includes(platform) || !isValidIdentity(userId)) {
    throw new Error("Invalid chat identity");
  }

  const url = new URL("/api/huginn/chat-profile", profileApiOrigin(apiUrl));
  url.searchParams.set("platform", platform);
  url.searchParams.set("userId", userId);

  const response = await fetchImpl(url, {
    headers: profileHeaders(internalToken),
    signal: AbortSignal.timeout(10_000),
  });
  return readJsonResponse(response, "profile lookup");
}

export async function redeemChatLinkCode(profileApiUrl, internalToken, platform, userId, code, fetchImpl = fetch) {
  const origin = profileApiOrigin(profileApiUrl);
  if (!isValidPlatform(platform)) {
    throw new Error("Unsupported chat platform.");
  }
  if (!isValidIdentity(userId)) {
    throw new Error("Invalid chat user identity.");
  }
  const response = await fetchImpl(new URL("/api/huginn/chat-link/redeem", origin), {
    method: "POST",
    headers: profileHeaders(internalToken),
    body: JSON.stringify({ platform, userId, code }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) return { ok: false, error: typeof body?.error === "string" ? body.error : "Code not accepted." };
  return { ok: true };
}
