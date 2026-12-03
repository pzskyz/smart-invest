# si-P0-ci — GitHub Actions CI (2026-12-03)

Nhánh feat/ci từ develop ee66d9a · chưa push · người làm: si-worker@smart-invest

## Tệp
`.github/workflows/ci.yml` — trigger push + pull_request vào develop; ubuntu-latest, Node 22, cache npm.
Các bước: `npm ci` → typecheck → lint → `drizzle-kit migrate` (apps/api, DB si_dev) → `npm test` → `npm run build`.

## Postgres
- Chỉ `apps/api/src/db/repo.test.ts` cần Postgres: nối cứng 127.0.0.1:5533 (si / si_local_dev), tự tạo/xóa DB `si_test` và tự migrate. 18 file test api còn lại không cần DB.
- Service `postgres:16-alpine`, map 5533:5432, user si / pass si_local_dev / db si_dev, có healthcheck pg_isready.
- Mật khẩu là giá trị dev đã nằm sẵn trong mã nguồn, không phải secret. Workflow không dùng `secrets.*`.
- `npm test` đã chạy repo.test.ts nên không thêm bước `npm run test:db -w apps/api` riêng (sẽ chạy trùng và tăng nguy cơ đè DB si_test). Cần thì thêm một dòng.
- `drizzle-kit migrate` là theo yêu cầu; test không phụ thuộc DB si_dev.

## AUTH_DISABLED
Không đặt. Các test tự đặt/stub qua `vi.stubEnv`/`process.env`; baseline xanh không cần biến này.

## Kiểm cục bộ (chạy tay đúng chuỗi lệnh workflow, trên si-postgres :5533)
| Bước | Kết quả |
|---|---|
| YAML parse (python yaml) | hợp lệ, 1 job `gate`, 8 step |
| `npx drizzle-kit migrate` | applied successfully |
| typecheck / lint / npm test / build | exit 0 cả bốn |

Chưa chạy: actionlint (không có sẵn, không cài vì đĩa 96%); chạy thật trên GitHub Actions (chưa push).
Lưu ý: `concurrency` hủy lượt cũ cùng ref. Action dùng tag major (checkout@v4, setup-node@v4), chưa pin SHA.
