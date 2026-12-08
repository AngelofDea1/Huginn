import { ImageResponse } from "next/og";

export const alt = "Huginn — Bet on football from your chat";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          backgroundColor: "#0a0a0c",
          color: "#fafafa",
          fontFamily: "sans-serif",
          border: "1px solid #27272a",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#fafafa",
            }}
          >
            HUGINN
          </div>
          <div
            style={{
              fontSize: 18,
              color: "#a1a1aa",
              border: "1px solid #27272a",
              borderRadius: 9999,
              padding: "8px 18px",
            }}
          >
            Solana devnet · test USDC
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: 68,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              maxWidth: "920px",
            }}
          >
            Bet on football from your chat.
          </div>
          <div
            style={{
              fontSize: 28,
              color: "#a1a1aa",
              maxWidth: "820px",
              lineHeight: 1.4,
            }}
          >
            Non-custodial vaults, capped chat keys, and on-chain parimutuel markets in Telegram and Discord.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 20,
            color: "#71717a",
            borderTop: "1px solid #27272a",
            paddingTop: "24px",
          }}
        >
          <span>www.huginnhq.xyz</span>
          <span>Telegram · Discord · Solana</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
