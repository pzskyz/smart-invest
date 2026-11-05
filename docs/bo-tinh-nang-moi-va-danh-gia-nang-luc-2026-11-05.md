# Bộ tính năng mới & Đánh giá khả năng đáp ứng sản phẩm — BA (2026-11-05)

| | |
|---|---|
| Người soạn | Anh BA |
| Tình huống | Sếp: "cả tuần không đề xuất được bộ tính năng nào? hay đánh giá khả năng đáp ứng của sản phẩm với tính năng đề xuất gì cả" → tài liệu này trả lời cả hai |
| Bằng chứng nền | Browser nghiệm thu thật 05/11 (login, multi-user isolation, Dashboard); 34 WP trên develop; 10 entry nghiên cứu 28/10→05/11 |

## Phần 1 — Đánh giá khả năng đáp ứng HIỆN TẠI (chứng thực bằng browser thật 05/11)

Trạng thái này tôi tự kiểm trên trình duyệt (không đọc báo cáo), máy dev đang chạy web :5173 + api :3001:

| Module | Đã chạy thật (bằng chứng browser/API) | Chưa có (lỗ hổng) | Độ phủ MVP |
|---|---|---|---|
| **A — Quản lý tài sản** | Login → Dashboard tổng 123.475.200 ₫, phân bổ 5 class, danh sách tài sản per-user; CRUD + auto-quote (CafeF CK, CoinGecko crypto) | Import CSV (A2), hộ gia đình A6 (mới có nhóm, chưa share), **quy đổi đa tiền tệ** (Dashboard đang "cộng ngang" USD/VND — có cảnh báo ⚠️ nhưng tổng sai ngữ nghĩa), định giá vàng SJC (R-G1 — nhập tay) | **~75%** |
| **B — GRI** | Cron 16:30 kích hoạt + kickstart-verified; API `/gri/current` trả 49,82 (phiên 10-28); trang `#/gri` drill-down + sparkline | **⚠️ P0 phát hiện hôm nay: GRI stale** — cron chấm từ dataset TĨNH (giá dừng 10-28) → không refresh giá thì GRI mãi 10-28; card lúc đầu "Chưa có dữ liệu" (trang cũ thiếu auth header — đã hết sau merge B2-N16) | **~85%** (sau khi sửa F1 thì 95%) |
| **C — Đề xuất cá nhân hoá** | Goal Planner Monte Carlo **điều biến GRI** (P10/P50/P90 + successProbability); auto-fill GRI | Questionnaire C1 (UI), template C2 (UI), quy tắc C3, gap analysis C4, kịch bản C5 — chỉ có engine, chưa có UI hồ sơ | **~55%** |
| **D — Phân tích sâu** | — | Toàn bộ D1–D5 (chưa bắt đầu; cần nguồn tài chính doanh nghiệp) | **0%** |
| **E — Model Lab** | Backtest + so sánh N mô hình + benchmark + Goal Planner + neo sự kiện 38 điểm | E3 walk-forward UI nâng cao | **~90%** |
| **Nền tảng** | Auth trọn gói (backend + frontend, smoke 6/6 + browser-verify), multi-user isolation thật (ba-check 0 nhóm ≠ sep 5 tài sản), rate-limit, migration | Deploy/public, Telegram/email channel, backup | **~80%** |

**Kết luận khả năng đáp ứng**: sản phẩm ĐỦ NỀN để nâng cấp từ "demo" lên "sản phẩm cá nhân dùng được" — 3 lỗ lớn nhất theo thứ tự: (1) **GRI stale** (P0, sửa 1 WP), (2) **multi-currency normalize** (sai ngữ nghĩa con số tổng — P0 về độ tin), (3) auth UI vừa đóng (đã xong).

## Phần 2 — 3 BỘ TÍNH NĂNG MỚI (feature sets) + khả năng đáp ứng từng bộ

### Bộ F — "Cảnh báo sống" (Alert & Freshness) — làm NGAY

> Ý tưởng trung tâm: GRI không chỉ hiển thị mà **tự vận hành và chủ động chạm user**. Đây là bộ biến flagship từ "trang web" thành "trợ lý".

| WP | Tính năng | Nền tảng sẵn | Còn thiếu | Effort |
|---|---|---|---|---|
| F1 | **Refresh dataset giá trong cron GRI** (CafeF/CoinGecko/Yahoo fetch scripts đã có sẵn dạng one-off — nối vào wrapper trước bước chấm) | Scripts fetch đã viết (B2-N11/B2-N12), cron đã bật | Wire 3 scripts vào wrapper + xử lý fail gracefully | **Nhỏ (1 WP)** — sửa luôn P0 GRI stale |
| F2 | **Telegram alert** (N1): GRI vượt 51/76 hoặc Δ≥10/24h → tin nhắn opt-in | Cron + ngưỡng đã chốt; Bot API free | Bot token env + settings opt-in + wording | Nhỏ (1 WP) |
| F3 | **Weekly digest** (N6): sáng thứ 7 — tài sản Δ, GRI Δ + 1 sự kiện R14, tiến độ mục tiêu | Aggregate API + events sẵn | Template + in-app page (email → CẦN SẾP chi phí) | Nhỏ–trung (1–2 WP) |
| F4 | **Notification center in-app** (chuông 🔔 — lịch sử alert) | — | Bảng + UI | Trung |

