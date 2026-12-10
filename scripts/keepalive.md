# Why there is no keep-alive any more

Render gives a workspace 750 free instance hours a month, shared by every free
service in it. Pinging five free services every 10 to 14 minutes kept all five
awake around the clock, which is about 120 hours a day, so the month's hours
ran out after about six days and Render suspended every free service
(December 10, 2026).

The backend now runs as one service (`huginn-relayer`, started with
`npm run start:combined --workspace=@huginn/relayer`) on a paid instance, which
never sleeps and needs no pings. Its health check is
`https://huginn-relayer.onrender.com/health`.

Do not add pings for free services. A free service that is pinged around the
clock uses 744 of the workspace's 750 hours by itself.
