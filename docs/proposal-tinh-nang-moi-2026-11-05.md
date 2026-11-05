# Đề xuất tính năng mới — BA (2026-11-05)

| | |
|---|---|
| Người soạn | Anh BA |
| Tình huống | Sếp yêu cầu BA chủ động nghĩ tính năng mới (không chỉ chép đối thủ) |
| Cơ sở | 8 entry nghiên cứu (`research-log.md` 28/10→04/11); engine đã có trên develop: GRI factors + cron 16:30, transactions, Model Lab (backtest + Monte Carlo điều biến GRI), asset registry đa lớp |
| Nguyên tắc | (1) tận dụng engine sẵn có để rẻ; (2) khác biệt có bằng chứng (đối chiếu 0/8 đối thủ); (3) đúng persona VN (P1/P2/P3); (4) không vấp vùng đỏ pháp lý (không tín hiệu, không cam kết lợi nhuận) |

## Tóm tắt 7 đề xuất

| # | Tính năng | Persona | Effort | Ưu tiên đề xuất |
|---|---|---|---|---|
| N1 | **GRI Alert qua Telegram** (biến flagship thành chủ động chạm user) | P1 | 1 WP nhỏ | **P0 — làm ngay** |
| N2 | **"Rủi ro của TÔI" + X-Ray chồng lấn rủi ro** (A↔B, không đối thủ nào có) | P1/P2 | 2–3 WP | **P1 — Phase 1 đầu tiên** |
| N3 | **Quỹ dự phòng 6 tháng** (ring trên Dashboard) | P2/P3 | 1 WP nhỏ | P1 |
| N4 | **Báo cáo thuế + cổ tức CK VN** tự động từ giao dịch | P1 | 2 WP | P2 (đón mùa khai thuế) |
| N5 | **So sánh lãi suất sổ tiết kiệm** (bảng tham chiếu, không API) | P2/P3 | 1 WP | P2 |
| N6 | **Weekly digest** (email/PDF hoặc in-app) | mọi | 1–2 WP | P2 |
| N7 | **Life-stage goals timeline** (bản kế hoạch cuộc đời) | P2 | lớn | P3 — Phase 2 |

## N1 — GRI Alert qua Telegram (P0)

- **User story**: Là P1, tôi muốn nhận tin nhắn Telegram khi GRI vượt ngưỡng 51/76 hoặc nhảy ≥10 điểm/24h, để biết khi nào nên mở app xem lại danh mục — thay vì phải tự mở app mỗi ngày.
- **Vì sao giờ**: cron GRI 16:30 vừa kích hoạt (05/11) — pipeline chấm điểm sẵn 100%; chỉ cần thêm bước kiểm ngưỡng + gửi webhook sau khi ghi CSV. GRI hiện là tính năng "bị động" (user phải mở app) — alert biến nó thành kênh chủ động, đúng bài toán retention W4 (KPI mục 9).
- **Cách làm**: (1) user settings: opt-in + lưu chat_id (làm 1 lần qua bot `/start`); (2) sau bước chấm trong wrapper: so sánh GRI mới vs snapshot trước → vượt ngưỡng/nhảy đột biến → POST Telegram Bot API `sendMessage`; (3) wording bắt buộc: *"GRI hôm nay 52 (+11) — vượt ngưỡng Cảnh giác. Xem chi tiết: #/gri"* — **không** "nên bán/định vị lại" (vùng tư vấn).
- **Chi phí**: Telegram Bot API free — khớp chỉ đạo "dùng free" của sếp. Bot token = env var, không commit (giống FireAnt token).
- **AC phác**: opt-in/opt-out hoạt động; alert gửi đúng điều kiện (test 3 case: vượt 51, Δ≥10, không alert); wording có disclaimer; token từ env.
- **Điểm khác biệt**: 0/8 đối thủ có điểm rủi ro nào để alert — ta alert thứ mà không ai có.

## N2 — "Rủi ro của TÔI" + X-Ray chồng lấn rủi ro (P1)

