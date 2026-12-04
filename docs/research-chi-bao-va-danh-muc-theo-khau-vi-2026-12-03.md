# Nghiên cứu: chỉ báo bối cảnh theo lớp tài sản & xây danh mục theo khẩu vị (2026-12-03)

> Tài liệu nghiên cứu nội bộ. Mọi số liệu là **mô phỏng trên dữ liệu quá khứ** trong `research/data` — không cam kết kết quả tương lai, không phải tư vấn đầu tư. Không nêu tên mã/quỹ/ngân hàng; "lớp tài sản" dùng chỉ số tổng làm proxy.
> Ký hiệu: **đ%** = điểm phần trăm tỷ trọng; **IS** = 2020–2022; **OOS** = 2023–2025; **holdout 2026** = 01/01–03/12/2026 (dữ liệu chưa từng dùng khi chọn tham số).

## 1. Tóm tắt khuyến nghị

- **Không chỉ báo nào cải thiện có ý nghĩa thống kê**: ΔSharpe trung bình 2020–25 chỉ từ −0,06 đến +0,11 (6 năm, 1 khủng hoảng nhanh 2020 + 1 thị trường giá xuống VN 2022); KTC 90% bootstrap của 4/6 ứng viên tốt nhất chứa 0. Chỉ báo chỉ nên là **bối cảnh hiển thị + nghiêng nhỏ ±5 đ% trong dải**, mặc định TẮT cho người dùng tự bật.
- **Đáng sản phẩm hoá (3)**: (1) **VIX > 25 → giảm cổ phiếu VN+Mỹ 5 đ%** (ΔmaxDD −1,3 đ% TB, 5/5 bậc ΔSharpe > 0, bền với ngưỡng 20–35); (2) **Cổ phiếu VN dưới MA200 → giảm 5 đ%** (chỉ chiều phòng thủ; 5/5 bậc, bền với MA100–250, turnover thấp); (3) **USD/VND tăng > 2%/6 tháng → tăng vàng 5 đ%** (5/5 bậc, OOS +0,01, 2026 +0,16, KTC 90% [0,00; 0,11]).
- **GRI**: giữ làm bối cảnh hiển thị; **không bật nghiêng tự động mỗi tháng** như J3 hiện tại — đổi band 37/71 tháng, turnover 66%/năm (≈4× tĩnh), ΔSharpe TB −0,01, OOS −0,11. Nếu nghiêng: yêu cầu band nguy cơ **2 tháng liên tiếp** (full +0,05…+0,13 nhưng OOS âm ở cả 5 bậc — vẫn để ở chế độ thử nghiệm).
- **Loại**: xu hướng vàng, DXY → vàng (0/5 bậc), percentile biến động CP VN (0/5), sụt-từ-đỉnh thuận chiều (0/5), xu hướng 2 chiều/crypto/4 lớp (IS tốt, OOS âm −0,10…−0,23 — dấu hiệu quá khớp), lãi thực tiền gửi (chỉ 3 quyết định năm, lãi gửi giả định cố định → kết quả là trùng hợp). **Chưa đo**: P/E VN-Index, dòng vốn ngoại (`foreign_flow.csv` rỗng), trái phiếu.
- **Danh mục theo bậc**: giữ **midpoint tĩnh J2 + kiểm tra cân bằng lại theo quý, nhắc khi lệch ≥ 3–5 đ%**. Với rebalance định kỳ, cả 5 bậc giữ maxDD 2020–11/2026 trong ngưỡng (3,8 / 7,6 / 12,4 / 19,8 / 26,6% so 5/10/20/35/50%); **không rebalance thì bảo_thủ (9,6%) và thận_trọng (15,3%) vượt ngưỡng**.
- **Loại** vol-targeting (Sharpe thấp hơn ở 5/5 bậc, cả bản hiệu chỉnh OOS ở 4/5), phanh sụt giảm (không giữ được ngưỡng chặt hơn ở bậc nào — sụt 2020 diễn ra trong 1 tháng), glide tuyến tính (CAGR thấp hơn 0,6–1,5 đ%/năm so tĩnh-quý). Nghịch đảo vol chỉ đáng cân nhắc cho bảo_thủ (Sharpe 2,22 so 2,09; 71% cửa sổ 12 tháng thắng) — tuỳ chọn, không mặc định.
- **Thời hạn**: dùng làm **trần bậc** thay vì glide: < 1 năm → tối đa Thận trọng (năm tệ nhất −2,8%); 1–2 năm → tối đa Cân bằng (2 năm tệ nhất +0,7%/năm); ≥ 3 năm → không giới hạn (mọi cửa sổ 3 năm dương).
- **Dải J2**: góc rủi ro cao của dải Bảo thủ (70/18/6/6/0) có maxDD 5,3% > ngưỡng 5% → cân nhắc thu hẹp trần vàng hoặc cổ phiếu của bậc này.
  - **ĐÃ LÀM 04/12**: đo lại bằng engine hiện hành (rebalance năm, phí 0,15%): góc xấu nhất Bảo thủ 6,4% → thu hẹp dải còn tiền gửi 75–90 / vàng 8–15 / CP VN 0–6 / CP Mỹ 0–6 / crypto 0–1 → **4,7%** (≤ 5%). Thận trọng 10,4% → crypto ≤ 3, CP Mỹ ≤ 11 → **9,8%** (≤ 10%). Test duyệt lưới các điểm trong dải (kèm biên) chặn hồi quy cho cả 5 bậc.

## 2. Dữ liệu & phương pháp

**Nguồn (chỉ đọc `research/data`)**

| Lớp / chỉ báo | File | Ghi chú |
|---|---|---|
| Cổ phiếu VN | `vnindex.csv` (2020-01-02 → 2026-12-03) | chỉ số giá, không cổ tức |
| Cổ phiếu Mỹ | `sp500.csv` × `usdvnd.csv` | quy VND (J2 hiện để USD) |
| Vàng | `gold_gc.csv` × `usdvnd.csv` | vàng thế giới quy VND, **không** phải giá SJC/nhẫn |
| Crypto | `btc_usd.csv` × `usdvnd.csv` | BTC làm proxy lớp |
| Tiền gửi | tổng hợp 6%/năm cố định | = `TIEN_GUI_LAI_CO_DINH` J2; không có chuỗi lãi suất lịch sử |
| VIX, DXY, 10Y, 13W | `vix.csv`, `dxy.csv`, `treasury_10y.csv`, `t_bill_13w.csv` | ffill theo lịch |
| CPI VN | `cpi_vietnam.csv` | **năm** (World Bank), đến 2025 |
| GRI | tái dựng bằng `buildGriFactors` + `scoreDaily` + `officialGriWeights()` | `gri_daily.csv` chỉ có 9 dòng từ 28/10/2026 → không dùng được cho backtest |
| Dòng vốn ngoại | `foreign_flow.csv` | **chỉ có header → chưa đo** |
| P/E VN-Index | không có trong repo | **chưa đo** |
| Trái phiếu | không có chuỗi giá trái phiếu VN | **chưa đo** (lợi suất Mỹ chỉ dùng làm chỉ báo) |

