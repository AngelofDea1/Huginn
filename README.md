# Huginn

> An autonomous, dual-interface fan experience powered by real-time telemetry and generative AI.

## The Vision
In Norse mythology, Huginn (meaning "thought") is one of Odin's ravens, flying across the world to gather information and bring it back to him. We bring this myth into the modern digital era. Huginn scours real-time match data streams and delivers the most critical, up-to-the-second football updates directly to fans right in their WhatsApp chats.

By operating primarily within WhatsApp, Huginn removes onboarding friction for traditional sports fans. Once engaged with hyper-personalized AI commentary and live updates, these fans are perfectly positioned for seamless onboarding into the Solana ecosystem and broader Web3 applications (such as in-chat wallet creation for digital collectibles and sweepstakes).

## Project Structure

Huginn is composed of two main applications:

- **Frontend (`frontend`)**: A modern Next.js web dashboard that provides a synchronized live overview of matches, events, and bot interactions.
- **Backend/Bot (`bot`)**: A Node.js based WhatsApp bot using `@whiskeysockets/baileys` and TxLINE API to broadcast live match updates, AI commentary, and ElevenLabs voice notes to WhatsApp groups.

## Getting Started

### Prerequisites

- Node.js (v18+)
- TxLINE API credentials
- Groq API Key
- ElevenLabs API Key (Optional)

### Installation

Clone the repository and install dependencies for both projects.

#### Bot Setup
```bash
cd bot
npm install
```
Create a `.env` file referencing the `.env.example`. Then run `npm start` to generate the WhatsApp linking QR code.

#### Frontend Setup
```bash
cd frontend
npm install
```
Run the development server using `npm run dev`.

## Documentation

For a detailed breakdown of the system architecture, file structures, components, services, and APIs, please refer to the [DOCUMENTATION.md](./DOCUMENTATION.md).

- [CHANGELOG.md](./CHANGELOG.md) - Version history and updates.
- [PREVIEW.md](./PREVIEW.md) - High-level visual descriptions and project showcases.
