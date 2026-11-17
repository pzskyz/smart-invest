# B3-N43 — Bộ L WP-a (L1 refresh + L2 nhãn độ tươi) — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n43` — head `ab177f3` (rẽ từ develop `bd19e63`, 1 commit 9 file 550+/29-).
- Chạy gate ngày 2026-11-18, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 P2 động + hằng chung | `YAHOO_REFRESH_TARGETS` 12 target (11 ticker giá Market/Macro engine + USDVND) export từ gri-backtest.ts; script import từ engine + `P2 = Date.now()`; test đọc text script: KHÔNG còn "2026-11-01", KHÔNG còn TARGETS hardcode riêng, có YAHOO_REFRESH_TARGETS + Date.now(); test khẳng định mọi target.ticker ∈ engine set + mọi ticker engine Yahoo-capable (YAHOO_ENGINE_TICKERS 10 giá) được phủ — hết series đứng kiểu E3 | ĐẠT |
| AC2 WARN không tiến | `refreshProgressWarning(file, oldCsv, newCsv)` pure + test: same-content → WARN "KHÔNG tiến" kèm ngày; tiến → null; lần đầu (chưa file cũ) → null; script đọc file cũ trước ghi đè, WARN in ra log (wrapper gri-daily pass-through) | ĐẠT |
| AC3 stale/staleDays >3 phiên | `countTradingDays` (thứ 2–6 bỏ cuối tuần; test biên: Sáu→Hai =1, Sáu→Tư =3, Thứ Năm→Tư =4); `computeGriStaleness`: phiên cũ >3 → stalePillars chứa "gri"; trụ inputs cũ hơn chấm >3 → đúng tên trụ; đúng 3 phiên → KHÔNG stale (biên); inputs thiếu (file legacy) → không bịa; readGriSnapshot(tmp fixture) + route GET /api/gri/current (AUTH_DISABLED — không DB) trả stale/staleDays/stalePillars; legacy CSV không cột inputs → không crash, stale chỉ "gri" | ĐẠT |
| AC4 UI 2 bề mặt | Dashboard testdata-testid=gri-stale-label "⚠️ dữ liệu cũ 6 phiên — gri, macro" khi stale; không stale → ẩn; GriPage cùng nhãn dưới "Ngày chấm"; fetchGriCurrent pass-through date/stale/staleDays/stalePillars (backward-compatible) | ĐẠT |
| AC5 ≥6 test + gate + scope | +16 test: backtest 2 (hằng chung + WARN), api 9 không DB (fixture tmpdir — pattern route mỏng đọc CSV trực tiếp theo spec), web 1 (+2 nhãn trong 1 test); backtest vitest 109/109 (107+2), web 72/72 (71+1), api gri-stale 9/9 (BỎ api suite DB — Postgres chết, ghi rõ mệnh đề spec); tsc -b XANH, eslint XANH, vite build OK 796ms; file lớn nhất gri-backtest 546 <800; scope packages/backtest + apps/api + apps/web + scripts | ĐẠT |

## Ghi chú

- **KHÔNG đụng NotificationCenter** (chốt B3-N42 — chuông/nhãn band → B3-N45 L4+L5); digest chưa nhúng stale (spec text liệt kê "digest + chuông" nhưng AC4 định nghĩa 2 bề mặt Dashboard+GRI — ghi rõ để BA quyết mở rộng ở WP-c).
- **Xấp xỉ "phiên giao dịch"** = đếm thứ 2–6 (bỏ cuối tuần, chưa bỏ lễ VN/US) — ghi chú trong code; đủ chính xác cho ngưỡng >3 phiên (lễ rơi vào gap chỉ làm gap giảm nhẹ).
- runGriDaily ghi 3 cột inputs_* mới vào gri_daily.csv — lượt chạy kế tiếp (wrapper) sẽ bắt đầu có metadata; trước đó file cũ không cột → nhãn stale theo phiên chấm (đã test).
- File `packages/backtest/src/gri-data-files.ts` (orphan không tham chiếu — residue run cắt giữa chừng, trùng lặp YAHOO_REFRESH_TARGETS) đã xoá khỏi worktree để giữ 1 nguồn sự thật.
- KHÔNG chi tiền; FireAnt giữ nguyên skip khi không token; KHÔNG tự chạy fetch loop.
