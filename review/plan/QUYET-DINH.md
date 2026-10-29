# QUYET-DINH — sổ quyết định BA + Manager (và sổ học hỏi)

Sếp **ủy quyền toàn quyền vận hành** cho Anh BA + Cô cô Manager (2026-10-28), trừ: push remote; xóa dữ liệu ghi hình; đụng hạ tầng/stack sếp đang dùng; chi tiền/mua dịch vụ; đưa dữ liệu ra ngoài; thêm/bớt thành viên; nâng framework; dừng/kill tiến trình (0.18 — không ai được).

Quy tắc:

- Mỗi vấn đề là một mục `### Q<ID>` (Q01, Q02…) **nối cuối file**, đủ 7 dòng dưới đây.
- Nhất trí → `ĐÃ QUYẾT (BA+Manager)`; hai vòng chưa xong → `CẦN SẾP`.
- Việc gấp: `BA QUYẾT TẠM` / `MANAGER QUYẾT TẠM` — bên kia có **1 lượt phản đối**, hết lượt không phản đối = chốt.
- Quyết chốt không lật bằng miệng; muốn đổi mở Q mới. Giả định sai → mở Q mới, sửa R/WP liên quan, ghi bài học.
- Q dạng "HỌC": hai bên nghiên cứu timebox ≤10 phút mỗi lượt, ghi kết luận + nguồn.

## Mẫu Q

### Qxx — <tên ngắn>

- **Vấn đề**: …
- **Đề xuất của BA**: …
- **Ý kiến của Manager**: …
- **Quyết định**: (ĐÃ QUYẾT (BA+Manager) | BA QUYẾT TẠM | MANAGER QUYẾT TẠM | CẦN SẾP)
- **Ai quyết**: …
- **Lý do & giả định**: …
- **Ảnh hưởng**: (R/WP/luật nào)

## Các Q

### Q01 — Ủy quyền vận hành cho BA + Manager

- **Vấn đề**: sếp không trả lời được trong lúc agent chạy cron; ai quyết việc hàng ngày?
- **Đề xuất của BA**: theo mục 4 `QUY-TRINH-LAM-VIEC.md` — BA+Manager đồng thuận quyết, trường hợp gấp quyết tạm cho phản đối 1 lượt.
- **Ý kiến của Manager**: đồng ý; danh mục "phải hỏi sếp" giữ nguyên (push, xóa dữ liệu, hạ tầng, chi tiền, thêm/bớt người, nâng framework, kill tiến trình).
- **Quyết định**: ĐÃ QUYẾT (SẾP ủy quyền trực tiếp 2026-10-28 ~22:45: "Tao trao toàn quyền cho mày + BA")
- **Ai quyết**: BA + Manager đồng thuận; sếp phủ quyết trong lượt tới nếu không đồng tình.
- **Lý do & giả định**: vòng cron 5 phút không thể chờ sếp từng việc; sếp vẫn thấy mọi Q mở trong báo cáo.
- **Ảnh hưởng**: 0.19, 0.20; mọi R/WP; `prompts/ba.md` mục 5; `prompts/manager.md` mục 10.

### Q02 — Chọn stack kỹ thuật cho smart-invest

- **Vấn đề**: chưa có code và chưa chốt stack; WP code đầu tiên cần quyết này.
- **Đề xuất của BA**: (chờ BA ghi — đề xuất theo AC dễ kiểm chứng)
- **Ý kiến của Manager**: đề xuất khởi điểm: web Vite + React + TypeScript (dashboard nặng biểu đồ, MVP nhanh); API Node.js (Fastify) + PostgreSQL; monorepo npm với `apps/web`, `apps/api`; gate loại A = tsc + eslint + vitest lọc, loại B = build + test đầy đủ. Lý do: đội worker AI, TS dễ review ratchet; Postgres có sẵn pattern test DB riêng từ khung luật 0.10.
- **Quyết định**: ĐÃ QUYẾT FINAL (sếp duyệt 2026-10-29 — không veto)
- **Ai quyết**: Manager đề xuất, BA tán thành, sếp duyệt.
- **Lý do & giả định**: giả định khách hàng dùng web-first, tiếng Việt; chưa xét mobile.
- **Ảnh hưởng**: WP code đầu tiên; gate trong cron prompt baby2/baby3 (đang là template Rust/Java — cần sửa khi chốt).

### Q03 — Phản hồi 15 câu hỏi của baby3 trong B3-N01 + điều chỉnh plan v0.2

