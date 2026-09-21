# Image de l'API, construite depuis la racine du dépôt :
#   docker compose build api

FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /repo

# --- Construction ---------------------------------------------------------------
FROM base AS build
# Les manifestes d'abord : la couche des dépendances reste en cache tant qu'ils ne changent pas.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @unilim-edt/shared build \
 && pnpm --filter @unilim-edt/api exec prisma generate \
 && pnpm --filter @unilim-edt/api build \
 && pnpm deploy --filter @unilim-edt/api --prod --legacy /out

# --- Exécution : seulement le code compilé et les dépendances de production -----
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
