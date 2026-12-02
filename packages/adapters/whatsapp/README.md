# WhatsApp adapter

This package contains Huginn's existing WhatsApp match companion. Betting support is not implemented here yet; new betting commands should call the shared core and never store balances or settle markets in chat state.

From the repository root:

```sh
npm ci
npm run dev --workspace=@huginn/whatsapp-adapter
npm run test:whatsapp
```

The service needs an API-Football key and optional AI/voice credentials. The provider free tier has strict request quotas; the default polling interval is 30 minutes and is not real-time. WhatsApp device linking is a manual action; do not commit Baileys session data or provider keys.

Baileys session data is accepted only from deployment-managed secret storage (`/etc/secrets/wa_auth` or `WA_AUTH_DATA`). The service does not write session data into the repository or expose it through an HTTP endpoint. If an earlier session was committed, unlink that device and rotate it before reconnecting.

The QR page and QR APIs require `RESET_SECRET` browser Basic Auth. Relinking requires the same secret as a bearer token. Reading logs requires `LOGS_SECRET` as a bearer token. These controls fail closed when the required secret is missing.

See the root [integration setup guide](../../../INTEGRATION_SETUP.md) for the exact provider variables, where to obtain them, and which WhatsApp credentials are not used by the current adapter.

See the root [README](../../../README.md) and [architecture notes](../../../DOCUMENTATION.md) for the active product plan.
