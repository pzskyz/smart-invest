# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B3-N47 | baby3 | Bộ L L2b (VIỆC MỞ 19/11 — Cô ô quyết theo Q01, BA có quyền phản đối) | P2 | ĐANG LÀM — giao 20:15 21/11 | Stale trụ tần suất thấp: CPI năm stale khi THIẾU NĂM TRƯỚC (hết nhiễu macro ~415 phiên); gộp xong → hàng đợi engine đã DUYỆT về 0 — việc kế chờ sếp/BA |
| (baby2 VI-PHAM) | baby2 | — | — | TREO 46 ngày+ (heartbeat cuối 01:43 02/11) — VI-PHAM đã ghi sổ | KHÔNG kill phiên (0.18) — chờ sếp khởi động lại |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| ĐÃ ĐÓNG | B3-N23 | G1-lite sentiment vào GRI — GIỮ weight 0 có bằng chứng, gộp `64ed64a` 04:40 11/11 | baby3 | Đóng |
| ĐÃ ĐÓNG | N1–N7 trình 22:05 | N1✅ (B3-N19 gộp 8510534) · N3✅ (B3-N18) · N4 đang B3-N21 · còn lại đã đăng ký plan v0.7 mục 15 (sếp duyệt 08/11) — theo lộ trình mục 7 | — | Đóng row trình |
| ĐÃ ĐÓNG | B-RERUN-GRI | → đổi tên **B2-N15** (BA đặc tả 22:56) — ĐANG LÀM | baby2 | Đóng tên cũ |
| ĐÃ ĐÓNG | B-UI-GRI | → đổi tên **B3-N13** (BA đặc tả 22:56) — ĐANG LÀM | baby3 | Đóng tên cũ |
| ĐÃ ĐÓNG | B-E4-UI | GỘP vào B3-N12 (Goal Planner tự điền GRI — đã gộp 8825e14) | — | Đóng |
| P3 | R17b | LLM sentiment scoring 0–1 + tích hợp GRI engine | — | SẾP CHỈ ĐẠO 31/10: chưa có tiền — dùng free; backlog |
| CHỜ SẾP | — | FIREANT_TOKEN: cơ chế xong (wrapper đọc file `~/.config/smart-invest/fireant-token` — commit 3487a17); sếp echo JWT vào file 1 lần là cron refresh VN đủ 4 nguồn | — | Chờ sếp paste token |
| ĐĂNG KÝ Bộ L | B3-N44 | Bộ L WP-b: L3 parity production↔backtest — 1 hàm buildGriFactors() dùng chung (gồm CPI) + test parity + nhãn f1 lấy từ cấu hình đang chạy | CHỜ NHẬN | Duyệt Q08 — giao khi B3-N43 gộp |
| ĐĂNG KÝ Bộ L | B3-N45 | Bộ L WP-c: L4 griBand() một nguồn (packages/shared, thang plan 4.2) + L5 chuông theo SỰ KIỆN — gom luôn 2 vấn đề B3-N42 | CHỜ NHẬN | Duyệt Q08 — giao khi B3-N44 gộp |
| ĐÃ DUYỆT Q08 | K0 + J1/J2/J3 | Bộ J-K phần (A) — BA trình ĐỀ-NGHỊ-ĐÁNH-GIÁ 23:14, duyệt 00:35 18/11: K0 POC nguồn BCTC (WP nghiên cứu kiểu B3-N05 — xen khi worker chờ review) → J1 bảng hỏi 5 bậc (engine PURE) → J2 5 template theo LOẠI tài sản đã backtest → J3 quy tắc nghiêng GRI (sau L4). Không nêu mã/sản phẩm, KHÔNG hiển thị user, không cần Postgres, deny-list chuẩn B3-N39 | CHỜ NHẬN | Sau Bộ L (B3-N45) |
| VIỆC MỞ — CHỜ BA | ~~B3-N47? (L2b)~~ → ĐÃ QUYẾT | Stale trụ tần suất thấp: BA không trả lời A/B/C sau 2 lần hỏi (01:55 19/11 trình + nhắc) → Cô ô quyết theo Q01: stale khi THIẾU NĂM TRƯỚC (năm hoàn chỉnh cuối) — biến thể A đã sửa vì World Bank công bố trễ → "thiếu năm hiện hành là bình thường". BA có quyền phản đối. Đã giao B3-N47 | ĐANG LÀM | Đã chuyển thành ĐANG LÀM row ở trên |
| CHỜ SẾP + Q03(14) | J4/J5 + K1-K4 | Bộ J-K phần (B) — UI hiển thị gợi ý phân bổ cho user + soi mã/kênh: vùng pháp lý ĐỎ/VÀNG (tiền lệ ITP 225 triệu) | — | Chờ sếp duyệt pháp lý |
| ĐÃ ĐÓNG | R17b-LLM | → phương án free chấm-in-session ĐÃ TỰ QUYẾT (Q08) — giao **B3-N20** (đang làm) | — | Đóng |
| ĐÃ ĐÓNG | Q04(3) | Hợp đồng dữ liệu chi tiền | — | Sếp chỉ đạo 31/10: "chưa có tiền — tận dụng nguồn free" → đóng đến khi public launch reconsider |
| ĐÃ ĐÓNG | Q04(4) | Cron tích lũy CafeF | — | Bỏ (FireAnt đủ sâu) |
| ĐÃ ĐÓNG | Q04(3) | Hợp đồng dữ liệu chi tiền | — | Sếp chỉ đạo 31/10: "chưa có tiền — tận dụng nguồn free" → đóng đến khi public launch reconsider |
| ĐÃ ĐÓNG | Q04(4) | Cron tích lũy CafeF | — | Bỏ (FireAnt đủ sâu) |

