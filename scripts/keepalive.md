# Render Keep-Alive Plan

Free Render web services spin down after 15 minutes of inactivity. To keep all five services awake for the hackathon demo, configure an external monitor (UptimeRobot or cron-job.org) to send a `GET` request every 10 minutes to each service's health endpoint:

1. `huginn-web`: `https://huginn-web-xyx1.onrender.com/api/health`
2. `huginn-telegram`: `https://huginn-telegram.onrender.com/health`
3. `huginn-discord`: `https://huginn-discord.onrender.com/health`
4. `huginn-relayer`: `https://huginn-relayer.onrender.com/health`
5. `huginn-resolver`: `https://huginn-resolver.onrender.com/health`

Daily market seeding (`scripts/devnet/seed-markets.ts`) is configured as a Render `cron` job in `render.yaml` so it runs independently of web service sleep state.
