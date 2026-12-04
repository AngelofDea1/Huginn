import { ProfileServiceError } from "./huginn-profile";

export function profileApiError(error: unknown, operation: string) {
  if (error instanceof ProfileServiceError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "cache-control": "no-store" } },
    );
  }

  console.error(`Huginn ${operation} failed:`, error instanceof Error ? error.name : "UnknownError");
  return Response.json(
    { error: "The profile service is temporarily unavailable." },
    { status: 500, headers: { "cache-control": "no-store" } },
  );
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ProfileServiceError(400, "Invalid JSON request.");
  }
}

export function sessionCookieHeader(session: { value: string; maxAge: number }) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [
    `huginn_session=${encodeURIComponent(session.value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${session.maxAge}`,
  ].join("; ") + secure;
}
