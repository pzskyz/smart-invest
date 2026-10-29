# Đánh giá & phân tích bộ chỉ số GRI + Model Lab — BA (2026-10-29)

| | |
|---|---|
| Người đánh giá | Anh BA |
| Thời điểm | 2026-10-29 ~10:50 ICT |
| Phạm vi | Dataset `research/data/` (9 file), R07–R15, Module B (GRI) + Module E (Model Lab), Q01–Q06 |
| Cơ sở | Đọc file thật + sổ quyết định + log team; không chạy code |

## 1. Đánh giá dataset hiện có (quan sát được)

| File | Chuỗi | Phạm vi | Đánh giá |
|---|---|---|---|
| vix | 961 dòng | 2023-01-03 → 2026-10-29 (~3,8 năm) | ✅ Đạt AC1 R07 (≥3 năm). Trụ Thị trường. |
| dxy | 961 dòng | 2023-01-03 → 2026-10-29 (~3,8 năm) | ✅ Trụ Vĩ mô (DXY). Đạt. |
| gold_gc | 962 dòng | 2023-01-03 → 2026-10-28 (~3,8 năm) | ✅ Safe haven, trụ Vĩ mô/phòng vệ. Đạt. |
| usdvnd | 993 dòng | 2023-01-02 → 2026-10-28 (~3,8 năm) | ✅ Overlay VN. Đạt. |
| wti_cl | 961 dòng | 2023-01-03 → 2026-10-29 (~3,8 năm) | ✅ Trụ Vĩ mô (dầu). Đạt. |
| brent_bz | 962 dòng | 2023-01-03 → 2026-10-29 (~3,8 năm) | ✅ Cùng trụ dầu; dư thừa với wti_cl → chốt 1 (khuyến nghị WTI — thanh khoản cao hơn). |
| vn30-etf-proxy | 808 dòng | 2023-07-17 → 2026-10-28 (~3,3 năm) | ✅ Proxy tốt khi chưa có index thật; **sẽ bị thay bởi FireAnt 5 năm (B3-N08b)**. |
| vnindex | 248 dòng | 2025-10-29 → 2026-10-28 (~1 năm) | ⚠️ Chỉ 1 năm — rất mỏng cho backtest trụ Thị trường VN. Quá ngắn cho bất kỳ thống kê có ý nghĩa nào. |
| vn30 | 248 dòng | 2025-10-29 → 2026-10-28 (~1 năm) | ⚠️ Cùng vấn đề. |

## 2. Phán xét BA về bộ chỉ số GRI

### 2.1 Điểm mạnh (giữ)

- **Không hộp đen — đúng tinh thần B.** Mỗi `RiskScoreSnapshot` lưu `factors[]` (tên + giá trị + z-score + trọng số + nguồn + timestamp) trong R04/Q03 — drill-down được. Đây là differentiator mạnh nhất, đã có trong model (R04). **0/6 đối thủ VN có.**
- **Nguồn có vết rõ.** README data ghi ngày lấy, lệnh curl tái hiện, license/điều khoản. Pháp lý mục 8 đã hạ thủ正确的: "backup trong toàn bộ" data, không redistribute, chỉ khi có hợp đồng mới public.
- **GRI overlay VN song song GRI toàn cầu** — đúng thiết kế: VN không chỉ bị ảnh hưởng bởi "global" mà còn bởi SBV/khối ngoại/tỷ giá riêng.

### 2.2 Lỗ hổng / lỗ cared (cần khắc phục)

1. **Trụ Thị trường VN mỏng (rủi ro cao nhất cho độ tin cậy GRI).** VN-Index/VN30 chỉ 248 phiên (1 năm) — backtest trụ Thị trường cho thị trường VN gần như vô nghĩa. Đang chờ B3-N08b (FireAnt 5 năm) sửa. **Trước khi B3-N08b gộp: đừng để GRI trụ Thị trường VN đi vào sản phẩm MVP với data 1 năm** — che bằng proxy ETF (vn30-etf-proxy, 3,3 năm) + ghi nhãn "beta", hoặc đẩy trụ Thị trường VN ra sau MVP.

