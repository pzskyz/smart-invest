# si-P0-testdb-isolation (2026-12-03)

Nhánh fix/testdb-isolation từ develop 9a1b2d0 · chưa push · người làm: si-worker@smart-invest

## Thay đổi
- Thêm `apps/api/src/test-db.ts`: `uniqueTestDbName()` → `si_test_<pid>_<hex6>` (chỉ [a-z0-9_], ≤63 ký tự).
- Phạm vi mở rộng: không chỉ `repo.test.ts` mà **cả 11 file test DB** (repo, auth, moduleA, life-stage, import, tax-report, portfolio-summary, risk-xray, valuation-reminders, savings-compare, stress-test) đều dùng cứng `si_test`; chỉ sửa repo.test.ts thì 2 lượt `npm test` vẫn đè nhau. Mỗi file chỉ đổi 1 dòng `TEST_DB` + 1 dòng import; luồng tạo→migrate→test→DROP trong afterAll giữ nguyên.
- Cập nhật comment vitest.config.ts, comment repo.test.ts, README mục Test DB.

## Bằng chứng (si-postgres :5533)
| Kiểm | Kết quả |
|---|---|
| `\l` trước khi chạy (si_test%) | rỗng |
| 2 lượt `npm run test:db -w apps/api` song song | cả 2 exit 0, 7/7 pass |
| 2 lượt `npm test -w apps/api` song song (toàn bộ 19 file) | cả 2 exit 0, 113/113 pass |
| `\l` sau khi chạy (si_test%) | rỗng — không DB rác |
| typecheck / lint / build | exit 0 |
| `npm test` toàn repo | 150 + 8 + 113 + 78 = 349/349 |

Chưa làm: chưa tái hiện lỗi cũ trên bản chưa sửa (đã biết nguyên nhân từ báo cáo của leader). Nếu beforeAll lỗi trước khi tạo pool thì afterAll có thể ném lỗi trước DROP — hành vi cũ, không đổi; đề xuất cải tiến riêng nếu muốn.
