export const HUGINN_LINKS = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://www.huginnhq.xyz",
  githubRepoUrl: "https://github.com/huginn-markets/Huginn",
  programId: "L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu",
  programExplorerUrl:
    "https://explorer.solana.com/address/L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu?cluster=devnet",

  // Owner-supplied links (leave empty string "" to hide in UI until provided)
  telegramBotUrl: "https://t.me/huginnHQ_bot",
  discordInviteUrl:
    "https://discord.com/oauth2/authorize?client_id=1577645747535482890&permissions=0&integration_type=0&scope=bot+applications.commands",
  technicalDemoUrl: "https://youtu.be/SCq_tfqSSgQ",
  pitchVideoUrl: "https://youtu.be/QRWKfz3oYds",
  settledExampleFixtureId: "558812",
  settledExampleClaimTxUrl:
    "https://explorer.solana.com/tx/4AXELXVdTJ4qv87D5EktHEHVGP1poSqV8DJTzD2zg4K9LhGdPuYs7yToPHJ6dEVJwgP9o5b2v5CEPFQGKPaxKGj5?cluster=devnet",
  xOfficialPostUrl: "https://x.com/HuginnHQ/status/2129809456930107832",
  xBuilderPostUrl: "https://x.com/heisastaX/status/2129814496927457320",
} as const;
