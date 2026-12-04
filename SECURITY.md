# Security Policy

## Reporting a Vulnerability
Do not open public issues for security vulnerabilities. Contact the maintainers directly.

## Secret Management
- Never commit `.env`, `session*`, `auth_info*`, `creds*`, or `*-keypair.json` files.
- All production secrets (`ADMIN_SECRET`, `PUSH_SEND_SECRET`, `RESET_SECRET`, `API_FOOTBALL_API_KEY`, `HUGINN_SESSION_SECRET`, `HUGINN_INTERNAL_API_TOKEN`) are managed via Render environment variables.
- Devnet and test USDC only; no mainnet keys or endpoints are configured.

## Protected Admin Endpoints
In `packages/adapters/whatsapp`, the following endpoints require `Authorization: Bearer <ADMIN_SECRET>` and fail closed with `503` when `ADMIN_SECRET` is unset or `401` when unauthorized:
- `GET /qr`
- `GET /api/qr-status`
- `GET /api/qr-data`
- `POST /api/relink`
- `GET /api/logs`

## Dependency Audit
Run `npm audit --omit=dev` in an online environment before release to verify production dependencies.
