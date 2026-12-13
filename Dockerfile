# syntax=docker/dockerfile:1

FROM node:22-slim AS builder

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source and build Nitro + client bundles
COPY . .
ENV NUXT_TELEMETRY_DISABLED=1
RUN npm run build

# ── Production runtime ───────────────────────────────────────────────────
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    NUXT_TELEMETRY_DISABLED=1

# Copy only the compiled Nitro output owned by the non-root node user
COPY --from=builder --chown=node:node /app/.output ./.output

USER node

EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