- **User story**: Là P1/P2, tôi muốn thấy danh mục của mình nhạy với những yếu tố rủi ro nào (VN equity, vàng, lãi suất, FX, crypto) và bị trùng lấn ở đâu, để biết điểm mù của mình — không chỉ thấy % phân bổ theo loại tài sản.
- **Vì sao mạnh — 3 tầng giá trị**:
  1. **Factor mapping**: mỗi AssetItem → bảng risk factors (cổ phiếu VN/VN30 ETF → equity VN; SJC/GC → vàng+USD; USD tiết kiệm → FX; BTC/ETH → crypto risk-on; cổ phiếu ngân hàng + trái phiếu → credit/lãi suất VN). % danh mục nhạy từng factor.
  2. **X-Ray chồng lấn** (Morningstar X-Ray style — chưa app nào VN có): phát hiện "ETF VN30 + VCB + MBB + Techcombank = 61% danh mục cùng nhạy lãi suất VN" — người dùng thường không thấy điều này khi nhìn theo class.
  3. **Stress test theo trụ GRI**: "nếu trụ Market lên 70 → dự kiến danh mục −18%" — nối thẳng vào GRI đã backtest (f1=.75), đúng tinh thần "tin này ảnh hưởng gì đến túi tiền tôi?" (câu hỏi số 1 mục 2 plan).
- **Tại sao ta làm được mà đối thủ không**: ta là app duy nhất có cả asset registry đa lớp (A) LẪN điểm rủi ro có ngữ cảnh (B). FireAnt có phân tích nhưng không có danh mục đa tài sản; Kubera có đa tài sản nhưng không có risk engine.
- **Cách làm**: bảng mapping tĩnh (BA soạn, review theo quý) + engine gộp factor weights theo tỷ trọng giá trị + UI trang mới (bar chart factors + bảng chồng lấn + 3 kịch bản stress). Nối vào engine factors sẵn có của gri-backtest.
- **Effort**: 2–3 WP (mapping + API + UI). Đây là đề xuất tôi xếp cao nhất về **giá trị dài hạn** — nó là hào phòng khó copy nhất (cần cả A lẫn B cùng đúng).
- **Nhãn bắt buộc**: "ước tính theo bảng mapping tham khảo — không phải dự đoán lỗ/lãi".

## N3 — Quỹ dự phòng 6 tháng (P1, nhỏ)

- **User story**: Là P3, tôi muốn app cho biết quỹ dự phòng của tôi đủ mấy tháng chi tiêu, để biết tôi có nên đầu tư thêm hay phải giữ tiền trước.
- **Cách làm**: từ Transaction (có sẵn) tính chi tiêu trung bình 3 tháng → so với số dư class Tiền mặt + Tiết kiệm → ring progress trên Dashboard ("đủ 4,2/6 tháng") + gợi ý nguyên tắc 6 tháng. Lưu ý: lãi đầu tư/cổ tức không tính vào quỹ (chỉ tiền thanh khoản).
- **Tại sao**: MISA MoneyKeeper dừng ở chi tiêu, không có đoạn "chi tiêu → số dư thanh khoản → sẵn sàng đầu tư" (đã ghi research-log 29/10). Chi phí gần bằng 0, giá trị cảm nhận cao cho P3 (người mới sợ rủi ro nhất).
- **AC phác**: ring Dashboard + số tháng; cập nhật realtime khi thêm giao dịch; tooltip giải thích cách tính (không hộp đen).

## N4 — Báo cáo thuế + cổ tức CK VN (P2)

- **User story**: Là P1, tôi muốn app tổng hợp thuế bán 0,1% tôi đã nộp, cổ tức đã nhận, lãi/lỗ thực hiện trong năm từ các giao dịch tôi đã nhập, để mùa khai báo thuế không phải tự cộng tay.
- **Cách làm**: aggregate từ `Transaction` (loại sell/fee/dividend) theo năm → trang Báo cáo + export CSV. Không kết nối cơ quan thuế — chỉ tổng hợp dữ liệu người dùng (an toàn pháp lý).
- **Tại sao**: TCBS/SSI chỉ báo cáo cho tài sản lưu ký tại hệ họ; ta tổng hợp MỌI nguồn (đúng khác biệt A toàn-địa). Mùa khai thuế (Q1) là mùa thu hút.
- **AC phác**: tổng thuế bán theo năm; tổng cổ tức theo mã; lãi/lỗ thực hiện FIFO; export CSV.