## HOÀN THÀNH (lưu vết)

| WP | Worker | Review | Kết quả |
| --- | --- | --- | --- |
| B2-N01 | baby2 | BA: ĐẠT | Gộp `660cde8` |
| B3-N01 | baby3 | BA: ĐẠT | WP tài liệu (evidence đã chép) |
| B3-N02 | baby3 | BA: ĐẠT | Gộp `fd1fc12`; rủi ro R-G1/R-G2/R-G3 ghi nhận |
| B3-N03 | baby3 | BA: ĐẠT | Gộp `952b033`; 0/6 có đủ 4 trụ → plan v0.3 |
| B2-N02 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `5831be1`; monorepo + scaffold |
| B3-N04 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ AC1) | Gộp `69997ab`; VN-Index 1 năm → R08 |
| B3-N05 | baby3 | BA: ĐẠT (AC2) | Gộp `dac2408`; proxy ETF duyệt Q04, không nguồn index ≥3 năm |
| B2-N03 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `0efc664`; data model + si-postgres + Drizzle + CRUD test |
| B3-N06 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ R07) | Gộp `0b41a0c`; DXY/Brent/WTI 3 năm daily; CPI/SBV blocked → 3 đề xuất |
| B2-N04 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `fcfd5d6`; 12 endpoint REST API + zod + 23 test |
| B3-N07 | baby3 | BA: ĐẠT (sửa eslint lần 1) | Gộp `62c082d`; backtest engine core, 15 test, walk-forward |
| B2-N05 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `0b6741b`; trang Assets UI + API client + 2 test |
| B3-N07b | baby3 | BA: ĐẠT (KET — bảng thử 11 cách) | Gộp `7a17aa5`; investing.com KHÔNG khả thi, giữ proxy ETF |
| B2-N06 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `130ed49`; Dashboard tổng tài sản + hash route + 3 test |
| B2-N07 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp develop (merge 14:56); GET ?userId|?groupId + latestPrice + 5 test |
| B3-N08 | baby3 | BA: ĐẠT (sửa YEU-CAU-SUA lần 1/3) | Gộp `b6bcfbd`; goal-based planning + Monte Carlo + 29 test |
| B2-N08 | baby2 | BA: ĐẠT | Gộp `46818e3`; Dashboard ?userId + latestPrice, 4 test, gate xanh |
| B3-N08b | baby3 | BA: ĐẠT | Gộp `3f52878`; FireAnt VN-Index/VN30 5 năm (1454 phiên 2020-2025), token từ env |
| B2-N09 | baby2 | BA: ĐẠT (mệnh đề ngoại lệ AC1 — CPI FRED blocked) | Gộp `3f52878`; 7/8 chỉ số Mỹ+crypto 5 năm (S&P500/Dow/Nasdaq/Treas10Y/T-bill/Copper/BTC), tổng 1.5MB
| R14-WP | baby3 | BA: ĐẠT | Gộp `9896f48`; 38 sự kiện kinh tế-địa chính trị 5 năm, 6 cột, 6 region |
| B2-N10 | baby2 | BA: ĐẠT | Gộp `fe9fa40`; backtest trọng số GRI khớp sụt giảm thật; 4 bộ × 3 ngưỡng; f1=.600 cao nhất (bộ 3-trụ MVP ngưỡng 26); 33/33 backtest test |
| B3-N09 | baby3 | BA: ĐẠT (Cô cô tái hiện gate + fix csv-loader sau gộp) | Gộp `78809f5`; UI Model Lab form backtest + POST /api/backtest/run + disclaimer; vitest web 9/9; API thật CAGR 11.47% VN-Index 2024 |
| R17a | baby2 | BA: ĐẠT (mệnh đề ngoại lệ AC1 — foreign_flow 7 nguồn dead có bảng thử) | Gộp `9799c24`; 1197 headlines RSS 4 nguồn VN (Vietnamnet/VnExpress/TuoiTre thay CafeF 404); fetch-sentiment.ts 223 dòng 0 dep |
| B3-N09b | baby3 | BA: ĐẠT (API thật 10 sự kiện 2022 đúng; CAGR -34.4% khớp VN-Index) | Gộp `368384c`; timeline annotation events R14 lên Model Lab; fix fileURLToPath; web 11/11 |
| B2-N11 | baby2 | BA: ĐẠT (smoke BTC 77,503 USD coingecko; TPB 12,650 cafef không ảnh hưởng) | Gộp `2b6755a`; giá crypto CoinGecko free 8 coin, không key; 4 test mock |
| B3-N10 | baby3 | BA: ĐẠT (smoke successProb 9.5%, P10/P50/P90 đúng, grid search 3 class) | Gộp `3b1e4f8`; UI Goal Planner Monte Carlo + form 2 dạng mục tiêu Q05; fix validate assetMap `c48c716` |
| B2-N13 | baby2 | BA: ĐẠT (vitest apps/api 37/37 lần đầu xanh từ B2-N04 — chạy đúng cwd apps/api) | Gộp develop; migration 0002 ADD COLUMN unit idempotent + snapshot/journal chain đúng |
| B2-N12 | baby2 | BA: ĐẠT (smoke SHB 10,650 cache; 6 ticker lạ OK; CafeF 2 req/60s) | Gộp `23bea1c`; full-board cache + 8 crypto history + CPI World Bank + Yahoo 5 năm; 11 CSV 2.3MB |
| B3-N11 | baby3 | BA: ĐẠT (smoke GRI 80 → P10 dẹt xuống; backward compat deep-equal) | Gộp `c2a71c8`; currentGri optional + điều chỉnh quanh mean (cải tiến đúng so spec) + validate + UI; 7 test mới |
| B2-N14 | baby2 | BA: ĐẠT (4 test mock; normalize khớp contract B3-N12 thật) | Gộp `25bbfe3`; Dashboard GRI card + dải gradient 3 vùng ngưỡng R16 + fetchGriCurrent |
| B3-N12 | baby3 | BA: ĐẠT (smoke CONTRACT {gri:49.82, threshold:26}; idempotent CSV 1 dòng) | Gộp `8825e14`; gri-daily.ts + GET /api/gri/current + Goal Planner auto-fill; GRI số thật đầu tiên 49.82 AMBER |
| B3-N13 | baby3 | BA: ĐẠT (smoke /api/gri/history rows:1 đúng) | Gộp develop; trang GRI drill-down #/gri + GET /api/gri/history + sparkline + nhãn beta; 414 dòng 5 file |
| B2-N15 | baby3 (thay baby2 VI-PHAM) | BA: ĐẠT (f1 .600→.750 +.150; sanity market không đổi kiểm chứng pipeline) | Gộp `21334ae`; CPI Macro ffill z-score không-lookahead; GIỮ bộ 3-trụ MVP ngưỡng 26 → plan v0.6 |
| B3-N14 | baby3 | BA: ĐẠT (smoke UI nhãn f1=.75 hiển thị, .60 biến mất) | Gộp `435776f`; nhãn beta nhất quán plan v0.6 |
| B3-N15 | baby3 | BA: ĐẠT (wrapper idempotent + plist lint OK; KHÔNG kích hoạt đúng luật) | Gộp `f70088e`; wrapper 52 dòng + launchd plist + README 3 bước — chờ sếp duyệt bật cron |
| B3-N17 | baby3 | BA: ĐẠT (P0 GRI stale ĐÓNG — smoke GRI 60.49 phiên 2026-11-06 qua auth) | Gộp develop; wrapper 4 nguồn fetch fail-gracefully timeout 120s + FireAnt END_DATE động + VN refresh +254 dòng |
| B3-N18 | baby3 | BA: ĐẠT (smoke UI ring render + fallback graceful) | Gộp develop; Quỹ dự phòng 6 tháng ring SVG + tooltip minh bạch + 2 test; Bộ G4 đóng |
| B3-N16 | baby3 | BA: ĐẠT (smoke 6/6: 401/200/login đúng; fix root cause journal chronology) | Gộp develop app_user scrypt + HMAC token 7 ngày + protect + CORS tighten + rate-limit; api vitest 52/52 | + bổ sung `5dee615` (.env.example + fix snapshot uuid)
| B3-N19 | baby3 | BA: ĐẠT (tái hiện gate: tsc ✓ eslint ✓ api 52/52 ✓ bash -n ✓; chạy thật không env → skip exit 0; tin thật chờ sếp bot @BotFather) | Gộp `8510534` (merge resolve wrapper giữ exit-0 gate + check env + timeout run_fetch); GRI Alert Telegram ngưỡng 51/76/Δ≥10, idempotent /tmp state 0600, env-only, .env.example commented-out |
| B3-N20 | baby3 | BA: ĐẠT (tái hiện develop: backtest 45/45 + tsc ×3 + eslint ✓; soi scored CSV hợp lý) | Gộp `1191f9f`; sentiment-lexicon 181 từ + negation + intensifier; sentiment_scored.csv 1208 dòng; ghi nhận 'Hết đà tăng' chấm sai — hạn chế rule-based đã khai báo README, R17b-LLM backlog |
| B3-N21 | baby3 | BA: ĐẠT (gate develop sau merge: backtest 52/52 + api 56/56 + tsc ×2 + eslint ✓; smoke engine thật pnl 2,2M/tax 8.400 khớp toán tay; route scope userId parameterized) | Gộp `90cc5eb`; engine FIFO 140 dòng + GET /api/tax-report + disclaimer bắt buộc; ghi nhớ: dist packages cũ sau merge → rebuild trước vitest (2 test fail giả đã xử lý) |
| B3-N23 | baby3 | BA: ĐẠT (gate develop: api 62/62 + tsc + bash + eslint ✓; contract optional không vỡ — gri.test 5/5) | Gộp `64ed64a`; sentiment_component cột mới backward compatible + wrapper bước chấm trước GRI; KẾT LUẬN GIỮ weight 0 theo Q09 — f1 0.857 đồng nhất mọi weight (tin phủ 128 ngày/5 năm); rerun lại khi data đủ sâu (CHỜ NHẬN dài hạn) |
| B3-N22 | baby3 | BA: ĐẠT (gate develop: web vitest 40/40 + tsc + vite build ✓; soi disclaimer từ response + BOM uFEFF + rỗng graceful) | Gộp develop (merge 3 file 454 dòng); UI trang Thuế #/tax + export CSV BOM — **H1/N4 ĐÓNG TRỌN** (engine 90cc5eb + UI), đón Q1 khai thuế |
| B3-N24 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 58/58 + tsc + eslint ✓; XÁC MINH registry: geopolitical/credit CÓ SẴN trong gri-backtest scoreDaily — không đặt tên mới; CLASS_DEFAULTS khớp thật) | Gộp develop (merge 3 file 247 dòng); mapping 10 class + validate 3 lỗi + nguồn từng dòng; G1 ĐÓNG — nền tảng G2/G3 |
| B3-N25 | baby3 | BA: ĐẠT (gate develop sau rebuild: api 65/65 + backtest 64/64 + tsc ×3 + eslint ✓; soi engine HHI 5 trụ đúng toán + route UUID regex chặt + net invested đúng nghiệp vụ) | Gộp develop (merge 6 file 449 dòng); engine X-Ray + GET /api/risk-xray + disclaimer không khuyến nghị — nền UI B3-N26 |
| B3-N26 | baby3 | BA: ĐẠT (gate develop: web vitest 44/44 + tsc + vite build ✓; soi warnings/disclaimer render từ response + graceful) | Gộp develop (merge 3 file 280 dòng); UI trang X-Ray #/xray + badge score 3 màu — **G2 ĐÓNG TRỌN** (engine B3-N25 + UI) |
| B3-N27 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 72/72 + api 69/69 + tsc + eslint ✓ — khớp đúng số báo; AC1 sensitivity EMPIRICAL market từ dataset VNINDEX 5 năm + conservative ghi rõ) | Gộp develop (merge 6 file 601 dòng); stress test theo trụ + GET /api/stress-test — nền UI B3-N28 |
| B3-N28 | baby3 | BA: ĐẠT (gate develop: web 50/50 + tsc + build ✓; P0 fix 3 điểm xác minh + GriPage crash thật đã chuyển http()) | Gộp develop (merge 8 file 336 dòng); UI stress + ErrorBoundary App + 401 fix — **BỘ G (G1-G4) ĐÓNG TOÀN BỘ**; P0 B3-N26 đóng lần 1/3 |
| B3-N29 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 83/83 + tsc + eslint ✓; normalizeHeader + parseDate validate 31/02 + ParseError không dừng file + assumptions đánh dấu) | Gộp `653adfc` (merge 3 file 529 dòng); parser 3 format CTCK — engine import sẵn sàng |
| B3-N30 | baby3 | BA: ĐẠT (gate develop: api 75/75 + tsc + eslint ✓; preview không ghi DB có test; all-or-nothing + ownership 404 + >50% 400) | Gộp develop (merge 3 file 364 dòng); API import preview + commit — nền UI B3-N31 |
| B3-N31 | baby3 | BA: ĐẠT (gate develop: web 55/55 + tsc + build ✓; wizard 3 bước + assumptions hiển thị + lỗi API graceful) | Gộp develop (merge 3 file 529 dòng); UI wizard #/import — **I1 ĐÓNG TRỌN** (parser+API+wizard, "Nhập liệu 1 ngày" sống) |
| B3-N32 | baby3 | BA: ĐẠT (gate develop: api 78/78 + web 55/55 + tsc ×2 + build ✓; 46M VND test khẳng định + unpriced tách riêng + rate meta minh bạch) | Gộp develop (merge 5 file 373 dòng); GET /api/portfolio/summary + Dashboard totalVND — **P0 multi-currency ĐÓNG** (MVP cut 1/3) |
| B3-N33 | baby3 | BA: ĐẠT (tái hiện develop SAU MERGE — chạy thật exit 0, dump 18K pg_restore đọc được; KHÔNG password; retention file giả; KHÔNG kích hoạt cron) | Gộp develop (merge 4 file 235 dòng); backup-db.sh + restore-db.sh + README — **P0 backup ĐÓNG** (MVP cut 2/3) |
| B3-N34 | baby3 | BA: ĐẠT (gate develop: api 84/84 + tsc + eslint ✓; AUTH_DISABLED warn 2 kênh; seed-admin KHÔNG hardcode OLD_USER_ID + cảnh báo nhóm đã có) | Gộp develop (merge 5 file 267+/48-); seed-admin-core tách test — **3/3 ĐIỀU KIỆN MVP CUT P0 ĐÓNG** (multi-currency + backup + hardening); pháp lý Q03(14) vẫn chờ sếp |
| B3-N35 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 91/91 + tsc ×2 + eslint ✓; auto-detect delimiter + map Loại 6 giá trị + TEMPLATE_CSV tự parse) | Gộp develop (merge 4 file 225+/19-); nguồn template TSV/CSV — SUPPORTED_SOURCES +template, API B3-N30 tự ăn không sửa |
| B3-N36 | baby3 | BA: ĐẠT (gate develop: web 58/58 + tsc + build ✓; sample khớp hằng số + flow nguyên vẹn test khẳng định body) | Gộp develop (merge 3 file 238 dòng + evidence file); UI option template — **I2 ĐÓNG → BỘ I ĐÓNG TOÀN BỘ** (I1+I2+I3) |
| B3-N37 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 94/94 + api 88/88 + web 59/59 + tsc + build ✓ — khớp số báo; disclaimer có test chống khuyến nghị; scope chặt 999M không lọt) | Gộp develop (merge 9 file 586 dòng); H2 so lãi suất ĐÓNG; VIỆC MỞ trình BA: tách class savings (DB chỉ có cash) — không khẩn |
| B3-N38 | baby3 | BA: ĐẠT (gate develop sau rebuild: api 92/92 + web 61/61 + tsc ×2 + build ✓ — khớp số báo; mốc revaluation KHÔNG phải created_at test chứng minh; dùng route có sẵn) | Gộp develop (merge 6 file 594 dòng); H3 nhắc định giá — **BỘ H ĐÓNG TOÀN BỘ** (H1+H2+H3) |
| B3-N39 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 101/101 + tsc + eslint ✓; deny-list test quét sản phẩm đầu tư — chuẩn R13; biên tuổi + dependents + idempotent) | Gộp develop (merge 4 file 427 dòng); LIFE_STAGES 8 mốc VN + suggestLifeStageGoals — nền API/UI B3-N40 |
| B3-N40 | baby3 | BA: ĐẠT (gate: web 65/65 + tsc ✓ — API vitest fail do DOCKER/POSTGRES CHẾT disk 99%, KHÔNG phải code; deny-list test web cả section) | Gộp develop (merge 7 file 476 dòng); API life-stage + UI Hành trình sống + điền form — **N7 ĐÓNG → BỘ N TRỌN (N1-N7)** |
| B3-N41 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 107/107 + web 66/66 + tsc ×2 ✓ — khớp số báo; engine PURE now-injected bắt bug UTC; worker tự dọn npm cache khi ENOSPC hợp lý) | Gộp develop (merge 10 file 579+/88-); weekly digest engine + route mỏng + card — N6/F3 ĐÓNG |
| B3-N42 | baby3 | BA: ĐẠT (BA soi trước 20:45 "GỘP ĐƯỢC" + cô ô tái hiện gate: web 71/71 + tsc + eslint + build ✓ — khớp số báo; 2 vấn đề đặc tả mơ hồ (chuông theo trạng thái, 4 nhãn band) xếp WP-c B3-N45, không chặn gộp) | Gộp `704cfe1` (merge 4 file 306+); F4 notification center in-app + localStorage per-user — **BỘ F ĐÓNG TOÀN BỘ (F1-F4)**; plan v0.7 các Bộ: G✓ I✓ H✓ N✓ F✓ + MVP cut 3/3 ✓ |
| B3-N43 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 109/109 + web 72/72 + api gri-stale 9/9 không-DB + tsc ×2 + eslint + build ✓ — khớp số báo; hằng chung 12 target 2 nơi khớp; countTradingDays biên cuối tuần; legacy CSV không crash; KHÔNG đụng NotificationCenter đúng chốt) | Gộp develop (merge 10 file 572+/29-); L1 refresh P2 động + hằng chung + WARN không tiến + L2 stale/staleDays/stalePillars + nhãn Dashboard/GriPage — nhắc BA: digest+chuông chưa nhúng stale → quyết ở B3-N45 |
| B3-N44 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 112/112 + web 73/73 + api 13/13 + tsc ×2 + eslint + build ✓ — khớp số báo; parity 1e-8 khớp tuyệt đối; nhãn f1 động từ response (test f1 0.61); backward-compat deep-equal; 0 marker; 602 <800) | Gộp develop (merge 9 file 469+/71-); L3 parity qua buildGriFactors() hàm chung + GRI_MODEL hằng engine — **E4 khép: con số hiển thị là mô hình đã backtest** |
| B3-N45 | baby3 | BA: ĐẠT (gate develop sau rebuild: shared 8/8 + backtest 121/121 + web 78/78 + tsc + eslint + build ✓ — khớp số báo; biên 51→nguy_co_cao E5 khép; đứng yên 5 phiên → 0 sự kiện E6 khép; id theo sự kiện; KHÔNG API mới) | Gộp develop (merge 13 file 762+/174-); L4 griBand một nguồn + L5 chuông sự kiện + stale vào digest/chuông — **BỘ L ĐÓNG TOÀN BỘ (L1-L5), E1-E6 đều khép** |
| B3-N43b | Cô ô (P0, tiền lệ B3-N09) | BA đã chẩn đoán bug 1; cô ô chạy thật lộ thêm bug 2+3 — smoke thật 12/12 target, data 30/10 → 19/11 | Gộp `d122010` (barrel + destructure + writeFileSync + test barrel chạy thật); **LUẬT 0.21 mới: WP sửa script phải smoke thật** |
| B3-N46 | baby3 | BA: ĐẠT (evidence 4 nguồn × 6 tiêu chí probe thật; phát hiện finfo BCTC chết 2020 — "HTTP 200 ≠ tươi" → hạ cấp; exit CafeF chính + 3 fallback; KHÔNG code/chi tiền/credential) | Gộp `905a30f` (evidence + research-log +29); **K0 ĐÓNG** — gate cho K2/K3; K2 chờ sếp + Q03(14) |
| B3-N48 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 131/131 + tsc + eslint ✓ — khớp số báo; biên 5 bậc đủ test; override + constraints 2 nhánh; deny-list không tên sản phẩm; barrel export đủ — đã học B3-N43b; 0 marker; 290/229 <800) | Gộp develop (merge 4 file 550+); J1 investor-profile engine PURE — nền cho J2 template / J3 nghiêng GRI |
| B3-N49 | baby3 | BA: ĐẠT (gate develop sau rebuild: backtest 140/140 + tsc + eslint ✓ — khớp số báo; backtest thật metrics finite + thứ tự rủi ro sanity; khong_crypto loại lớp đúng; khong_co_phieu_don_le không loại lớp (proxy) — quyết nghiệp vụ đúng; tiền gửi synthetic 6% vol≈0; 0 marker; 381/184 <800) | Gộp develop (merge 4 file 602+); J2 5 template ĐÃ BACKTEST — metrics + giả định + nhãn quá khứ |
