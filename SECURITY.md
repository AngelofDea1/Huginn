# Security Policy

## Reporting a Vulnerability
Do not open public issues for security vulnerabilities. Contact the maintainers at `SECURITY_CONTACT_EMAIL` _(Needs owner input)_.

## Scope
Huginn is an unaudited devnet prototype using test USDC. Do not deploy with real funds or mainnet keys.

## Secret Management
- Never commit `.env`, `session*`, `auth_info*`, `creds*`, or `*-keypair.json` files.
- All production secrets (`FOOTBALL_DATA_API_KEY`, `HUGINN_PROFILE_SESSION_SECRET`, `HUGINN_INTERNAL_API_TOKEN`, `UPSTASH_REDIS_REST_TOKEN`, `TELEGRAM_BOT_TOKEN`, `DISCORD_BOT_TOKEN`) are managed via Render environment variables.
- Devnet and test USDC only; no mainnet keys or endpoints are configured.

## Admin and Internal Endpoints

Internal endpoints require `Authorization: Bearer <HUGINN_INTERNAL_API_TOKEN>` and fail closed when unconfigured or unauthorized:
- `POST /api/huginn/profile` (and chat-adapter profile lookups)
- `POST /bet` and `POST /claim` on `huginn-relayer`

## Dependency Audit
Run `npm audit --omit=dev` in an online environment before release to verify production dependencies.
