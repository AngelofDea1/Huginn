# Huginn Project Blueprint & Technical Reference Manual

Use this file to guide developers and understand how the Huginn ecosystem is structured, maintained, and operated.

---

## 1. Project Vision & Origins

### The Lore: Why "Huginn"?
In Norse mythology, Huginn (meaning "thought") is one of the god Odin's two ravens. Every day, Huginn flies across the entire world (Midgard) to gather information, returning to sit on Odin's shoulder and whisper the news of the world into his ears. 

Our project takes this ancient myth and brings it into the modern digital era. Just as the mythical raven flew across the world to bring Odin the latest news, Huginn constantly scours real-time data streams and whispers the most critical, up-to-the-second football updates directly into the ears of fans right in their WhatsApp chats.

### How Huginn Works
At its core, Huginn is an autonomous, dual-interface fan experience designed to bring the stadium atmosphere directly to the user's phone. 

1. **Data Ingestion (The Eyes):** Huginn constantly polls real-time match telemetry using the TxLINE API. It watches for goals, red cards, halftime whistles, and shifting betting odds with zero latency.
2. **AI Processing (The Brain):** Instead of sending dry, robotic updates, Huginn passes the event data into a high-speed Groq LLM. The AI processes the context and generates dynamic, hyper-personalized commentary based on the vibe of the group chat (hype, tactical, funny, or balanced).
3. **Delivery (The Voice):** Huginn delivers these updates in two ways. First, natively through WhatsApp by generating text commentary and lifelike Audio Voice Notes via ElevenLabs TTS, dropping them directly into active group chats. Second, by synchronizing seamlessly with a Next.js web dashboard where users can view live scoreboards and chat lobbies that mirror the bot's updates.

### Strategic Platform Choice: Why WhatsApp?
We specifically chose WhatsApp as the primary delivery mechanism because of its massive, global user base, particularly among football fans who already use it as their primary hub for matchday conversations. 

By meeting users where they already are, we remove the friction of downloading a new application. More importantly, WhatsApp serves as the perfect onboarding vehicle for Web3. By providing immense value to non-crypto native sports fans through AI commentary and live updates, we establish trust. Once that ecosystem is established, Huginn is perfectly positioned to smoothly onboard these everyday users into the Solana ecosystem and broader crypto space, such as via seamless wallet creation for betting, sweepstakes, or digital collectibles directly within the chat interface.

### What Can Be Achieved With Huginn
Huginn completely revolutionizes how communities engage with live sports:

* **Hyper-Personalized Fan Communities:** Group chats are no longer just for talking about the game; the game actually interacts with the chat. 
* **Frictionless Onboarding to Solana:** Using a familiar interface like WhatsApp introduces traditional sports fans to decentralized finance and Web3 without overwhelming them.
* **Instantaneous Insight:** By combining TxLINE's ultra-fast data with Groq's low-latency inference, fans know what happened on the pitch before the TV broadcast even catches up.
* **Scalable Engagement:** Huginn can manage thousands of group chats simultaneously, creating a massively scalable sports companion that bridges the gap between traditional sports fandom and Web3 innovation.

---

## 2. System Architecture Overview

Huginn is split into two primary components:
1. **The Backend Bot Server (`bot`)**: A Node.js server that runs the WhatsApp client integration (via Baileys), processes real-time match telemetry from the TxLINE API, generates AI commentary using the Groq API, and coordinates web-push subscriptions.
2. **The Web Frontend (`frontend`)**: A Next.js Web PWA providing a responsive dashboard, live scoreboard, and interactive chat lobby matching the WhatsApp bot's capabilities.

```mermaid
graph TD
    TxLINE[TxLINE API] -->|Match Telemetry| Poller[Match Poller / 5s Cron]
    Poller -->|Raw Events| AI[AI Engine / Groq]
    AI -->|Custom Commentary| WA[WhatsApp Gateway / Baileys]
    AI -->|Custom Commentary| Push[PWA Web Push]
    
    WebLobby[Web PWA Chat Lobby] -->|Proxy API| BotServer[Bot Express Server]
    BotServer -->|Store Subscription / State| Redis[(Upstash Redis)]
```

---

## 3. Directory Structure

