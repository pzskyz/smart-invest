# B3-N45 — Bộ L WP-c (L4 griBand một nguồn + L5 chuông sự kiện) — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n45` — head `d5a60ef` (rẽ từ develop `862d7b4`; commit code `bfb91ab` 11 file 627+/173- + test shared `d5a60ef` 116+).
- Chạy gate ngày 2026-11-19, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 griBand() một nguồn | `packages/shared` export griBand/GRI_BANDS/griBandRank — plan 4.2 [0,26) An toàn · [26,51) Cảnh giác · [51,76) Nguy cơ cao · [76,100] Khủng hoảng (xanh/vàng/cam/đỏ). Test biên 25,99→an_toan / 26→canh_giac / 50,99→canh_giac / **51→nguy_co_cao (E5 khép)** / 75,99→nguy_co_cao / 76→khung_hoang (shared 8/8 + backtest 6/6). 5 bề mặt cùng gọi: Dashboard (DARK_BADGE/DARK_TEXT map theo band.id — ngưỡng vẫn 1 nguồn), GriPage (bỏ griBand local AMBER/ORANGE/RED/LOW), NotificationCenter, weekly-digest engine (bỏ griLevel local), scripts/gri-alert-telegram.ts. Test Dashboard khẳng định GRI 51 → orange "Nguy cơ cao" — không còn 'vàng ≤51' | ĐẠT |
| AC2 chuông sự kiện | `griEventAlerts(history)` pure: (a) vượt LÊN band id `gri-<bandId>-<ngày vào band>`, (b) |Δ|≥10 `gri-d10-<date>`, (c) |Δ|≥20/7 phiên `gri-d20-<date>`. Test: đứng yên 1 band 5 phiên Δ~0,5 → **0 sự kiện (E6 khép)**; 25→30 band_up id đúng; Δ±11 → d10; Δ7=21 → d20 + Δ7=19 → không; history <2 → []. NotificationCenter: props griHistory từ /api/gri/history CÓ SẰN (KHÔNG API mới), GRI items = sự kiện phiên mới nhất (test badge 4: 2 sự kiện band_up+d10 + reminder + digest; bỏ item trạng thái) | ĐẠT |
| AC3 stale vào digest + chuông | Digest: section GRI thêm dòng '⚠️ dữ liệu cũ N phiên — gri, macro' khi griCurrent.stale (test engine có/không stale); Dashboard pass stale fields + date phiên vào POST body. Chuông: NotificationCenter props griStale → item 'Dữ liệu GRI cũ' id cố định gri-stale (test) | ĐẠT |
| AC4 ≥8 test + gate + <800 + scope | +22 test: shared 8 (biên/band/rank/events) + backtest gri-band 6 + weekly-digest 3 (band labels + stale) + web 5 (chuông sự kiện/biên E5/labels); shared vitest 8/8, backtest 121/121 (112+9), web 78/78 (73+5); tsc -b XANH; eslint XANH; vite build OK 806ms; Dashboard 776 <800; scope packages/shared + apps/web + apps/api (không đổi route — không cần) + scripts | ĐẠT |

## Ghi chú

- KHÔNG bảng DB, KHÔNG API mới (history dùng endpoint B3-N13 có sẵn), KHÔNG chi tiền; Telegram test bằng unit — KHÔNG gửi thật (env chưa set → skip như cũ).
- Telegram evaluateAlert/readLastTwoGri thay bằng evaluateLatestEvents/readGriHistory (cùng griEventAlerts của chuông web — 1 logic 2 kênh); idempotent theo event.id.
- Dashboard dark-theme giữ màu riêng map theo band.id (ngưỡng vẫn một nguồn griBand — spec cho phép cùng thang, màu theo theme).
