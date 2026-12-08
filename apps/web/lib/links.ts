export const HUGINN_LINKS = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://www.huginnhq.xyz",
  githubRepoUrl: "https://github.com/huginn-markets/Huginn",
  programId: "L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu",
  programExplorerUrl:
    "https://explorer.solana.com/address/L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu?cluster=devnet",

  // Owner-supplied links (leave empty string "" to hide in UI until provided)
  telegramBotUrl: "",
  discordInviteUrl: "",
  technicalDemoUrl: "",
  pitchVideoUrl: "",
  settledExampleFixtureId: "",
  settledExampleClaimTxUrl: "",
} as const;