**Khả năng đáp ứng: CAO (~2 tuần)** — không cần nguồn dữ liệu mới, không chi tiền (F1–F4 trừ email).

### Bộ G — "Rủi ro cá nhân" (hợp A×B) — mở Phase 1

> Ý tưởng trung tâm: trả lời câu hỏi số 1 của người dùng — "tin này ảnh hưởng gì đến TÚI TIỀN của tôi?" — bằng cách gắn danh mục thật vào engine rủi ro đã backtest.

| WP | Tính năng | Nền tảng sẵn | Còn thiếu | Effort |
|---|---|---|---|---|
| G1 | **Bảng mapping tài sản → risk factors** (BA soạn + review): VN equity, vàng, lãi suất/FX, crypto, credit | Factor engine của gri-backtest | Bảng mapping + upkeep quy trình | Nhỏ |
| G2 | **X-Ray chồng lấn**: "ETF VN30 + 3 CP ngân hàng = 61% cùng nhạy lãi suất VN" | Aggregates giá trị theo class (Dashboard) | Engine gộp weights + phát hiện trùng lấn | Trung |
| G3 | **Stress test theo trụ GRI**: "trụ Market lên 70 → danh mục dự kiến −x%" — neo vào backtest f1=.75 | GRI sub-scores + sensitivity từ backtest | Mô hình chuyển điểm trụ → % danh mục (tham khảo, có nhãn) | Trung |
| G4 | **Quỹ dự phòng 6 tháng** (N3): ring Dashboard | Transactions + class Tiền mặt/Tiết kiệm | Aggregation + ring UI | Nhỏ (1 WP) |

**Khả năng đáp ứng: CAO–TRUNG (~3–4 tuần)** — đây là **hào phòng khó copy nhất** (cần cả A đa tài sản lẫn B risk engine — 0/8 đối thủ có cả hai). Nhãn bắt buộc: "ước tính theo mapping tham khảo".

### Bộ H — "Gia sản VN thực dụng" — Phase 1–2, đón mùa

| WP | Tính năng | Nền tảng sẵn | Còn thiếu | Effort |
|---|---|---|---|---|
| H1 | **Báo cáo thuế + cổ tức + lãi/lỗ FIFO** theo năm (N4) — đón mùa khai thuế Q1 | Transaction đầy đủ (buy/sell/fee/dividend) | Aggregation theo năm + export CSV/PDF | Trung (2 WP) |
| H2 | **So lãi suất sổ tiết kiệm** (N5) — bảng tham chiếu team upkeep theo quý | Class Tiết kiệm + số dư | Bảng lãi suất (manual, ghi ngày cập nhật) + UI so | Nhỏ (1 WP) |
| H3 | **Nhắc định giá lại** tài sản manual (BĐS/đồ quý) theo chu kỳ + lịch sử revaluation | `valuation_mode=manual` + Transaction revaluation (đã có type) | Reminder cron + UI lịch sử | Nhỏ |

**Khả năng đáp ứng: CAO (~2–3 tuần)** — thuần tổng hợp dữ liệu người dùng, không nguồn mới, không rủi ro pháp lý (chỉ báo cáo, không khuyến nghị).

## Phần 3 — Trình tự khuyến nghị & điều kiện MVP cut

1. **Tuần này**: F1 (sửa P0 GRI stale) + N3/G4 (quỹ dự phòng) — 2 WP nhỏ, free → giao baby3 ngay (đang rảnh).
2. **Tuần kế**: F2 Telegram alert + F4 notification center → Bộ F đóng.
3. **Mở Phase 1**: Bộ G (G1→G2→G3) — "tính năng để kể chuyện" tiếp theo sau GRI.
4. **Theo mùa**: H1 trước Q1 khai thuế; H2/H3 xen kẽ.
5. **MVP cut đề xuất**: A + B (sau F1) + C (Goal Planner) + E + Auth + Bộ F — **chưa cần D và Bộ H**. Điều kiện trước user thật ngoài sếp: review pháp lý Q03(14) + multi-currency normalize + backup DB.

## Phụ lục — 3 phát hiện vận hành hôm nay (tác động trực tiếp tới khả năng đáp ứng)

1. **P0 — GRI stale**: cron chấm từ dataset tĩnh (giá dừng 2026-10-28) → F1 là điều kiện sống còn của flagship.
2. **P2 — seed-admin footgun**: admin thứ 2 tạo sau lấy nhóm dữ liệu cũ của admin trước (bằng chứng: seed `ba-check` lấy 2 nhóm của `sep` — đã trả lại bằng SQL) → WP nhỏ sửa seed (chỉ nhận nhóm của OLD_USER_ID, cảnh báo khi gán).
3. **P3 — AUTH_DISABLED startup warning**: log cảnh báo khi bật để tránh quên unset lên prod.
4. **B2-N16 nghiệm thu ĐẠT qua browser**: guard + login (requestSubmit) + logout + multi-user isolation ✓; lỗi click trong IAB automation là artifact (requestSubmit chứng minh wiring đúng) — không phải bug sản phẩm.