### 📂 [wcbot 2](file:///Users/1030G2/Documents/Huginn/wcbot%202) (Backend & WhatsApp Bot)
*   [package.json](file:///Users/1030G2/Documents/Huginn/wcbot%202/package.json) - Express, Baileys, Upstash Redis, and Web-Push dependencies.
*   [src/index.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/index.js) - App entry point, Express routing, auth persistence export, and cron job scheduling.
*   [src/handlers/chat.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/handlers/chat.js) - Handles browser mock chat API, mirroring WhatsApp commands for web users.
*   [src/handlers/webhook.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/handlers/webhook.js) - Routes WhatsApp commands (`/follow`, `/live`, `/schedule`, `/style`, `/stats`, `/sweepstake`).
*   [src/handlers/sweepstake.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/handlers/sweepstake.js) - Manages group-based sweepstake signups and draws.
*   [src/services/matchPoller.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/services/matchPoller.js) - Telemetry poller running every **5 seconds** to detect match events (goals, red cards, HT/FT).
*   [src/services/scheduler.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/services/scheduler.js) - Scheduled cron checking for upcoming matches to send **30-minute pre-match bulletins** with odds.
*   [src/services/txline.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/services/txline.js) - Client wrapper for the TxLINE API.
*   [src/services/ai.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/services/ai.js) - Groq integration generating AI commentary matching user-selected styles.
*   [src/services/pushNotify.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/services/pushNotify.js) - Web-push broker for browser push notifications.
*   [src/utils/db.js](file:///Users/1030G2/Documents/Huginn/wcbot%202/src/utils/db.js) - Upstash Redis integration for stateless data persistence (subscribers, followed teams).
*   [demo_live.mjs](file:///Users/1030G2/Documents/Huginn/wcbot%202/demo_live.mjs) - Real-time, wall-clock match simulator used to test and demo the entire system offline.

### 📂 [huginn-website-build (1)](file:///Users/1030G2/Documents/Huginn/huginn-website-build%20%281%29) (Next.js Frontend & PWA)
*   `app/live-chat/page.tsx` - Main PWA layout, live scoreboard panel, and interactive chat interface.
*   `app/api/chat/route.ts` - Edge API proxy route sending chat requests to the bot server.
*   `app/api/live/route.ts` - Edge API proxy route fetching live scoreboards from the bot server.
*   `app/api/push/subscribe/route.ts` - Edge API proxy registering push notification tokens.

---

## 4. Database Schema & State Sync (`src/utils/db.js` & `src/utils/store.js`)

To enable seamless deployments on serverless hosting like Render, Huginn uses **Upstash Redis** for persistence, making the server completely stateless.

*   `sub:{sessionId}` - Stores web push configurations and user-followed teams.
*   `team:{teamName}:subscribers` - Redis set mapping specific teams to subscribed session IDs for fast fan-out push notifications.
*   `wagroup:{groupId}` - Persists registered WhatsApp group configurations.
*   `matchscore:{matchId}` - Tracks the last seen score, cards, and sent notifications to prevent duplicate alerts during restarts.

---

## 5. Telemetry Processing & AI Commentary

1.  **State Polling**: The bot polls TxLINE's `/fixtures/snapshot` endpoint every 5 seconds.
2.  **Diff Validation**: When a goal, card, or match status change is detected, the event is passed to `ai.js`.
3.  **AI Style Enforcement**: Groq generates commentary based on the target group's style:
    *   `hype`: High-energy, emoji-heavy stadium announcer style.
    *   `tactical`: Analytical, formation, and manager-centric analysis.
    *   `funny`: Lighthearted jokes, banter, and references.
    *   `balanced`: Neutral, informative summary.
4.  **Formatting Rules**:
    *   Sentence-case formatting.
    *   Paragraph separation with double newlines (`\n\n`) for optimal readability on mobile screens.
    *   Opening odds included dynamically in pre-match announcements.

---

## 6. Security & Maintenance

*   **Auth Export (`/api/wa-auth-export`)**: Allows developers to export the Baileys session credentials after a single QR code scan, avoiding repeat scans after container restarts.
*   **Wipe Endpoint (`POST /api/reset-follow-state`)**: Wipes active Redis states and local memory to cleanly reset the database before new match weeks. Guarded by a secure `RESET_SECRET` bearer token.
