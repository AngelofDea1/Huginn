# Security Policy

## Reporting a Vulnerability
Do not open public issues for security vulnerabilities. Contact the maintainers directly.

## Secret Management
- Never commit `.env`, `session*`, `auth_info*`, `creds*`, or `*-keypair.json` files.
- All production secrets (`ADMIN_SECRET`, `PUSH_SEND_SECRET`, `RESET_SECRET`, `API_FOOTBALL_API_KEY`, `HUGINN_SESSION_SECRET`, `HUGINN_INTERNAL_API_TOKEN`) are managed via Render environment variables.
- Devnet and test USDC only; no mainnet keys or endpoints are configured.

## Protected Admin Endpoints
## Admin and internal endpoints

Internal endpoints require `Authorization: Bearer <HUGINN_INTERNAL_API_TOKEN>` and fail closed when unconfigured or unauthorized.
- `GET /qr`
- `GET /api/qr-status`
- `GET /api/qr-data`
- `POST /api/relink`
- `GET /api/logs`

## Dependency Audit
Run `npm audit --omit=dev` in an online environment before release to verify production dependencies.
