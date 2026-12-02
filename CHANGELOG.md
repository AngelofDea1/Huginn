# Changelog

All notable changes to the Huginn project will be documented in this file.

## [Unreleased]
### Added
- Initial setup for the Next.js frontend web dashboard.
- Initial setup for the WhatsApp bot backend using football data and Groq LLM integration.
- ElevenLabs TTS voice notes support in the WhatsApp bot.
- Base project documentation, including README, CHANGELOG, PREVIEW, and architectural DOCUMENTATION.

### Changed
- Refactored folder structures to isolate `wcbot 2` (Backend) and `huginn-website-build (1)` (Frontend).

### Fixed
- Replaced the previous match-data integration with quota-aware API-Football polling.