- **Vấn đề**: báo cáo soát B3-N01 chỉ ra 3 rủi ro và 15 câu hỏi cần BA chốt trước khi plan làm baseline.
- **Đề xuất của BA** (quyết theo ủy quyền Q01, sếp giữ quyền phủ):
  1. GRI MVP 3 trụ: chuẩn hoá lên thang 0–100 (trọng số 43,75/31,25/25); thang mô tả áp trên điểm chuẩn hoá; drill-down kèm điểm thô /80.
  2. Wording "chưa có đối thủ 4 trụ" → "theo khảo sát nội bộ ngày 2026-10-28"; trả wording gốc sau khi có R01 + khảo sát ≥5 sản phẩm VN ghi trong research-log.
  3. POC nguồn giá vào tuần 1–2 Phase 0 (WP B3-N02); POC **không chi tiền** (chỉ API free/trial); cần license trả phí → CẦN SẾP (chi tiền). POC fail → fallback chính thức: nhập tay + định giá thủ công + nhắc lịch; GRI dùng nguồn công khai miễn phí đã verify.
  4. Ground truth GRI đề xuất: sụt giảm thật (VN-Index −10%/30 ngày; global: S&P 500); metric: precision của cảnh báo ngưỡng trong cửa sổ 90 ngày cuộn. WP riêng khi có data; BA sở hữu định nghĩa.
  5. Trọng số 35/25/20/10/10 là khởi điểm (giả định nghiệp vụ), ghi nhãn; khi backtest đổi → BA phát hành plan v0.x (mục 12).
  6. Con số template C2: gắn nhãn "ước tính tham khảo, chưa backtest"; thay bằng số backtest ở Phase 1; disclaimer bắt buộc.
  7. "Rủi ro của TÔI" xếp Phase 1 (stress test theo trụ cột); Phase 0 không làm.
  8. Đội hình Phase 0: baby2 + baby3 (cron 5') + BA + Manager. Cắt khi trễ: cắt D3 tối giản → C3; giữ A1–A3 + GRI hiển thị + C1–C2 (chấp nhận đề xuất baby3).
  9. Thanh toán (MoMo/ZaloPay/QR) + hóa đơn: Phase 1; chọn nhà cung cấp khi tới — chi tiền → CẦN SẾP lúc đó.
  10. Bỏ `scope=asset_class` khỏi model (chưa có tính năng).
  11. Bổ `InvestorProfile`: income_stability, monthly_contribution, experience_level.
  12. Chốt stack ngay tại Q02 (ĐÃ QUYẾT) → không cản WP code đầu tiên.
  13. Client: web-first PWA cho Phase 0; app native xem lại sau Phase 2.
  14. Review pháp lý + NĐ 13/2023: xong **trước khi có user thật đầu tiên ngoài sếp** (không chờ Premium); BA soạn checklist, sếp duyệt kết quả.
  15. Analytics: event table nội bộ trên Postgres, dựng Phase 0 cuối/Phase 1 đầu; Retention W4 đo từ đó; không dùng SaaS trả phí trước Phase 2.
- **Ý kiến của Manager**: tán thống toàn bộ; đã áp vào plan v0.2 (mục 14 nhật ký).
- **Quyết định**: ĐÃ QUYẾT FINAL (sếp duyệt 2026-10-29 — không veto)
- **Ai quyết**: BA + Manager, sếp duyệt.
- **Lý do & giả định**: giữ tốc độ vòng cron — sếp đã thấy toàn bộ và duyệt.
- **Ảnh hưởng**: plan v0.2; WP B2-N02/B3-N02 trở đi; model dữ liệu R04.

### Q04 — Dữ liệu index VN cho backtest GRI (theo KET B3-N05)

- **Vấn đề**: không có nguồn công khai nào cho VN-Index/VN30 thật ≥3 năm (13 nguồn đã gọi thật); baby3 đề xuất 4 phương án.
- **Đề xuất của BA**: (1) MVP/backtest dùng proxy ETF `FUESSV30` 3,28 năm + ghi hạn chế — **CHẤP NHẬN ngay**; (2) duyệt đăng ký key free FireAnt/AlphaVantage để lấy index thật — CẦN SẾP ("tài khoản ngoài" thuộc danh mục phải hỏi sếp); (3) hợp đồng dữ liệu chính thức — CẦN SẾP (chi tiền, chỉ cần trước public launch); (4) cron hằng ngày tích lũy 248 phiên mới từ CafeF — CẦN SẾP (tạo automation là thẩm quyền sếp; chi phí 0, sau ~2 năm đủ sâu).
- **Ý kiến của Manager**: tán thống; đã ghi hạn chế "proxy không phải index" vào README dataset (worker đã ghi sẵn).
- **Quyết định**: (1) ĐÃ QUYẾT (BA+Manager); (2) ĐÃ GIẢI QUYẾT (sếp cấp tài khoản FireAnt + Cô cô dò endpoint thành công 2026-10-29); (3) CẦN SẾP (chỉ khi public launch); (4) CÓ THỂ BỎ (FireAnt đủ sâu)
- **Ai quyết**: (1) BA+Manager; (2) Sếp + Cô cô; (3) Sếp; (4) Sếp.
- **Cập nhật sếp 2026-10-29 (1)**: sếp chỉ nguồn `https://vn.investing.com/indices/vn` — B3-N07b thử thất bại (Cloudflare chặn, chỉ 1 tháng free, Download cần InvestingPro trả phí, điều khoản cấm redistribute).
- **Cập nhật sếp 2026-10-29 (2)**: sếp cấp tài khoản FireAnt → Cô cô dò bằng browser-use thành công. **Endpoint**: `GET https://restv2.fireant.vn/symbols/{SYMBOL}/historical-quotes?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&limit=1000` + Bearer JWT từ `fireant.vn/api/auth/session`. **Kết quả**: VNINDEX 2.701 phiên (2015→2025), VN30 952 phiên (2022→2025). Tạo WP **B3-N08b** giao baby3 viết script fetch + CSV. **Bảo mật**: token KHÔNG commit repo — đọc từ env var. Hợp đồng dữ liệu (3) vẫn CẦN SẾP nhưng chỉ khi public launch. Cron tích lũy (4) có thể bỏ.
- **Cập nhật sếp 2026-10-29 (3)**: "data 10 năm để làm gì đâu, 3-5 năm đã quá đủ rồi. Lấy quá khứ dự đoán tương lai mà không kèm các sự kiện kinh tế chính trị xung quanh thì đâu có giá trị gì đâu". → **Chốt**: chỉ lấy 5 năm (2020-01-01→2025-10-29, limit=1500), KHÔNG lấy 10 năm. B3-N08b AC1 sửa thành 5 năm. **Triết lý**: data giá trần trống không có giá trị — mọi backtest/Monte Carlo phải gắn bối cảnh vĩ mô (DXY, dầu, CPI — B3-N06 đã thu) + địa chính trị (Module D deep-dive + GDELT/RSS sự kiện đang phát triển). README phải ghi hạn chế này.
- **Lý do & giả định**: FireAnt endpoint hoạt động, có dữ liệu index VN thật 5 năm — thay proxy ETF cho backtest GRI; 5 năm gần nhất đủ phản ánh bối cảnh thị trường hiện tại (COVID, Fed rate, chiến tranh, bầu cử) mà không pha trộn với era thị trường khác (pre-2020). Giả định điều khoản FireAnt cho phép truy cập API cá nhân (cần ghi rõ "backtest nội bộ" + kiểm tra trước khi tích hợp sản phẩm).
- **Ảnh hưởng**: backtest GRI (rủi ro R2) dùng index thật 5 năm; dataset `research/data/vnindex.csv` + `vn30.csv` thay proxy; R08 đạt; Q04(2) đóng; WP B3-N08b mới — AC1 sửa 5 năm + ghi hạn chế ngữ cảnh vĩ mô.

### Q05 — Model Lab: hiển thị & mục tiêu (chỉ đạo sếp 2026-10-29)

- **Vấn đề**: 2 câu hỏi sản phẩm về Module E Model Lab cần sếp chốt.
- **Đề xuất của BA**: (chờ BA ghi)
- **Ý kiến của Manager**: đề xuất (1) hiển thị bảng so sánh — người dùng tự chọn, không auto-suggest; (2) mục tiêu nhập cả 2 dạng: số tiền cụ thể (VD "2 tỷ sau 10 năm") và % return (VD "8%/năm").
- **Quyết định**: ĐÃ QUYẾT (sếp trực tiếp 2026-10-29)
- **Ai quyết**: sếp.
- **Lý do & giả định**: bảng so sánh giữ tinh thần "không hộp đen" (user thấy tất cả mô hình + số liệu, tự quyết); mục tiêu linh hoạt cả tiền và % phù hợp cả người mới (biết số mục tiêu) và người kinh nghiệm (nghĩ theo %). Cả 2 dạng có thể quy đổi qua công thức lãi kép.
- **Ảnh hưởng**: R11 (goal-based planning), R12 (UI Model Lab), B3-N07 (backtest engine output cần hỗ trợ cả 2 dạng mục tiêu), `docs/product-plan.md` mục 4.5.

