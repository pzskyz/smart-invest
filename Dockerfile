# syntax=docker/dockerfile:1
# Smart Invest — 3 target: app (API + job làm mới dữ liệu), web (nginx + SPA).
#   docker build --target app -t smart-invest-app .
#   docker build --target web -t smart-invest-web .
# Thường dùng qua docker-compose.yml (xem docs/trien-khai.md).

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/backtest/package.json packages/backtest/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
# tsc -b (shared, backtest, api) + vite build (web)
RUN npm run build

# ── API + scripts làm mới dữ liệu (cần tsx/drizzle-kit nên giữ node_modules đầy đủ) ──
FROM node:22-slim AS app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001
WORKDIR /app
COPY --from=build /app /app
RUN chmod +x deploy/api-entrypoint.sh
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["deploy/api-entrypoint.sh"]
CMD ["node", "apps/api/dist/server.js"]

# ── Web: nginx phục vụ SPA + reverse proxy /api, /health sang API ──
FROM nginx:1.27-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
