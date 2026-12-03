# si-P0-baseline — gate baseline (2026-12-03)

Base: develop @ 2adc27c · Node/npm theo máy local · Người chạy: si-worker@smart-invest

| Lệnh | Kết quả |
|---|---|
| `npm ci` | OK — 475 packages; `npm audit`: 14 lỗ hổng (11 moderate, 2 high, 1 critical) — chưa xử lý, ngoài phạm vi |
| `npm run typecheck` (tsc -b) | PASS, 0 lỗi |
| `npm run lint` (eslint .) | PASS, 0 lỗi/cảnh báo |
| `npm test` | PASS toàn bộ |
| `npm run build` | PASS (vite 414.87 kB js, gzip 121.63 kB); chỉ có cảnh báo Rollup về annotation comment trong zod (vô hại) |

## Test theo workspace
| Workspace | Files | Tests | Pass | Fail |
|---|---|---|---|---|
| backtest | 19 | 150 | 150 | 0 |
| shared | 1 | 8 | 8 | 0 |
| api | 19 | 113 | 113 | 0 |
| web | 10 | 78 | 78 | 0 |
| **Tổng** | 49 | 349 | 349 | 0 |

Test api chạy xanh, không có test fail do DB. Không có lỗi code/config nên không sửa code.
Log api có dòng "[AUTH DISABLED]" ở chế độ test (dự kiến, không chạy prod).
