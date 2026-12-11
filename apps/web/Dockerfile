# Saathi web (Next.js). Build from the repository root:
#   docker build -f apps/web/Dockerfile -t saathi-web .
# In production the browser's /api/... calls go straight to the API through Caddy (deploy/Caddyfile), so the
# rewrite in next.config.ts (API_URL) is only a fallback. API_URL is read when the app is built.

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

FROM base AS build
ARG API_URL=http://api:4000
ENV API_URL=$API_URL
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter web...
COPY apps/web apps/web
RUN pnpm --filter web build \
 && pnpm --filter web deploy --prod /out \
 && rm -rf /out/src /out/.next \
 && cp -r apps/web/.next /out/.next \
 && rm -rf /out/.next/cache

FROM node:22-bookworm-slim AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3100
WORKDIR /app
COPY --from=build --chown=node:node /out /app
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3100/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node_modules/.bin/next", "start", "-p", "3100", "-H", "0.0.0.0"]
