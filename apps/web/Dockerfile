# Image du front Vue 3 avec Caddy (HTTP/3), construite depuis la racine du dépôt :
#   docker compose build web

FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /repo

# --- Construction ---------------------------------------------------------------
FROM base AS build
# Les manifestes d'abord : la couche des dépendances reste en cache tant qu'ils ne changent pas.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @unilim-edt/shared build \
 && pnpm --filter @unilim-edt/web build

# --- Runtime : Caddy avec support HTTP/3 (QUIC) et reverse-proxy API ------------
FROM caddy:2.9-alpine AS runtime
# Caddy tourne sans root. Le binaire de l'image officielle porte déjà la capacité
# cap_net_bind_service : il ouvre les ports 80 et 443 sans autre privilège.
# L'identifiant est fixe : les volumes /data et /config lui appartiennent d'un build à l'autre.
RUN addgroup -S -g 1000 caddy \
 && adduser -S -D -H -u 1000 -G caddy -s /sbin/nologin caddy \
 && chown -R caddy:caddy /data /config
COPY --from=build /repo/apps/web/dist /srv/web
COPY infra/caddy/Caddyfile /etc/caddy/Caddyfile
USER caddy
EXPOSE 80 443 443/udp
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