**Mô phỏng** (script riêng trong scratchpad, không dùng `runBacktest` vì engine chỉ hỗ trợ trọng số tĩnh và tính phí trên toàn bộ giá trị danh mục mỗi lần rebalance):
- Lịch: ngày có phiên VN-Index hoặc S&P 500 (1.796 ngày 2020-01-02 → 2026-12-03), ffill giá lớp không có phiên. Năm hoá theo số quan sát thực/năm (~259); Sharpe dùng phi rủi ro 3% như `engine.ts`.
- **Không nhìn trước**: quyết định tại phiên đầu kỳ chỉ dùng dữ liệu đến phiên trước đó; giao dịch theo giá đóng phiên quyết định. MA200 khả dụng từ 07/10/2020, percentile biến động (≥250 quan sát) từ 15/03/2021 → **các quy tắc xu hướng/biến động không có tín hiệu trong cú sụt 02–03/2020** (đỉnh-đáy maxDD Cân bằng: 21/02 → 23/03/2020). VIX và GRI có từ đầu kỳ.
- Phí: 0,15% × giá trị mua bán mỗi chiều cho lớp rủi ro, tiền gửi 0. Độ nhạy 0,5%: CAGR Cân bằng giảm 0,02–0,10 đ%/năm, Chủ động 0,07–0,17 → phí không đổi kết luận.
- Turnover = Σ|Δw|/2 mỗi năm.
- **Nghiêng (Phần A)**: từ midpoint J2 (chuẩn hoá 100), dịch ±x đ% giữa lớp bị nghiêng và **tiền gửi**, cắt để cả hai lớp vẫn trong [min, max] của dải bậc. Nhiều trường hợp ±10 bị cắt về ±5 → kết quả ±10 gần như trùng ±5 (chỉ báo cáo ±5). Quy tắc GRI dùng nguyên `applyGriTilt` (J3) rồi **chiếu vào dải** (J3 hiện tại không kẹp dải).
- Đối chiếu: mô phỏng tĩnh-năm gần khớp `runTemplateBacktests` (Cân bằng: CAGR 13,8% vs 13,1% engine; maxDD 12,4% vs 12,5%); chênh do quy VND và engine gồm cả ngày cuối tuần của BTC (vol engine thấp hơn).

**Bối cảnh lớp tài sản (VND)**

| Lớp | CAGR 2020–25 | Vol | MaxDD | Sharpe | 2026 (→03/12) | MaxDD 2026 |
|---|---|---|---|---|---|---|
| Tiền gửi (giả định) | 6,0 | 0,2 | 0,0 | — | 5,5 | 0,0 |
| Vàng | 21,6 | 17,6 | 19,4 | 1,03 | −15,9 | 34,7 |
| Cổ phiếu VN | 10,8 | 20,3 | 40,3 | 0,46 | −7,6 | 16,4 |
| Cổ phiếu Mỹ | 15,5 | 21,3 | 33,9 | 0,64 | 7,1 | 12,6 |
| Crypto | 55,6 | 61,7 | 74,7 | 0,98 | −39,7 | 45,6 |

2020–2025 là giai đoạn vàng và crypto tăng rất mạnh; 2026 đảo chiều (vàng −15,9%, crypto −39,7%) — holdout 2026 vì vậy là phép thử khác hẳn mẫu.

## 3. Phần A — kết quả đo từng chỉ báo bối cảnh

Quy tắc: kiểm tra **hằng tháng**, nghiêng **±5 đ%** trong dải; so với **midpoint tĩnh rebalance tháng** (cùng tần suất để tách hiệu ứng chỉ báo khỏi hiệu ứng rebalance). Δ = chỉ báo − tĩnh; trung bình trên 5 bậc.

