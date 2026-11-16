# B3-N41 — N6/F3 weekly digest in-app — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n41` — head `24b2898` (rẽ từ develop `c7175e3`, 1 commit 9 file 558+/88-).
- Chạy gate ngày 2026-11-17, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 engine thuần không DB | `buildWeeklyDigest(input, now?)` pure — test truyền `now` cố định 18/11/2026, không đụng DB/network; weekOf = thứ Hai ISO (biên: CN 22/11 → tuần 16/11, Hai 23/11 → tuần mới; format thủ công local date — tránh toISOString dịch UTC lệch ngày, test bắt được bug này); input thiếu → section bỏ qua, GRI null → "Chưa có dữ liệu", không crash | ĐẠT |
| AC2 deny-list | Test khẳng định toàn bộ title+lines không chứa "nên mua/nên bán/nên chuyển/khuyến nghị mua/khuyến nghị chuyển/cổ phiếu/quỹ mở/bảo hiểm/crypto"; disclaimer đúng hằng "Tổng hợp thông tin — KHÔNG phải khuyến nghị đầu tư." | ĐẠT |
| AC3 UI render + collapse | WeeklyDigestCard (component riêng) data-testid=weekly-digest — nút Mở rộng/Thu gọn toggle digest-body; render sections từ POST /api/weekly-digest (route mỏng đọc engine — KHÔNG kéo backtest vào bundle web, cùng quyết B3-N36); guard Array.isArray(sections), fail im lặng; test khẳng định POST body mang summary đã fetch + collapse hoạt động | ĐẠT |
| AC4 ≥6 test | +7: backtest 6 (weekOf pure+biên / 4 sections đủ / reminders overdue+safety / rỗng graceful+GRI null / deny-list / GRI 4 mức) + web 1 (render+collapse+POST body) | ĐẠT |
| AC5 gate + <800 + scope | backtest vitest 107/107 (101+6), web vitest 66/66 (65+1); tsc -b exit 0; eslint các file đổi exit 0; vite build OK 817ms; Dashboard.tsx 740 + SavingsCompareCard 96 + WeeklyDigestCard 49 (Dashboard gốc 815 dòng → tách 2 component dưới 800); scope packages/backtest + apps/api (route mỏng) + apps/web | ĐẠT |

## Ghi chú

- **BỎ API test DB theo chỉ đạo spec** — Postgres chết do disk 99%; route POST /api/weekly-digest KHÔNG query DB (nhận body → engine → trả về), logic phủ bởi engine tests. Không credential, không email/push.
- Dashboard.tsx vượt 800 dòng sau khi thêm card (815) → tách WeeklyDigestCard + SavingsCompareCard thành 2 component riêng (740 dòng) — cùng scope apps/web.
- Fix closure stale-state: digest POST dùng object `captured` gom kết quả fetch (summary/savings/reminders) + `await griPromise` chia sẻ — tránh gửi state cũ null vào body.
- **Disk khẩn**: giữa WP máy hết disk (ENOSPC) — đã dọn npm cache (4.6GB, rebuildable) để hoàn tất commit; KHÔNG đụng data repo/backup.