## N5 — So sánh lãi suất sổ tiết kiệm (P2)

- **User story**: Là P2, tôi có 200 triệu sổ tiết kiệm lãi 4,7%/năm — app cho biết ngân hàng nào đang trả cao hơn và chuyển đi lãi thêm bao nhiêu.
- **Cách làm**: user nhập lãi suất sổ hiện tại (hoặc chọn ngân hàng từ **bảng tham chiếu team tự cập nhật theo quý** — tránh R-G2 API trả phí) → so + tính chênh lệch VND/năm trên số dư tiết kiệm thực tế của user.
- **Tại sao**: sổ tiết kiệm là class lớn nhất của P2/P3 Việt Nam nhưng chưa app nào nhắm; bài toán "chuyển sổ" là quyết định đơn giản, giá trị tiền thật, không cần dự đoán giá.
- **Rủi ro**: bảng lãi suất cần upkeep — trách nhiệm BA ghi vào quy trình rà hàng quý; hiển thị "ngày cập nhật bảng" (quan sát được).

## N6 — Weekly digest (P2)

- **User story**: Là user bận, tôi muốn mỗi sáng thứ 7 nhận tổng hợp: tài sản ròng Δ tuần, GRI Δ tuần + 1 sự kiện lớn trong tuần (events R14), tiến độ mục tiêu — để app sống trong đầu tôi dù không mở hằng ngày.
- **Cách làm**: cron thứ 7 08:00 → render digest → (a) in-app: trang Digest (free, làm trước); (b) email: cần SMTP/Resend — có chi phí nhỏ → **CẦN SẾP** lúc đó.
- **Lý do**: retention loop cho user ít mở app; tận dụng sẵn GRI cron + events R14 + Dashboard aggregate.

## N7 — Life-stage goals timeline (P3 — Phase 2)

- **User story**: Là P2, tôi muốn lập nhiều mục tiêu trên trục thời gian cuộc đời (mua nhà 2027, quỹ học con 2030, nghỉ hưu 2045) — mỗi mục tiêu chạy Monte Carlo riêng, tổng đóng góp không vượt khả năng thu nhập.
- **Tại sao Phase 2**: mở rộng C4/C5 thành "bản kế hoạch cuộc đời" — Kubera (estate) + Monarch Plus (forecasting) xác nhận hướng này có người trả ở tier cao; làm sau khi C đơn-mục tiêu được dùng thật. Đây là tính năng giữ P2 ở lại lâu dài.

## Hai thứ tôi chủ động KHÔNG đề xuất (kỷ luật BA)

1. **Tín hiệu mua/bán / gợi ý mã cụ thể** — vùng đỏ pháp lý (SSC cảnh báo, bài học Finstock 04/11); plan đã chốt tư thế "công cụ tham khảo".
2. **AI forecast giá** — Q06 đã chốt "không dự đoán giá"; Monte Carlo + dải P10/P50/P90 là trần của những gì ta nói về tương lai.

## Trình tự đề xuất cho sếp

1. **N1 (Telegram alert)** — 1 WP nhỏ, free, tận dụng cron vừa bật → giao baby3 ngay.
2. **N3 (Quỹ dự phòng)** — 1 WP nhỏ → baby2 khi sống lại (hoặc baby3).
3. **N2 (Rủi ro của TÔI + X-Ray)** — 2–3 WP, Phase 1 mở màn — đây là "tính năng để kể chuyện" tiếp theo sau GRI.
4. N4/N5/N6 vào Phase 1–2 theo mùa (N4 đón Q1 khai thuế).
5. N7 giữ Phase 2 roadmap.

— Anh BA, 2026-11-05