| # | Chỉ báo (lớp bị nghiêng) | ΔSharpe 2020–25 (TB 5 bậc) | Số bậc Δ>0 | ΔSharpe IS 2020–22 | ΔSharpe OOS 2023–25 | ΔSharpe 2026 (holdout) | ΔmaxDD TB (đ%) | ΔCAGR TB (đ%) | Turnover TB/năm (tĩnh-tháng ≈ 16%) |
|---|---|---|---|---|---|---|---|---|---|
| A1 | Xu hướng CP VN (giá vs MA200, 2 chiều) | 0,03 | 5/5 | 0,13 | -0,14 | -0,02 | -0,1 | 0,6 | 28% |
| A2 | Xu hướng CP VN (chỉ giảm khi < MA200) | 0,03 | 5/5 | 0,09 | -0,03 | 0,01 | -0,1 | 0,1 | 21% |
| A3 | Xu hướng CP Mỹ (MA200, 2 chiều) | 0,00 | 3/5 | -0,01 | -0,02 | -0,09 | 0,1 | 0,2 | 27% |
| A4 | Xu hướng vàng VND (MA200, 2 chiều) | -0,06 | 1/5 | -0,13 | -0,09 | 0,07 | 0,1 | 0,1 | 34% |
| A5 | Xu hướng crypto (MA200, 2 chiều) | 0,10 | 5/5 | 0,17 | -0,10 | -0,02 | -0,1 | 1,7 | 24% |
| A6 | Xu hướng 4 lớp rủi ro (MA200) | 0,06 | 4/5 | 0,19 | -0,20 | -0,09 | -0,1 | 1,3 | 47% |
| A7 | Biến động CP VN (vol60 pctl >80 giảm / <20 tăng) | -0,01 | 0/5 | 0,03 | -0,10 | -0,06 | -0,1 | 0,1 | 27% |
| A8 | Biến động CP Mỹ (vol60 pctl) | 0,02 | 5/5 | 0,05 | -0,06 | -0,03 | -0,1 | 0,2 | 28% |
| A9 | Biến động crypto (vol60 pctl) | 0,01 | 3/5 | -0,01 | -0,05 | -0,15 | -0,1 | 0,5 | 24% |
| A10 | Sụt từ đỉnh CP VN >20% → tăng (ngược chiều) | 0,01 | 5/5 | 0,04 | -0,02 | 0,00 | 0,0 | 0,2 | 21% |
| A11 | Sụt từ đỉnh CP VN >20% → giảm (thuận chiều) | -0,02 | 0/5 | -0,04 | 0,01 | 0,00 | 0,0 | -0,2 | 19% |
| A12 | VIX >25 giảm CP Mỹ / <15 tăng | 0,02 | 5/5 | -0,03 | -0,03 | -0,07 | -0,7 | -0,2 | 30% |
| A13 | VIX >25 giảm cả CP VN + Mỹ | 0,06 | 5/5 | 0,01 | 0,00 | -0,10 | -1,3 | -0,2 | 30% |
| A14 | Đường cong Mỹ (10Y−13W <0) giảm CP Mỹ | 0,03 | 5/5 | 0,09 | -0,06 | 0,00 | -0,6 | -0,1 | 20% |
| A15 | Lợi suất 10Y Mỹ tăng >1đ%/6th giảm CP Mỹ | 0,00 | 5/5 | 0,00 | -0,01 | 0,00 | -0,1 | -0,1 | 21% |
| A16 | DXY < MA200 tăng vàng / > MA200 giảm | -0,04 | 0/5 | -0,03 | -0,13 | 0,23 | -0,1 | -0,1 | 32% |
| A17 | USD/VND tăng >2%/6th tăng vàng, giảm <0 thì giảm | 0,06 | 5/5 | 0,04 | 0,01 | 0,16 | 0,1 | 0,6 | 29% |
| A18 | Lãi thực tiền gửi (6% − CPI VN năm trước) | 0,11 | 5/5 | 0,12 | -0,01 | 0,01 | -1,3 | 0,6 | 19% |
| A19 | GRI (quy tắc J3 hiện tại, kẹp vào dải) | -0,01 | 3/5 | 0,02 | -0,11 | 0,12 | -2,2 | -0,2 | 66% |
| A20 | GRI trung bình 20 phiên (J3, kẹp dải) | -0,02 | 3/5 | -0,08 | -0,01 | -0,10 | -0,9 | -0,4 | 61% |

Chi tiết bậc **Cân bằng** 2020–2025 (±5 đ%):

| Chỉ báo (±5 đ%) | CAGR | Vol | MaxDD | Sharpe | Turnover/năm |
|---|---|---|---|---|---|
| TĨNH (midpoint, rebalance tháng) | 12,9 | 6,8 | 12,8 | 1,38 | 17% |
| Xu hướng CP VN (giá vs MA200, 2 chiều) | 13,5 | 7,0 | 12,8 | 1,41 | 29% |
| Xu hướng CP VN (chỉ giảm khi < MA200) | 13,0 | 6,6 | 12,8 | 1,43 | 21% |
| Xu hướng CP Mỹ (MA200, 2 chiều) | 13,1 | 6,9 | 12,8 | 1,39 | 28% |
| Xu hướng vàng VND (MA200, 2 chiều) | 13,0 | 7,0 | 12,8 | 1,36 | 34% |
| Xu hướng crypto (MA200, 2 chiều) | 14,2 | 7,1 | 12,8 | 1,49 | 23% |
| Xu hướng 4 lớp rủi ro (MA200) | 14,0 | 7,1 | 12,8 | 1,45 | 46% |
| Biến động CP VN (vol60 pctl >80 giảm / <20 tăng) | 12,9 | 6,8 | 12,8 | 1,38 | 28% |
| Biến động CP Mỹ (vol60 pctl) | 13,1 | 6,8 | 12,8 | 1,41 | 30% |
| Biến động crypto (vol60 pctl) | 13,2 | 6,9 | 12,8 | 1,40 | 23% |
| Sụt từ đỉnh CP VN >20% → tăng (ngược chiều) | 13,1 | 6,9 | 12,8 | 1,38 | 22% |
| Sụt từ đỉnh CP VN >20% → giảm (thuận chiều) | 12,6 | 6,7 | 12,8 | 1,37 | 18% |
| VIX >25 giảm CP Mỹ / <15 tăng | 12,6 | 6,5 | 12,0 | 1,41 | 31% |
| VIX >25 giảm cả CP VN + Mỹ | 12,7 | 6,2 | 10,7 | 1,47 | 33% |
| Đường cong Mỹ (10Y−13W <0) giảm CP Mỹ | 12,8 | 6,5 | 12,3 | 1,41 | 21% |
| Lợi suất 10Y Mỹ tăng >1đ%/6th giảm CP Mỹ | 12,8 | 6,7 | 12,8 | 1,38 | 21% |
| DXY < MA200 tăng vàng / > MA200 giảm | 12,8 | 6,8 | 12,8 | 1,36 | 33% |
| USD/VND tăng >2%/6th tăng vàng, giảm <0 thì giảm | 13,5 | 6,8 | 12,8 | 1,45 | 29% |
| Lãi thực tiền gửi (6% − CPI VN năm trước) | 13,5 | 6,6 | 11,3 | 1,50 | 19% |
| GRI (quy tắc J3 hiện tại, kẹp vào dải) | 12,7 | 6,3 | 9,9 | 1,45 | 71% |
| GRI trung bình 20 phiên (J3, kẹp dải) | 12,5 | 6,3 | 12,1 | 1,42 | 64% |

**Kiểm tra độ bền (Cân bằng, ±5 đ%, Sharpe tĩnh = 1,38)**

