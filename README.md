# smart-invest

Monorepo npm workspaces — stack chốt theo Q02: `apps/web` (Vite + React + TypeScript + Tailwind), `apps/api` (Fastify + TypeScript), `packages/shared` (types + zod schemas dùng chung). Test bằng vitest, lint bằng eslint.

## Chạy dự án

```bash
npm install        # một lệnh cho cả monorepo
npm run dev        # build packages/shared rồi chạy song song web + api
```

- Web (dev): <http://localhost:5173>
- Web gọi API **cùng origin** (`/api/...`, `/health`): Vite dev/preview proxy sang backend `127.0.0.1:3001` — trình duyệt không gọi thẳng backend, nên chạy được qua tunnel `si.phipham.dev` (đã có trong `allowedHosts`). Chỉ đặt `VITE_API_BASE_URL` khi cần trỏ origin khác.
- API (dev): <http://127.0.0.1:3001> — `GET /health` trả `{"ok":true}` *(port 3001 vì cổng 3000 phía IPv6 `::1` đã có dịch vụ khác trên máy)*
- Web gọi `/health` qua proxy cấu hình sẵn trong `apps/web/vite.config.ts`.

## Kiểm tra & build

```bash
npm run typecheck  # tsc -b toàn monorepo
npm run lint       # eslint (cấu hình chung tại eslint.config.mjs)
npm test           # vitest chạy test mọi workspace
npm run build      # tsc -b (shared + api + web) rồi vite build web
npm run e2e        # Playwright luồng chính: DB riêng si_e2e (tạo mới), API :3101 + web :5174; local dùng Chrome cài sẵn
```

## Cơ sở dữ liệu (dev)

Container dev riêng cho dự án — `si-postgres` (slot ĐƯỢC trong `MACHINE-SLOTS.md`): Postgres 16-alpine, cổng **5533**, user `si`, password local (không phải mật khẩu thật), volume riêng. KHÔNG đụng các container/stack khác trên máy.

```bash
docker run -d --name si-postgres \
  -e POSTGRES_USER=si -e POSTGRES_PASSWORD=si_local_dev -e POSTGRES_DB=si_dev \
  -p 127.0.0.1:5533:5432 -v si-postgres-data:/var/lib/postgresql/data \
  postgres:16-alpine
```

- Migrations (drizzle-kit, thư mục `apps/api/drizzle`): `npm run db:generate -w apps/api` sinh từ `src/db/schema.ts`; `npm run db:migrate -w apps/api` áp vào DB.
- Test DB: `npm run test:db -w apps/api` tự tạo DB `si_test_<pid>_<hex6>` (tên duy nhất mỗi lượt/mỗi file, nên chạy song song được) từ container, migrate, chạy test rồi **xóa DB** (luật 0.10).
- `price_snapshot` là bảng **partition theo tháng** (`PARTITION BY RANGE (ts)`) kèm partition default; drizzle-kit chưa hỗ trợ khai báo partition nên phần này chỉnh trực tiếp trong SQL migration (migration đã commit thì bất biến — job định giá sau này sẽ tạo partition từng tháng khi cần).

## Cấu trúc

- `apps/api` — Fastify; `src/index.ts` xuất `buildApp()` (dùng cho test qua `app.inject`), `src/server.ts` lắng nghe cổng `PORT` (mặc định 3001).
- `apps/web` — SPA React + Tailwind; trang chính gọi `/health` và hiển thị trạng thái API.
- `packages/shared` — schema zod + type dùng chung giữa hai app (`HealthResponse`).
