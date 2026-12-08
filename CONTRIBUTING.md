# Contributing to Huginn

1. Fork and create a branch from `main`.
2. Install dependencies with `npm ci` (Node 22.6+).
3. Run all checks before opening a PR:
   - `npm run check`
   - `npm test --workspace=@huginn/resolver`
   - `npm test --workspace=@huginn/relayer`
   - `npm run build:web`
4. Never commit `.env` files, keypairs, or secrets.