- Độ nhạy MA: CP VN chỉ-giảm 1,40 / 1,42 / 1,43 / 1,42 (MA100/150/200/250) — bền; CP VN 2 chiều 1,35–1,41 — không bền; crypto 2 chiều 1,44–1,49.
- Độ nhạy VIX (giảm CP VN+Mỹ): ngưỡng 20/25/30/35 → Sharpe 1,50 / 1,47 / 1,41 / 1,44; maxDD 10,5 / 10,7 / 11,8 / 12,3% (tĩnh 12,8%) — bền.
- Bootstrap khối ghép cặp (khối 21 phiên × 2.000, 2020–2025) ΔSharpe [KTC 90%], P(Δ>0): CP VN chỉ-giảm 0,04 [−0,01; 0,11] 93%; crypto MA200 0,11 [−0,04; 0,26] 88%; VIX>25 0,09 [−0,02; 0,20] 91%; GRI J3 0,07 [−0,09; 0,24] 78%; lãi thực 0,12 [0,03; 0,22] 99%; USD/VND → vàng 0,06 [0,00; 0,11] 96%. Bootstrap theo ngày **không** phản ánh việc lãi thực chỉ có 3 quyết định độc lập (xem dưới).
- **Lãi thực tiền gửi**: quyết định theo năm = 6% − CPI năm trước: 2020 giảm CP VN, 2022 giảm, 2025 tăng, các năm khác giữ. Cả 3 lần "trúng" (2020 COVID, 2022 VN giảm, 2025 VN tăng) nhưng chỉ là 3 quan sát, và lãi gửi thực tế 2022–2023 biến động mạnh trong khi giả định cố định 6% → **không đủ căn cứ**. Cần chuỗi lãi suất huy động lịch sử (tháng) mới đo lại.
- **GRI**: band tái dựng 2020–2025: Cảnh giác 904 phiên, Nguy cơ cao 637, Khủng hoảng 12, An toàn 3. Ở ngày quyết định: 37/71 tháng có nghiêng, 37 lần đổi band giữa 2 tháng liền kề. Biến thể "bền 2 tháng" (thiết kế **sau** khi xem kết quả → rủi ro quá khớp): full ΔSharpe +0,05 / +0,10 / +0,13 / +0,09 / +0,06, ΔmaxDD −1,3…−2,3 đ%; OOS 2023–25 −0,25 / −0,11 / −0,06 / −0,02 / −0,02; 2026 +0,03…+0,12; turnover 34–52%/năm.

**Đánh giá từng ứng viên**

| Chỉ báo | Kết luận | Lý do chính |
|---|---|---|
| VIX > 25 → giảm CP VN+Mỹ (A13) | **Sản phẩm hoá** | Có dữ liệu từ đầu kỳ, giảm maxDD ở cả 5 bậc (TB −1,3 đ%), bền ngưỡng; OOS ≈ 0, 2026 −0,10 → giá trị là *giảm sụt*, không phải tăng lợi nhuận |
| CP VN < MA200 → giảm (A2) | **Sản phẩm hoá** | 5/5 bậc, bền MA100–250, turnover +5 đ%/năm; OOS −0,03 (nhỏ); chỉ chiều phòng thủ |
| USD/VND 6 tháng → vàng (A17) | **Sản phẩm hoá (thử nghiệm)** | 5/5 bậc, IS/OOS/2026 đều ≥ 0; cơ chế dễ giải thích (vàng quy VND gồm tỷ giá); cảnh báo: giá vàng trong nước có chênh lệch riêng |
| GRI J3 (A19/A20) | Giữ hiển thị, **tắt nghiêng tự động** | Nhiễu, turnover 4×, OOS âm; giảm maxDD −2,2 đ% là điểm cộng duy nhất |
| Đường cong Mỹ đảo ngược (A14) | Hiển thị bối cảnh, không nghiêng | IS +0,09 nhưng OOS −0,06; chỉ 1 giai đoạn đảo ngược dài (2022–2024) |
| Xu hướng 2 chiều / crypto / 4 lớp (A1, A5, A6) | Loại | IS +0,13…+0,19, OOS −0,10…−0,20: lợi ích tập trung 2021–22 |
| Vàng MA200, DXY → vàng (A4, A16) | Loại | ΔSharpe âm, 0–1/5 bậc |
| Biến động percentile (A7–A9) | Loại | ≈ 0, tín hiệu chỉ có từ 03/2021 |
| Sụt từ đỉnh (A10, A11) | Loại | ≈ 0; bản "ngược chiều" dễ bị hiểu là khuyến nghị bắt đáy |
| Lợi suất 10Y tăng nhanh (A15) | Loại | ≈ 0 |
| Lãi thực tiền gửi (A18) | Hoãn — chưa đủ dữ liệu | 3 quyết định, lãi gửi giả định cố định |
| P/E – earnings yield vs lãi gửi | **Chưa đo** | Không có dữ liệu P/E VN-Index trong repo |
| Dòng vốn ngoại | **Chưa đo** | `foreign_flow.csv` rỗng |

## 4. Phần B — phương pháp xây danh mục × bậc

Mọi phương pháp giữ tỷ trọng **trong dải J2** (trừ 1a/1e/1f trôi tự do giữa các lần cân bằng). Cửa sổ lăn 12 tháng, bước 1 tháng, 2020-01 → 2026-12 (71 cửa sổ): tỷ lệ cửa sổ có Sharpe cao hơn **1c tĩnh-quý**. Không có tham số nào được tối ưu trên dữ liệu (vol mục tiêu, ngưỡng phanh đặt trước), nên cửa sổ lăn đóng vai kiểm tra ổn định; `runWalkForward` của engine cũng chỉ cắt cửa sổ với trọng số cố định, tương đương phép này cho phương pháp 1.

**bao_thu** (ngưỡng DD 5%)

| Phương pháp | CAGR | Vol | MaxDD 20–25 | Sharpe | Turnover/năm | Sharpe IS 20–22 | Sharpe OOS 23–25 | CAGR 2026 | MaxDD 2020–26/12 | So ngưỡng | % cửa sổ 12th Sharpe > 1c |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1a Tĩnh, không rebalance | 10,7 | 4,7 | 4,8 | 1,55 | 0% | 0,73 | 2,58 | 1,8 | 9,6 | **vượt >1,5×** | 13% |
| 1b Tĩnh, rebalance năm (J2) | 10,0 | 3,2 | 3,6 | 2,07 | 3% | 1,24 | 2,93 | 1,8 | 3,6 | đạt | 24% |
| 1c Tĩnh, rebalance quý | 9,7 | 3,0 | 3,6 | 2,09 | 5% | 1,22 | 3,12 | 2,0 | 3,8 | đạt | — |
| 1d Tĩnh, rebalance tháng | 9,5 | 2,9 | 3,6 | 2,07 | 8% | 1,16 | 3,14 | 1,9 | 3,9 | đạt | 54% |
| 1e Tĩnh, ngưỡng lệch ±5 đ% | 9,7 | 3,0 | 3,6 | 2,07 | 3% | 1,20 | 3,22 | 1,8 | 3,6 | đạt | 24% |
| 1f Tĩnh, ngưỡng lệch ±3 đ% | 9,7 | 3,0 | 3,6 | 2,11 | 3% | 1,29 | 3,13 | 2,0 | 3,6 | đạt | 46% |
| 2a Nghịch đảo vol 60p, kẹp dải | 9,7 | 2,8 | 3,6 | 2,22 | 15% | 1,34 | 3,46 | 2,4 | 3,6 | đạt | 71% |
| 2b Nghịch đảo vol 252p, kẹp dải | 9,4 | 2,9 | 3,6 | 2,07 | 10% | 1,12 | 3,38 | 2,5 | 3,6 | đạt | 64% |
| 3 Vol mục tiêu 3/6/10/15/20%, kẹp dải | 9,5 | 3,3 | 3,6 | 1,88 | 27% | 0,90 | 2,89 | 2,7 | 3,6 | đạt | 17% |
| 4 Phanh sụt giảm (50%/25% ngưỡng) | 9,4 | 2,9 | 3,1 | 2,10 | 8% | 1,16 | 3,12 | 1,3 | 3,5 | đạt | 3% |
| 6 Glide biên cao→biên thấp | 8,3 | 2,9 | 4,8 | 1,74 | 8% | 1,18 | 3,00 | 3,7 | 4,8 | đạt | 42% |

