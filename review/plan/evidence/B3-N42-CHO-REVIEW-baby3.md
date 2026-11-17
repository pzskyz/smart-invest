# B3-N42 — F4 Notification center in-app — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n42` — head commit code + evidence (rẽ từ develop `cbee61e`, scope apps/web thuần).
- Chạy gate ngày 2026-11-17, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 badge + panel từ data | buildNotifications pure: GRI ≥26 (mức theo dõi/vàng/đỏ theo R16) + reminders overdue (non-overdue loại) + digest tuần → badge = unread count; test badge "3" với 1 GRI + 1/2 overdue + digest; panel render đúng nội dung 3 items | ĐẠT |
| AC2 đã-đọc localStorage per-user | markAllRead → window.localStorage key `si_notif_read_<userId>` JSON đủ 3 id (gri-/reminder-/digest-); rerender → badge ẩn; user B mount riêng → badge vẫn 3 (per-user tách biệt, test khẳng định key B không bị ghi) | ĐẠT |
| AC3 rỗng graceful | GRI 10 + không overdue + không digest → badge ẩn + "Không có thông báo mới" + không nút đọc; localStorage JSON hỏng → fallback [] không crash | ĐẠT |
| AC4 ≥4 test | +5 test web (badge đếm / rỗng graceful / per-user đã-đọc + rerender / panel nội dung + deny-list / localStorage hỏng) | ĐẠT |
| AC5 gate + <800 + scope | web vitest 71/71 (66+5); tsc apps/web exit 0; eslint exit 0; vite build OK 820ms; Dashboard 750 + NotificationCenter 175 + test — <800; scope apps/web thuần (KHÔNG đụng DB/API/packages — đúng spec "KHÔNG bảng DB, KHÔNG API mới") | ĐẠT |

## Ghi chú

- Postgres chết (disk) — WP THUẦN web đúng chỉ đạo: không API mới, không DB test; gates web đủ theo spec AC5.
- GRI ngưỡng dùng 26 ("theo dõi" R16) làm ngưỡng thông báo thấp nhất; ≥51 vàng, ≥76 đỏ — label trong title.
- Deny-list: panel test khẳng định không chứa "nên mua/nên bán/khuyến nghị mua/cổ phiếu/quỹ mở".
