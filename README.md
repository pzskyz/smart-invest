# smart-invest

Monorepo npm workspaces — stack chốt theo Q02: `apps/web` (Vite + React + TypeScript + Tailwind), `apps/api` (Fastify + TypeScript), `packages/shared` (types + zod schemas dùng chung). Test bằng vitest, lint bằng eslint.

## Chạy dự án

```bash
npm install        # một lệnh cho cả monorepo
npm run dev        # build packages/shared rồi chạy song song web + api
```

- Web (dev): <http://localhost:5173>
- API (dev): <http://127.0.0.1:3000> — `GET /health` trả `{"ok":true}`
- Web gọi `/health` qua proxy cấu hình sẵn trong `apps/web/vite.config.ts`.

## Kiểm tra & build

```bash
npm run typecheck  # tsc -b toàn monorepo
npm run lint       # eslint (cấu hình chung tại eslint.config.mjs)
npm test           # vitest chạy test mọi workspace
npm run build      # tsc -b (shared + api + web) rồi vite build web
```

## Cấu trúc

- `apps/api` — Fastify; `src/index.ts` xuất `buildApp()` (dùng cho test qua `app.inject`), `src/server.ts` lắng nghe cổng `PORT` (mặc định 3000).
- `apps/web` — SPA React + Tailwind; trang chính gọi `/health` và hiển thị trạng thái API.
- `packages/shared` — schema zod + type dùng chung giữa hai app (`HealthResponse`).