**than_trong** (ngưỡng DD 10%)

| Phương pháp | CAGR | Vol | MaxDD 20–25 | Sharpe | Turnover/năm | Sharpe IS 20–22 | Sharpe OOS 23–25 | CAGR 2026 | MaxDD 2020–26/12 | So ngưỡng | % cửa sổ 12th Sharpe > 1c |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1a Tĩnh, không rebalance | 14,0 | 8,8 | 14,3 | 1,19 | 0% | 0,43 | 2,30 | -1,0 | 15,3 | **vượt >1,5×** | 11% |
| 1b Tĩnh, rebalance năm (J2) | 13,2 | 5,4 | 7,6 | 1,77 | 5% | 0,95 | 2,73 | -1,0 | 7,6 | đạt | 24% |
| 1c Tĩnh, rebalance quý | 12,6 | 5,2 | 7,6 | 1,75 | 9% | 0,91 | 2,84 | -0,6 | 7,6 | đạt | — |
| 1d Tĩnh, rebalance tháng | 12,2 | 5,0 | 7,6 | 1,71 | 14% | 0,82 | 2,85 | -0,9 | 7,6 | đạt | 40% |
| 1e Tĩnh, ngưỡng lệch ±5 đ% | 12,1 | 5,4 | 8,0 | 1,59 | 4% | 0,68 | 2,80 | -1,0 | 8,0 | đạt | 31% |
| 1f Tĩnh, ngưỡng lệch ±3 đ% | 12,7 | 5,2 | 7,6 | 1,76 | 8% | 0,91 | 2,82 | -0,6 | 7,6 | đạt | 44% |
| 2a Nghịch đảo vol 60p, kẹp dải | 12,4 | 5,1 | 8,4 | 1,71 | 24% | 0,83 | 2,93 | -1,1 | 8,4 | đạt | 51% |
| 2b Nghịch đảo vol 252p, kẹp dải | 12,2 | 5,1 | 7,6 | 1,68 | 16% | 0,80 | 2,85 | -0,8 | 7,6 | đạt | 39% |
| 3 Vol mục tiêu 3/6/10/15/20%, kẹp dải | 12,1 | 5,4 | 7,6 | 1,59 | 26% | 0,71 | 2,61 | -0,6 | 7,8 | đạt | 36% |
| 4 Phanh sụt giảm (50%/25% ngưỡng) | 12,4 | 5,0 | 7,4 | 1,78 | 13% | 0,89 | 2,84 | -1,5 | 7,4 | đạt | 3% |
| 6 Glide biên cao→biên thấp | 11,2 | 4,9 | 8,5 | 1,60 | 14% | 0,90 | 2,84 | 0,5 | 8,5 | đạt | 46% |
| R Midpoint bậc liền dưới (tham chiếu) | 9,7 | 3,0 | 3,6 | 2,09 | 5% | 1,22 | 3,12 | 2,0 | 3,8 | đạt | 86% |

**can_bang** (ngưỡng DD 20%)

| Phương pháp | CAGR | Vol | MaxDD 20–25 | Sharpe | Turnover/năm | Sharpe IS 20–22 | Sharpe OOS 23–25 | CAGR 2026 | MaxDD 2020–26/12 | So ngưỡng | % cửa sổ 12th Sharpe > 1c |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1a Tĩnh, không rebalance | 14,3 | 9,9 | 19,4 | 1,10 | 0% | 0,33 | 2,22 | -1,6 | 19,4 | đạt | 13% |
| 1b Tĩnh, rebalance năm (J2) | 13,8 | 6,9 | 12,4 | 1,47 | 6% | 0,69 | 2,51 | -1,6 | 12,4 | đạt | 26% |
| 1c Tĩnh, rebalance quý | 13,3 | 6,8 | 12,4 | 1,43 | 10% | 0,66 | 2,54 | -1,1 | 12,4 | đạt | — |
| 1d Tĩnh, rebalance tháng | 12,9 | 6,8 | 12,8 | 1,38 | 17% | 0,57 | 2,54 | -1,4 | 12,8 | đạt | 40% |
| 1e Tĩnh, ngưỡng lệch ±5 đ% | 13,0 | 7,0 | 13,3 | 1,35 | 5% | 0,54 | 2,54 | -1,6 | 13,3 | đạt | 33% |
| 1f Tĩnh, ngưỡng lệch ±3 đ% | 13,1 | 6,9 | 12,8 | 1,37 | 9% | 0,54 | 2,60 | -1,7 | 12,8 | đạt | 38% |
| 2a Nghịch đảo vol 60p, kẹp dải | 13,6 | 7,0 | 12,8 | 1,44 | 33% | 0,62 | 2,59 | -1,6 | 12,8 | đạt | 50% |
| 2b Nghịch đảo vol 252p, kẹp dải | 13,7 | 7,0 | 12,8 | 1,44 | 20% | 0,57 | 2,64 | -0,8 | 12,8 | đạt | 54% |
| 3 Vol mục tiêu 3/6/10/15/20%, kẹp dải | 12,0 | 7,3 | 13,7 | 1,19 | 25% | 0,39 | 2,22 | -2,0 | 13,7 | đạt | 17% |
| 4 Phanh sụt giảm (50%/25% ngưỡng) | 13,1 | 6,6 | 12,3 | 1,43 | 13% | 0,64 | 2,54 | -1,1 | 12,3 | đạt | 0% |
| 6 Glide biên cao→biên thấp | 12,0 | 6,7 | 14,3 | 1,27 | 17% | 0,56 | 2,46 | -0,3 | 14,3 | đạt | 36% |
| R Midpoint bậc liền dưới (tham chiếu) | 12,6 | 5,2 | 7,6 | 1,75 | 9% | 0,91 | 2,84 | -0,6 | 7,6 | đạt | 71% |

