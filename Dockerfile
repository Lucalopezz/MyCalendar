# ---- Stage 1: Build workspace ----
FROM node:24-alpine AS builder

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/
COPY apps/web/package.json apps/web/tsconfig.json apps/web/vite.config.ts ./apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared/src ./packages/shared/src
COPY apps/server/src ./apps/server/src
COPY apps/server/data ./apps/server/data
COPY apps/web/index.html ./apps/web/
COPY apps/web/src ./apps/web/src

RUN pnpm build

# ---- Stage 2: Minimal production runtime ----
FROM node:24-alpine AS runner

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

ENV NODE_ENV=production
ENV PORT=8095
ENV HOST=0.0.0.0
ENV DATA_DIR=/app/data
ENV TZ=America/Sao_Paulo

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --prod --frozen-lockfile --ignore-scripts

COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/data ./apps/server/data
COPY --from=builder /app/apps/web/dist ./apps/web/dist
COPY data/routines.example.json ./data/routines.example.json

EXPOSE 8095

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8095/api/health || exit 1

CMD ["node", "apps/server/dist/index.js"]