2. **Trụ Tâm lý/Tin tức (10%) và Địa chính trị (20%) chưa có dữ liệu lịch sử trong dataset.** B3-N04 chỉ thu giá/vĩ mô; chưa thu sự kiện GDELT, không thu sentiment. Q06 đã đặt vấn đề (sếp: "data giá trần trống không có giá trị") → R14 đang chờ sếp duyệt. **Đây là điểm mù quan trọng**: khi MVP ra mắt GRI 3 trụ (Thị trường/Vĩ mô/Địa chính trị theo Q03), trụ Địa chính trị thực chất **chưa có bộ chỉ báo định lượng** trong dataset — nó sẽ chỉ là "floor" của容. Cần xác định dữ liệu sự kiện này đi vào MVP hay chỉ là "floor".

3. **Trọng số 35/25/20/10/10 chỉ là giả định nghiệp vụ (Q03 đã ghi nhãn "khởi điểm").** Chưa backtest → chưa biết trọng số nào tối ưu. Điều này **đúng tư thái baseline**, nhưng phải có cam kết: khi B3-N08b gộp + backtest R10/R11 chạy, GRI trọng số **phải cập nhật từ bằng chứng** (mục 12). Hiện chưa có WP cụ thể nào "backtest trọng số GRI" — dễ bị quên vì R10/R11 đang tập trung vào Model Lab, không phải GRI.

4. **Thiếu chỉ số Mỹ trong dataset hiện tại** cho correlation vn→usd (sếp huh trong Q06). R15 đã duyệt, B3-N09b sẽ thu S&P 500/Dow/Nasdaq/Treasury/Copper/BTC. Chưa gộp. **Tảng đá ngầm**: khi R15 thu xong, correlation matrix cần engine tính (R10) — hiện R10 chưa có hàm correlation.

5. **Dư thừa Brent + WTI** — cùng một yếu tố (dầu). Chốt 1 (khuyến nghị WTI — thanh khoản cao hơn, chuẩn global). Tránh double-count trong trọng số trụ Vĩ mô.

### 2.3 Đề xuất điều chỉnh bộ chỉ số GRI (cho phiên bản plan kế)

- **G1 (P0):** Sau B3-N08b gộp, chạy backtest trọng số GRI (WP riêng, đặt tên B3-N10 — "khớp GRI với sụt giảm thật", không phải Model Lab). Ground truth theo Q03(4): VN-Index −10%/30 ngày, S&P 500; metric precision trong cửa sổ 90 ngày. **Đây là lúc BA giao R mới** — xem xét mở R16 trong `YEU-CAU-NGHIEP-VU.md`.
- **G2 (P0):** Mở R14 (sếp duyệt) càng sớm càng tốt — trụ Địa chính trị của GRI hiện không có data; timeline sự kiện 2020-2025 có thể dùng cho cả GRI (Địa chính trị) và Model Lab (neo thời gian R10 AC5). Giá trị kép.
- **G3 (P1):** Chốt WTI thay Brent trong dataset chính (bỏ brent_bz.csv khỏi backtest GRI, giữ làm dự phòng). Giảm double-count.
- **G4 (P1):** Quyết MVP GRI 3 trụ: Thị trường (proxy VN30 ETF) + Vĩ mô (DXY/dầu/CPI khi R09 xong) + Địa chính trị (R14 khi sếp duyệt). Nếu R14 chưa xong khi MVP cutoff → GRI 2 trụ (Thị trường + Vĩ mô) + ghi "trụ Địa chính trị đang phát triển" trong UI.
- **G5 (P2):** Trụ Tâm lý/tin tức: cần vector sentiment (LLM scoring RSS) — đặt R17 (sau R14), Phase 1.

## 3. Đánh giá Model Lab (Module E)

### 3.1 Điểm mạnh

- **Thiết kế đúng tinh thần "không dự đoán giá"** (R13/Q quyết khung pháp lý): Monte Carlo/bootstrap + dải P10/P50/P90, không LLM forecast trần trống. Pháp lý mục 8 đã chặn đúng con đường nguy hiểm.
- **R10 (backtest engine, B3-N07 đã gộp)**: thuần TypeScript, tái lập được, không lookahead, walk-forward. Đúng cam kết đối sếp (% lợi nhuận / % risk).
- **Q05**: bảng so sánh N mô hình cạnh benchmark (không auto-suggest) + mục tiêu cả 2 dạng (tiền và %) — khớp persona P1 (bán chuyên) và P3 (người mới).
- **Q06 (sếp chỉ đạo rõ):** "giá trần trống không có giá trị" → R10 AC5 mở (timeline annotation), R14 (timeline sự kiện). Đúng sự chỉ đạo của sếp — Model Lab phải hiển thị bối cảnh sự kiện cùng đồ thị, không chỉ CAGR/Sharpe.

### 3.2 Lỗ hổng / lỗ cared