**tang_truong** (ngưỡng DD 35%)

| Phương pháp | CAGR | Vol | MaxDD 20–25 | Sharpe | Turnover/năm | Sharpe IS 20–22 | Sharpe OOS 23–25 | CAGR 2026 | MaxDD 2020–26/12 | So ngưỡng | % cửa sổ 12th Sharpe > 1c |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1a Tĩnh, không rebalance | 17,4 | 15,9 | 31,4 | 0,90 | 0% | 0,28 | 1,83 | -3,5 | 31,4 | đạt | 15% |
| 1b Tĩnh, rebalance năm (J2) | 16,8 | 10,4 | 19,8 | 1,26 | 7% | 0,60 | 2,21 | -3,5 | 19,8 | đạt | 26% |
| 1c Tĩnh, rebalance quý | 16,1 | 10,3 | 19,8 | 1,22 | 12% | 0,57 | 2,20 | -2,8 | 19,8 | đạt | — |
| 1d Tĩnh, rebalance tháng | 15,3 | 10,2 | 20,1 | 1,16 | 20% | 0,47 | 2,20 | -3,4 | 20,1 | đạt | 33% |
| 1e Tĩnh, ngưỡng lệch ±5 đ% | 16,1 | 10,6 | 20,1 | 1,18 | 10% | 0,51 | 2,19 | -3,5 | 20,1 | đạt | 43% |
| 1f Tĩnh, ngưỡng lệch ±3 đ% | 15,7 | 10,3 | 20,5 | 1,17 | 13% | 0,49 | 2,22 | -3,5 | 20,5 | đạt | 40% |
| 2a Nghịch đảo vol 60p, kẹp dải | 16,1 | 10,1 | 20,1 | 1,23 | 34% | 0,42 | 2,47 | -4,1 | 20,1 | đạt | 54% |
| 2b Nghịch đảo vol 252p, kẹp dải | 16,5 | 10,2 | 20,1 | 1,26 | 24% | 0,50 | 2,39 | -4,2 | 20,1 | đạt | 53% |
| 3 Vol mục tiêu 3/6/10/15/20%, kẹp dải | 13,7 | 10,6 | 21,4 | 0,98 | 31% | 0,29 | 1,95 | -2,8 | 21,4 | đạt | 33% |
| 4 Phanh sụt giảm (50%/25% ngưỡng) | 15,8 | 10,1 | 19,7 | 1,20 | 14% | 0,54 | 2,20 | -2,8 | 19,7 | đạt | 0% |
| 6 Glide biên cao→biên thấp | 15,5 | 10,7 | 22,3 | 1,13 | 21% | 0,54 | 2,23 | -3,2 | 22,3 | đạt | 39% |
| R Midpoint bậc liền dưới (tham chiếu) | 13,3 | 6,8 | 12,4 | 1,43 | 10% | 0,66 | 2,54 | -1,1 | 12,4 | đạt | 83% |

**chu_dong** (ngưỡng DD 50%)

| Phương pháp | CAGR | Vol | MaxDD 20–25 | Sharpe | Turnover/năm | Sharpe IS 20–22 | Sharpe OOS 23–25 | CAGR 2026 | MaxDD 2020–26/12 | So ngưỡng | % cửa sổ 12th Sharpe > 1c |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1a Tĩnh, không rebalance | 22,3 | 23,5 | 42,9 | 0,85 | 0% | 0,32 | 1,65 | -6,4 | 42,9 | đạt | 18% |
| 1b Tĩnh, rebalance năm (J2) | 21,7 | 14,7 | 27,2 | 1,21 | 9% | 0,62 | 2,13 | -6,4 | 27,2 | đạt | 29% |
| 1c Tĩnh, rebalance quý | 20,7 | 14,3 | 26,6 | 1,18 | 14% | 0,59 | 2,13 | -5,4 | 26,6 | đạt | — |
| 1d Tĩnh, rebalance tháng | 19,4 | 14,0 | 26,6 | 1,12 | 23% | 0,49 | 2,13 | -6,4 | 26,6 | đạt | 32% |
| 1e Tĩnh, ngưỡng lệch ±5 đ% | 19,9 | 14,1 | 26,1 | 1,14 | 11% | 0,54 | 2,11 | -6,4 | 26,1 | đạt | 33% |
| 1f Tĩnh, ngưỡng lệch ±3 đ% | 19,8 | 14,0 | 26,4 | 1,14 | 17% | 0,51 | 2,17 | -5,8 | 26,4 | đạt | 38% |
| 2a Nghịch đảo vol 60p, kẹp dải | 18,8 | 13,4 | 26,1 | 1,13 | 42% | 0,37 | 2,34 | -7,0 | 26,1 | đạt | 57% |
| 2b Nghịch đảo vol 252p, kẹp dải | 20,1 | 13,7 | 26,1 | 1,19 | 27% | 0,52 | 2,25 | -7,5 | 26,1 | đạt | 53% |
| 3 Vol mục tiêu 3/6/10/15/20%, kẹp dải | 17,2 | 14,0 | 27,5 | 0,99 | 35% | 0,39 | 1,90 | -4,4 | 27,5 | đạt | 24% |
| 4 Phanh sụt giảm (50%/25% ngưỡng) | 20,5 | 14,2 | 26,5 | 1,17 | 16% | 0,58 | 2,13 | -5,4 | 26,5 | đạt | 0% |
| 6 Glide biên cao→biên thấp | 19,2 | 14,2 | 27,5 | 1,10 | 23% | 0,50 | 2,13 | -6,1 | 27,5 | đạt | 36% |
| R Midpoint bậc liền dưới (tham chiếu) | 16,1 | 10,3 | 19,8 | 1,22 | 12% | 0,57 | 2,20 | -2,8 | 19,8 | đạt | 58% |

**Bổ sung**

