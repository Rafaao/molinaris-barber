# Imagem de produção do Molinari's Barber (Next.js + SQLite em /data).
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# a compilação usa uma pasta de dados descartável; nenhum dado real entra na imagem
RUN DATA_DIR=/tmp/dados-compilacao npm run build && rm -rf .next/cache

FROM base AS dependencias
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM base AS producao
ENV NODE_ENV=production DATA_DIR=/data TZ=America/Sao_Paulo
COPY --from=dependencias /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY package.json next.config.mjs ./
COPY migrations ./migrations
COPY scripts ./scripts
COPY src ./src
RUN mkdir -p /data .next/cache && chown node:node /data .next/cache
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