1. **B3-N08 đang YÊU-CẦU-SỬA lần 1/3** — commit có file lạ (xóa Assets/Dashboard, sửa ZCODE/baby2). Đây là rủi ro tuân thủ quan trọng: worker sửa file ngoài phạm vi WP. Đang sửa (khôi phục từ develop). Theo dõi lần 2/3 trong sổ VI-PHAM.

2. **R10 AC5 (timeline annotation) chưa có code** (Q06 chỉ "mở AC cho phiên bản sau" — không sửa B3-N07 đã gộp). **Rủi ro**: Model Lab ra mắt mà chưa hiển thị bối cảnh sự kiện → đi ngược chỉ đạo của sếp. Cần đặt mốc rõ: R10 AC5 + R14 + gắn sự kiện vào engine phải hoàn tất **trước khi Model Lab UI (R12) ra MVP**.

3. **Correlation matrix (R15) chưa có engine tính.** R10 hiện không có hàm correlation. Khi B3-N09b thu xong 8 chỉ số mới, cần mở WP "correlation + heatmap UI" — hiện chưa có. Tránh thu xong data mà không dùng được.

4. **Monte Carlo bootstrap — hạn chế đã ghi trong R11 nhưng UI chưa nhấn mạnh.** "Thị trường cấu trúc khác quá khứ" → cần label rõ màu đậm trong UI (R12) chứ không chỉ README.

5. **Mục tiêu Monte Carlo**: Q05 yêu cầu cả 2 dạng (tiền + %), nhưng R11 AC2 "đảo ngược: mục tiêu + %risk → dải phân bổ" chỉ nói % return. Cần chốt: chuyển đổi 2 chiều rõ ràng trong R11 — BA cần ghi thêm AC.

## 4. Kết luận & khuyến nghị hành động

**Chất lượng xử lý**: đội đang làm đúng hướng, có bằng chứng, có sổ quyết định minh bạch. Tốc độ: 8 WP gộp trong ~8 giờ. Chưa có vi phạm nặng vào sổ.

**Mức ưu tiên hành động:**

| STT | Hành động | Ai làm | Ưu tiên |
|---|---|---|---|
| BA-1 | Mở R16 ("Backtest trọng số GRI khớp sụt giảm thật") vào `YEU-CAU-NGHIEP-VU.md` sau khi B3-N08b gộp | Anh BA | P0 |
| BA-2 | Nhấn với sếp duyệt R14 (timeline sự kiện 5 năm) — đã chờ từ Q06, giải blotter cho cả GRI trụ Địa chính trị và Model Lab context | Anh BA → sếp | P0 |
| BA-3 | Chốt: GRI MVP = 2 trụ (Thị trường + Vĩ mô) nếu R14 chưa xong; 3 trụ khi R14 xong; **không ra 3 trụ với trụ Địa chính trị = số 0** | Anh BA (quyết tạm Q01) | P0 |
| BA-4 | отказа Brent, dùng WTI cho dataset chính (bỏ double-count trụ Vĩ mô) | Anh BA | P1 |
| BA-5 | Đặt mốc rõ: R10 AC5 (timeline annotation) + R14 + gắn sự kiện phải hoàn tất **trước khi R12 UI ra MVP** | Anh BA | P1 |
| BA-6 | Mở R17 (sentiment/vector tin tức cho trụ Tâm lý GRI) — Phase 1 | Anh BA | P2 |
| BA-7 | Theo dõi B3-N08 sửa lần 2/3 — nếu vào sổ VI-PHAM → cảnh báo sếp | Automation giám sát | ongoing |

**Quan điểm BA tổng**: 
- Bộ chỉ số GRI có tiềm năng khác biệt rất mạnh (B = 0/6 đối thủ), nhưng **hiện tại chưa đủ data để tin tưởng** ở trụ Thị trường VN (chỉ 1 năm) và trụ Địa chính trị (chưa có). B3-N08b (FireAnt 5 năm) và R14 (sự kiện) là 2 WP mở khóa — cần ưu tiên cả 2.
- Model Lab đang đi đúng hướng triết lý ("không hộp đen, không dự đoán giá, có bối cảnh") nhưng **R10 AC5 và R14 chưa code → MVP Model Lab dễ bị "thiên lệch" đúng như sếp cảnh báo**.
- Sếp nên duyệt R14 trong lượt tới; BA sẽ mở R16 ngay sau B3-N08b.

— *Anh BA, 2026-10-29 ~10:50 ICT*