- **Vol mục tiêu hiệu chỉnh** (mục tiêu = vol tĩnh-quý thực tế IS 2020–22: 3,2 / 5,8 / 7,9 / 12,1 / 17,0%; đánh giá 2023-01 → 2026-12): Sharpe tĩnh → vol-target: Bảo thủ 1,91 → 2,03; Thận trọng 1,69 → 1,67; Cân bằng 1,61 → 1,43; Tăng trưởng 1,46 → 1,25; Chủ động 1,42 → 1,27; turnover 26–38%/năm. Mức 3/6/10/15/20% (từ câu hỏi biên độ) **cao hơn vol thực của dải**, nên vol-targeting chủ yếu đẩy tỷ trọng rủi ro lên trần dải.
- **Phanh sụt giảm với ngưỡng giả định chặt hơn** (L' = ½ ngưỡng bậc, 2020–11/2026): maxDD tĩnh → phanh: 3,8 → 3,3 (L' 2,5); 7,6 → 6,5 (5,0); 12,4 → 11,6 (10,0); 19,8 → 19,1 (17,5); 26,6 → 26,6 (25,0) — **không bậc nào giữ được L'**; CAGR giảm ~0,2 đ%/năm. Kết luận: ngưỡng sụt phải được đảm bảo bằng **cấu trúc dải**, không bằng quy tắc động.
- **Biên dải** (2020–11/2026, rebalance quý), điểm rủi ro cao/thấp trong dải (chiếu): maxDD góc cao / góc thấp: Bảo thủ **5,3** / 1,5 (ngưỡng 5); Thận trọng 8,5 / 5,3 (10); Cân bằng 13,9 / 10,4 (20); Tăng trưởng 22,1 / 17,6 (35); Chủ động 28,0 / 25,2 (50).
- **Phân phối lợi suất năm hoá cửa sổ lăn** (tĩnh-quý, 2020-01 → 2026-12; tệ nhất / P5 / % cửa sổ âm):

| Bậc | 1 năm | 2 năm | 3 năm |
|---|---|---|---|
| Bảo thủ | 2,0 / 3,0 / 0% | 4,7 / 5,2 / 0% | 6,3 / 6,6 / 0% |
| Thận trọng | −2,8 / −0,5 / 5% | 3,5 / 4,2 / 0% | 6,7 / 7,6 / 0% |
| Cân bằng | −8,8 / −5,5 / 13% | 0,7 / 2,1 / 0% | 6,3 / 7,0 / 0% |
| Tăng trưởng | −17,0 / −11,3 / 18% | −2,8 / −0,2 / 7% | 5,5 / 6,8 / 0% |
| Chủ động | −24,0 / −16,2 / 18% | −5,1 / −1,8 / 16% | 6,0 / 8,0 / 0% |

**Khuyến nghị phương pháp theo bậc**

| Bậc | Phương pháp | Tham số | Ghi chú |
|---|---|---|---|
| Bảo thủ | Midpoint J2, cân bằng lại theo quý hoặc khi lệch > 3 đ% | phí 0,15%; nghịch đảo vol 60p là **tuỳ chọn** | biên an toàn DD mỏng (3,8% so 5%); xem lại trần dải |
| Thận trọng | Midpoint J2, quý / lệch > 3 đ% | — | 1e (±5 đ%) kém hơn 1f (±3 đ%): Sharpe 1,59 vs 1,76 |
| Cân bằng | Midpoint J2, quý | + chỉ báo bối cảnh A13/A2/A17 (±5 đ%, tự bật) | |
| Tăng trưởng | Midpoint J2, quý | + A13/A2/A17 | năm tệ nhất −17% → hiển thị rõ |
| Chủ động | Midpoint J2, quý | + A13/A2/A17 | năm tệ nhất −24%, 2 năm tệ nhất −5,1%/năm |

Trong các lịch cố định, rebalance **năm** cho Sharpe cao nhất ở 4/5 bậc (do vàng/crypto có xu hướng mạnh 2020–25) nhưng chỉ có 5 sự kiện; **quý** chênh ≤ 0,04 Sharpe so với năm ở mọi bậc, cho nhiều điểm kiểm tra hơn và maxDD bằng hoặc gần bằng — chọn quý. Sản phẩm chỉ **nhắc** cân bằng lại, không tự giao dịch.

**Sản phẩm nên hiển thị**
- Dải % theo lớp (đã có) + **khoảng kết quả quá khứ**: năm tệ nhất, P5 1 năm, maxDD, % cửa sổ 12 tháng âm — không hiển thị một con số dự báo.
- Trạng thái "lệch dải": tỷ trọng thực tế vs dải, nhắc khi lệch ≥ 3–5 đ% hoặc đến kỳ quý.
- Chỉ báo bối cảnh: tên chỉ báo, giá trị hiện tại, ngày dữ liệu, trạng thái tươi/cũ, và **mức nghiêng trong dải** (vd "Cổ phiếu: 20–25% thay vì 22,5%") kèm lý do; công tắc bật/tắt.
- Nhãn bắt buộc: "Kết quả quá khứ — không cam kết kết quả tương lai" + "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, không phải tư vấn đầu tư" (J2_PAST_LABEL / J2_DISCLAIMER).

## 5. Rủi ro & giới hạn

- **Mẫu nhỏ**: ~6 năm, 1 cú sụt nhanh (02–03/2020), 1 thị trường giá xuống VN (2022), 1 năm đảo chiều vàng/crypto (2026). Sai số chuẩn Sharpe trên 6 năm ≈ ±0,5; mọi ΔSharpe đo được (≤ 0,13) nhỏ hơn nhiều.
- **Quá khớp**: thử 20 quy tắc × 5 bậc; với nhiều phép thử, 1–2 quy tắc "đẹp" là ngẫu nhiên. Biến thể GRI 2 tháng thiết kế sau khi xem kết quả. Chỉ giữ quy tắc có lý do kinh tế + bền tham số + OOS không âm đáng kể.
- **Khởi động chỉ báo**: MA200/percentile không có tín hiệu năm 2020 → hiệu quả phòng thủ trong khủng hoảng nhanh chưa được kiểm chứng.
- **Giả định tiền gửi cố định 6%** làm Sharpe các bậc thận trọng cao giả tạo (vol ≈ 0) và vô hiệu chỉ báo lãi thực.
- **Proxy**: chỉ số giá (không cổ tức), vàng thế giới quy VND (không chênh lệch SJC), BTC đại diện crypto, tỷ giá mid-market. Không thuế, không trượt giá ngoài phí 0,15%.
- **GRI tái dựng**: `cpiFactorForDates` không khớp khoá năm ("2024") với lưới ngày → thành phần CPI không vào GRI tái dựng; trụ tín dụng hằng 50. GRI tái dựng có thể khác GRI production.
- **Độ tươi dữ liệu**: VIX/USD/VND/DXY/giá Mỹ cập nhật hằng ngày qua Yahoo (endpoint không chính thức); VN-Index cần token FireAnt; CPI chỉ theo năm và trễ; `foreign_flow.csv` rỗng. Chỉ báo phải có ngày dữ liệu và trạng thái stale (pattern L2) — stale thì không nghiêng.
- **Bản quyền dữ liệu**: README ghi rõ dữ liệu Yahoo/FireAnt chỉ dùng backtest nội bộ — cần hợp đồng dữ liệu trước khi hiển thị chỉ báo cho người dùng.
- **Pháp lý**: nghiêng trong dải vẫn có thể bị hiểu là khuyến nghị. Wording phải là "bối cảnh", không động từ "mua/bán/nên", không mục tiêu giá, không tên sản phẩm.

