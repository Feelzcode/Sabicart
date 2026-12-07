# Build from the repository root:  docker build -f apps/api/Dockerfile -t sabicart-api .
FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @sabicart/db generate && pnpm --filter @sabicart/api build \
 && pnpm --filter @sabicart/api deploy --prod --legacy /out

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production DB_DRIVER=pg PORT=4000
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
EXPOSE 4000
CMD ["node", "dist/main.js"]
