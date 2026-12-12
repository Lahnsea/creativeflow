FROM oven/bun:1.3-alpine AS builder
WORKDIR /app

COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN bun install --frozen-lockfile

COPY apps/web apps/web
COPY packages packages

RUN bun --filter web build

FROM oven/bun:1.3-alpine AS runner
WORKDIR /app
COPY --from=builder /app/apps/web/.svelte-kit /app/apps/web/.svelte-kit
COPY --from=builder /app/apps/web/package.json /app/apps/web/package.json
COPY --from=builder /app/node_modules /app/node_modules

EXPOSE 5173
CMD ["bun", "--filter", "web", "preview", "--host", "0.0.0.0", "--port", "5173"]