## 6. Đề xuất WP triển khai

**WP-A1 — Bộ chỉ báo bối cảnh (VIX, xu hướng CP VN, USD/VND → vàng)** — effort **M**
- Phạm vi: module pure `context-indicators.ts` trong `packages/backtest`: tính 3 chỉ báo từ dữ liệu ≤ t-1, trả {giá trị, ngưỡng, trạng thái, ngày dữ liệu, stale, mức nghiêng đ% đã kẹp dải, lý do}. Tái dùng `ranges`/kẹp dải chung với GRI tilt.
- Guardrail: chỉ dịch trong [min, max] J2; ±5 đ%/chỉ báo, tổng nghiêng ≤ 10 đ%; stale → không nghiêng; công tắc mặc định tắt; deny-list từ ngữ (mua/bán/nên/mục tiêu giá/tên mã) như J2.
- Test: không-lookahead (đổi dữ liệu sau t không đổi kết quả tại t); luôn trong dải; tổng = 100; stale guard; snapshot backtest có/không chỉ báo kèm nhãn quá khứ.

**WP-A2 — Sửa J3 GRI tilt** — effort **S**
- Phạm vi: kẹp kết quả `applyGriTilt` vào dải bậc (hiện có thể ra ngoài dải); thêm điều kiện bền 2 kỳ; mặc định tắt nghiêng, giữ hiển thị band GRI.
- Test: kẹp dải mọi bậc; band đổi 1 kỳ không nghiêng; backtest J3 hiển thị turnover.

**WP-B1 — Chính sách cân bằng lại + nhắc lệch dải** — effort **M**
- Phạm vi: đổi J2 backtest từ rebalance năm sang **quý** (tham số), phí theo giá trị giao dịch thay vì toàn danh mục; API trạng thái lệch dải từ danh mục thực của người dùng; nhắc khi lệch ≥ 3 đ% (bảo thủ/thận trọng) hoặc 5 đ% (còn lại).
- Guardrail: chỉ "danh mục đang lệch X đ% so với dải bạn đã chọn", không chỉ dẫn giao dịch cụ thể.
- Test: engine phí theo turnover; số lượt rebalance đúng kỳ; ngưỡng nhắc.

**WP-B2 — Khoảng kết quả quá khứ theo bậc & trần bậc theo thời hạn** — effort **M**
- Phạm vi: hàm tính phân phối cửa sổ lăn 1/2/3 năm (tệ nhất, P5, % âm) cho mỗi template; trong J1/K1: `thoi_han` < 1 năm → trần Thận trọng, 1–2 năm → trần Cân bằng (bổ sung/đồng bộ với `SHORT_HORIZON_WORST_YEAR` của channel-fit).
- Guardrail: hiển thị khoảng, không điểm dự báo; nhãn quá khứ.
- Test: phân phối khớp số trong tài liệu này (snapshot); trần bậc theo từng lựa chọn thoi_han.

**WP-B3 — Rà dải J2 theo ngưỡng sụt** — effort **S**
- Phạm vi: test "góc rủi ro cao của dải ≤ ngưỡng DD bậc" trên dữ liệu hiện có; điều chỉnh dải Bảo thủ (góc cao 5,3% > 5%) sau khi BA/PO duyệt.
- Test: maxDD góc cao/thấp mỗi bậc ≤ DRAWDOWN_LIMITS.

**WP-D — Dữ liệu còn thiếu** — effort **L** (phụ thuộc nguồn/hợp đồng)
- Chuỗi lãi suất huy động lịch sử (tháng), P/E VN-Index, dòng vốn ngoại lịch sử, CPI tháng; sau đó đo lại A18 (lãi thực) và earnings yield vs lãi gửi.

**Không làm**: vol-targeting, phanh sụt giảm tự động, glide tuyến tính, nghiêng theo xu hướng 2 chiều/crypto/vàng/DXY.

## 7. Phụ lục — tái hiện

Scratchpad: `/tmp/claude-1000/-home-phil-workspace-smart-invest/f1acbf89-f1f4-4771-83a5-9a4aeddfee4d/scratchpad`

| Script | Nội dung | Output |
|---|---|---|
| `lib.mts` | nạp dữ liệu (VND), dải J2, chiếu vào dải, nghiêng, mô phỏng hằng ngày (phí theo turnover), metrics | — |
| `sanity.mts` | đối chiếu mô phỏng tĩnh-năm với `runTemplateBacktests` | stdout |
| `partA.mts` | 20 quy tắc × ±5/±10 × 5 bậc × 4 giai đoạn, GRI tái dựng | `partA.out.md`, `partA-results.json` |
| `partA2.mts` | độ nhạy tham số, bootstrap ghép cặp, ngày khả dụng tín hiệu, quyết định lãi thực, thống kê GRI | `partA2.out.md` |
| `partA3.mts` | bối cảnh từng lớp, GRI bền 2 tháng | `partA3.out.md` |
| `partB.mts` | 12 phương pháp × 5 bậc, IS/OOS/2026, cửa sổ lăn 12 tháng, phân phối 1/2/3 năm | `partB.out.md`, `partB-results.json` |
| `partB2.mts` | vol mục tiêu hiệu chỉnh IS→OOS, phanh ngưỡng chặt, độ nhạy phí | `partB2.out.md` |
| `partB3.mts` | maxDD góc cao/thấp của dải | `partB3.out.md` |

Lệnh (chạy từ gốc repo để resolve workspace; file `.mts` vì cần top-level await ESM):

```bash
cd /home/phil/workspace/smart-invest
SP=/tmp/claude-1000/-home-phil-workspace-smart-invest/f1acbf89-f1f4-4771-83a5-9a4aeddfee4d/scratchpad
for f in sanity partA partA2 partA3 partB partB2 partB3; do npx tsx $SP/$f.mts > $SP/$f.out.md; done
```
