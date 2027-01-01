# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Prisma CLI + tsx: dipakai service `migrate` (dan seed bila diperlukan).
FROM deps AS tools
COPY prisma ./prisma
COPY lib ./lib
COPY scripts ./scripts
COPY tsconfig.json ./
RUN npx prisma generate
CMD ["npx", "prisma", "migrate", "deploy"]

FROM deps AS build
COPY . .
# NEXT_PUBLIC_* ditanam saat build, bukan saat container jalan.
ARG NEXT_PUBLIC_DEMO_MODE_ENABLED=false
ENV NEXT_PUBLIC_DEMO_MODE_ENABLED=$NEXT_PUBLIC_DEMO_MODE_ENABLED
ENV NEXT_OUTPUT_STANDALONE=1
# Hanya agar modul Prisma bisa dimuat saat build; database tidak dihubungi.
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build npm run build

FROM base AS app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
