# Saathi API (NestJS). Build from the repository root:
#   docker build -f apps/api/Dockerfile -t saathi-api .
# Runs as a non-root user; document files go to /data/documents (mount a persistent, backed-up volume there).
# Migrations run as a separate step before the new version starts:  docker run --rm --env-file api.env saathi-api node dist/scripts/migrate.js

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter api...
COPY apps/api apps/api
# Build, then a folder with only the production dependencies, the compiled code and the migrations.
RUN pnpm --filter api build \
 && pnpm --filter api deploy --prod /out \
 && rm -rf /out/src /out/test /out/dist \
 && cp -r apps/api/dist /out/dist \
 && rm -rf /out/drizzle && cp -r apps/api/drizzle /out/drizzle

FROM node:22-bookworm-slim AS run
ENV NODE_ENV=production PORT=4000 DOCUMENT_STORAGE_DIR=/data/documents
WORKDIR /app
COPY --from=build --chown=node:node /out /app
RUN mkdir -p /data/documents && chown -R node:node /data
USER node
EXPOSE 4000
# GET /health checks the database too; the orchestrator restarts the container when it fails.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--enable-source-maps", "dist/main.js"]
