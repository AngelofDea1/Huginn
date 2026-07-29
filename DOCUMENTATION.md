# Huginn Architectural Documentation

This document covers the technical architecture, project structure, types, components, and services for the Huginn ecosystem.

## 1. File Structure

The project is divided into two primary directories:

- `/frontend/`: The Next.js frontend web application.
- `/bot/`: The Node.js WhatsApp bot and backend service.

## 2. Frontend (`frontend`)

The frontend is built with React 19, Next.js 16, and Tailwind CSS. It leverages Radix UI for accessible component primitives.

### Components & Blocks
- **UI Primitives (`/components/ui/`):** Buttons, Modals, Dialogs, Accordions, and Data Tables built on top of Radix UI and styled with Tailwind.
- **Widgets:** Real-time match data visualizers, AI commentary feed widgets, and live odds trackers.
- **Layout Blocks:** Navigation menus, headers, and main dashboards that assemble the individual widgets into pages.

### Types
- **Data Models:** TypeScript interfaces defining Match Data, TxLINE Event payloads, and User Preferences.

### Routes
- `/`: The main live dashboard.
- `/matches`: Historical and upcoming fixtures list.
- `/settings`: User preferences and bot configuration UI.

## 3. Backend (`bot`)

The backend orchestrates the WhatsApp connection, listens to live API streams, and processes AI commentary.

### Services
- **WhatsApp Service:** Connects to the WhatsApp network using `@whiskeysockets/baileys` to receive messages, parse commands, and broadcast text/audio.
- **TxLINE Streaming Service:** Connects to the `txline.txodds.com/api/scores/stream` SSE endpoints for zero-latency event updates.
- **AI Processing Service:** Sends raw match events to the Groq API with personalized system prompts to generate commentary.
- **TTS Service:** Routes generated commentary to ElevenLabs API to produce high-fidelity MP3/Ogg files sent as WhatsApp Voice Notes.

### API & External Integrations
- **TxLINE API:** Provides live match events, fixture snapshots, and odds market tracking.
- **Groq API:** Provides ultra-fast LLM inference for generating dynamic match commentary.
- **ElevenLabs API:** Generates text-to-speech audio for Voice Notes.

### Bot Commands (Routes)
- `/follow [team]`: Subscribes the chat to team events.
- `/style [hype|tactical]`: Updates the internal AI prompt style state.
- `/live`: Fetches the current live matches snapshot.
- `/voice [on|off]`: Toggles the ElevenLabs TTS integration.
