FROM node:24-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/adapters/whatsapp/package.json packages/adapters/whatsapp/package.json
RUN npm ci --omit=dev --workspace @huginn/whatsapp-adapter --include-workspace-root=false

COPY packages/adapters/whatsapp/src ./packages/adapters/whatsapp/src
COPY packages/adapters/whatsapp/public ./packages/adapters/whatsapp/public

WORKDIR /app/packages/adapters/whatsapp

ENV PORT=8080
ENV NODE_ENV=production

EXPOSE 8080

CMD ["node", "src/index.js"]
