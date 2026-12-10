# Running Huginn for $0

Render's free hours cannot hold Huginn: the resolver must run all day, which
alone is 744 of a workspace's 750 monthly hours. This setup uses free plans
that fit how each part works, one account per provider.

| Part | Where | Plan |
| --- | --- | --- |
| Website (`apps/web`) | Vercel project, root directory `apps/web` | Hobby (free) |
| Backend: relayer, Telegram, Discord (`api/index.ts`) | Vercel project, root directory `/` | Hobby (free) |
| Resolver | `POST /resolver/tick` on the backend, called every 5 minutes by cron-job.org | cron-job.org (free) |
| Data | Upstash Redis | Free (500K commands a month) |

Vercel Hobby allows only daily cron jobs, so the 5-minute resolver call comes
from cron-job.org. GitHub Actions is not used for this: GitHub's terms rule
out using Actions as part of a serverless application. Late resolution is
safe because the program itself refuses bets after kickoff.

## Backend project settings (Vercel)

- Root directory: `/` (uses the root `vercel.json`).
- Environment variables: everything the old huginn-relayer, huginn-telegram,
  huginn-discord and huginn-resolver services had, plus
  `CRON_SECRET` (a long random string) and `NODEJS_HELPERS=0`.
- After the first deploy:
  - Telegram: `TELEGRAM_WEBHOOK_URL=https://<backend>/telegram/webhook npm run set-webhook --workspace @huginn/telegram-adapter`
  - Discord: Interactions Endpoint URL = `https://<backend>/discord/interactions`,
    then `npm run register-commands --workspace @huginn/discord-adapter`.
  - cron-job.org: `POST https://<backend>/resolver/tick` every 5 minutes with
    header `Authorization: Bearer <CRON_SECRET>`.

## Website project settings (Vercel)

- Root directory: `apps/web`, framework Next.js.
- Environment variables from the old huginn-web service, with `RELAYER_URL`,
  `RESOLVER_URL` and the bots' `HUGINN_PROFILE_API_URL` pointing at the new
  addresses.
- Point huginnhq.xyz at the website project.

Do not point any uptime monitor at these: serverless functions need no
keep-alive.
