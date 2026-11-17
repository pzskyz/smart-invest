# Đề xuất bộ tính năng kế tiếp — L "GRI đáng tin" · J "Phân bổ của TÔI" · K "Kênh phù hợp & Soi mã" (BA, 2026-11-17)

| | |
|---|---|
| Người soạn | Anh BA |
| Tình huống | Bộ F/G/H/I/N đã đóng (F đóng khi gộp B3-N42) → **sau B3-N42 hàng đợi TRỐNG** (baby3-QUY-TRINH chỉ đặc tả tới B3-N42). BA kiểm code + dữ liệu thật trên develop 17/11 phát hiện flagship GRI **cũ 11 ngày** và **lệch mô hình đã backtest**. 2/4 yêu cầu gốc của sếp còn thiếu lõi: C "đề xuất với tuỳ chọn kỳ vọng của mỗi cá nhân" và D "tìm kênh đầu tư phù hợp, phân tích sâu sản phẩm/mã". |
| Cơ sở | Kiểm develop 17/11 20:35 (file:dòng dẫn ở từng mục); `research-log.md` entry 2026-11-17; plan mục 4.2–4.4 |
| Nguyên tắc | (1) sửa độ tin của flagship TRƯỚC khi xây thêm; (2) ưu tiên phần KHÔNG cần Postgres khi DB còn chết; (3) gợi ý dừng ở mức **loại tài sản / loại kênh** — không nêu mã/sản phẩm để mua (vùng đỏ pháp lý, plan mục 8); (4) tận dụng engine sẵn có (backtest E1, Monte Carlo E2/E4, stress G3, X-Ray G2, portfolio summary VND) |

## Tóm tắt & trình tự đề xuất

| Thứ tự | Bộ | User story gốc | Ưu tiên | Cần Postgres? | Effort |
|---|---|---|---|---|---|
| 1 | **L — "GRI đáng tin"** | "Tôi tin con số GRI tôi đang nhìn: tươi, đúng mô hình đã kiểm chứng, cùng một nghĩa ở mọi nơi" | **P0** | Không | 3 WP nhỏ |
| 2 | **J — "Hồ sơ kỳ vọng → Phân bổ của TÔI"** | Yêu cầu gốc C | P1 | J1–J3 không; J4–J5 có | 5 WP |
| 3 | **K — "Kênh phù hợp & Soi mã"** | Yêu cầu gốc D | P1 (K0–K1) · P2 (K2–K4) | K0–K1 không; K2+ có | POC + 4 WP |

---

## Bộ L — "GRI đáng tin" (P0 — làm ngay sau B3-N42)

> Ý tưởng trung tâm: GRI hứa "điểm rủi ro **quan sát được**, **đã backtest**". Hôm nay con số trên app (1) cũ 11 ngày mà không có dấu hiệu nào báo cũ, (2) không phải mô hình đã backtest f1=.75 như nhãn ghi, (3) mang 4 nhãn khác nhau trên 4 bề mặt. Sửa 3 điều này rẻ hơn mọi tính năng mới và là nền cho J3 (nghiêng theo GRI) và K1 (kênh theo GRI).

### Bằng chứng (kiểm 17/11 20:35, dữ liệu thật trên máy dev)

| # | Phát hiện | Bằng chứng | Hệ quả |
|---|---|---|---|
| E1 | GRI dừng ở phiên **2026-11-06** | `research/data/gri_daily.csv` chỉ 2 dòng (10-28, 11-06); `vnindex.csv`/`vn30.csv` dòng cuối 11-06; `~/.config/smart-invest/` trống (chưa có file token) | Dashboard, trang GRI, digest, chuông đều hiển thị 60,49 của 11 ngày trước, không nhãn "cũ" |
| E2 | Refresh Yahoo chạy mỗi ngày nhưng **không bao giờ tiến** | `scripts/fetch-yahoo-extra.ts:23` hardcode `P2 = 2026-11-01`; mtime `usdvnd/gold_gc/vix.csv` 15/11 18:31 nhưng dữ liệu dừng 30/10 | Lỗi im lặng — wrapper log "N dòng" như thành công. B3-N17 đã sửa END_DATE động cho FireAnt nhưng sót Yahoo |
| E3 | **0/12 ticker giá engine dùng đang được làm mới thật** *(đính chính 23:15 — bản 20:45 ghi sai "12/15 series")* | `apps/api/src/routes/gri.ts` (`runGriDaily`) dùng 12 ticker: Market 5 = VNINDEX/VN30/GSPC/DJI/IXIC, Macro 7 = DXY/GC=F/WTI/BZ/HG/TNX/IRX (cấu hình backtest f1=.750 thêm 2 CPI = 14 series). 9/12 KHÔNG có script refresh (GSPC/DJI/IXIC/DXY/WTI/BZ/HG/TNX/IRX); 2/12 (VNINDEX/VN30) chỉ refresh khi có FireAnt token (chưa có); 1/12 (GC=F) có script nhưng hỏng do E2 | Trụ Vĩ mô + phần Mỹ của trụ Thị trường đứng ở 28–30/10 (~20 ngày). **Kéo theo ngoài GRI**: USDVND cũng đứng 30/10 (E2) → Dashboard totalVND (B3-N32, `apps/api/src/routes/portfolio-summary.ts:28-42`) quy USD theo tỷ giá 30/10 — có hiện `rateDate` nhưng cũ 18 ngày |
| E4 | **Mô hình chấm hằng ngày ≠ mô hình đã backtest** | Backtest B2-N15 gộp CPI vào trụ Vĩ mô (`packages/backtest/src/gri-backtest.ts:368-383`); `runGriDaily` gọi `factorForPillar` KHÔNG gộp CPI; nhãn `apps/web/src/GriPage.tsx:223` ghi "đã backtest (f1=.75, plan v0.6 — CPI Macro)" | Nhãn kiểm chứng không mô tả con số đang hiển thị (thực chất là cấu hình B2-N10, f1=.600) |
| E5 | **4 nhãn khác nhau cho cùng một giá trị** | GRI 60,49: Dashboard "rủi ro cao" màu đỏ (`apps/web/src/Dashboard.tsx:16-33`, biên ≤51) · trang GRI "ORANGE cao (51–76)" (`apps/web/src/GriPage.tsx:33-44`, biên <51) · Telegram ">51 AMBER/ORANGE" (`scripts/gri-alert-telegram.ts:51-52`) · chuông B3-N42 "cảnh báo vàng" | Không bề mặt nào dùng thang chuẩn plan 4.2 "An toàn / Cảnh giác / Nguy cơ cao / Khủng hoảng"; biên 51 lệch giữa Dashboard và trang GRI |
| E6 | Chuông báo theo **trạng thái**, không theo **sự kiện** | B3-N42 `apps/web/src/NotificationCenter.tsx`: id `gri-<ngày phiên>` khi GRI ≥ 26 → mỗi phiên mới 1 thông báo chưa đọc; GRI ≥ 26 liên tục từ 28/10 | Nhiễu hằng ngày — trái plan 4.2 "cảnh báo khi VƯỢT ngưỡng hoặc Δ≥10/24h, Δ≥20/7 ngày" và F2 Telegram. Lỗi ở đặc tả ("GRI vượt ngưỡng hiện tại" mơ hồ), KHÔNG phải lỗi worker — không chặn gộp B3-N42 |

### Tính năng

| WP | Tính năng | AC phác | Effort |
|---|---|---|---|
| L1 | **Refresh đủ 12 ticker giá engine dùng, ngày kết thúc động** *(đính chính 23:15 — bản đầu ghi "15 series")* | `P2 = thời điểm chạy`; danh sách refresh = đúng 12 ticker engine dùng (1 hằng số chung, không 2 danh sách tách rời) + giữ USDVND/VIX của yahoo-extra (USDVND phục vụ totalVND B3-N32) + CPI World Bank tần suất thấp khi L3 gộp CPI; mã Yahoo theo B2-N09/B2-N12; test: ngày giả lập → dòng cuối ≥ phiên giao dịch gần nhất; wrapper log WARN khi file ghi xong mà ngày cuối KHÔNG tiến | Nhỏ |
| L2 | **Nhãn độ tươi** (plan mục 6: "quan sát được áp dụng cả cho dữ liệu đầu vào") | GRI lưu `inputs_asof` theo trụ; `/api/gri/current` trả thêm `stale` + `staleDays` khi phiên GRI cũ hơn hôm nay > 3 phiên giao dịch, hoặc 1 trụ có đầu vào cũ hơn phiên chấm > 3 phiên; Dashboard / trang GRI / digest / chuông hiển thị "dữ liệu cũ N ngày — <trụ nào>"; phủ cả `rateDate` tỷ giá của totalVND | Nhỏ |
| L3 | **Parity production ↔ backtest** | 1 hàm `buildGriFactors()` dùng chung cho `runGriBacktest` và `runGriDaily` (gồm CPI); test parity: GRI daily ngày D == giá trị chuỗi backtest ngày D với bộ trọng số chính thức; nhãn f1 trên UI lấy từ hằng số cấu hình đang chạy, không gõ tay | Nhỏ |
| L4 | **Một thang — một nguồn** | `griBand()` duy nhất (packages/shared) theo plan 4.2: [0,26) An toàn · [26,51) Cảnh giác · [51,76) Nguy cơ cao · [76,100] Khủng hoảng (xanh/vàng/cam/đỏ); Dashboard, trang GRI, chuông, digest, Telegram đều dùng; test bảng biên 25,99 / 26 / 50,99 / 51 / 75,99 / 76 trên mọi bề mặt | Nhỏ |
| L5 | **Chuông theo sự kiện** | Thông báo GRI chỉ khi: vượt LÊN 1 band so phiên trước, hoặc Δ≥10 so phiên trước, hoặc Δ≥20 trong 7 phiên (khớp plan 4.2 + F2); id theo sự kiện (`gri-<band>-<ngày vào band>`); test: GRI đứng yên trong 1 band 5 phiên → 0 thông báo mới | Nhỏ |

**Gom WP gợi ý cho Cô cô**: WP-a = L1+L2 (scripts + route gri, KHÔNG DB) · WP-b = L3 (packages/backtest + route) · WP-c = L4+L5 (shared + web + script Telegram). **Cả bộ không cần Postgres** — làm được ngay khi DB còn chết.

**Việc chỉ sếp làm được (Bộ L không thay thế)**: `FIREANT_TOKEN` — VN-Index vừa là trụ Thị trường VN vừa là chuỗi ground truth của backtest.

**Đính chính tài liệu khi phát hành v0.8**: plan 4.2 ghi "VIX nằm trong pool Market" nhưng code (cả backtest lẫn production) KHÔNG có VIX — f1=.750 đạt được không có VIX.

---

## Bộ J — "Hồ sơ kỳ vọng → Phân bổ của TÔI" (Module C lõi — yêu cầu gốc C)

> Ý tưởng trung tâm: yêu cầu gốc C của sếp — "đưa ra đề xuất với tuỳ chọn kỳ vọng của mỗi cá nhân người dùng" — hiện mới sống một nửa (Goal Planner Monte Carlo điều biến GRI + Hành trình sống N7). Chưa có **hồ sơ kỳ vọng được lưu**, chưa có **phân bổ tham khảo theo hồ sơ**, chưa có **"danh mục thật của tôi lệch bao nhiêu"**. Đây là câu hỏi số 1 của persona P3 ("không biết bắt đầu từ đâu, sợ chọn sai") và vẫn là khoảng trống trên thị trường VN.

### Bằng chứng

| Nguồn | Phát hiện |
|---|---|
| Kiểm develop 17/11 | KHÔNG có `InvestorProfile` / `AllocationTemplate` / bảng hỏi / gap analysis (C1–C4 = 0) dù plan mục 5 đã phác 2 bảng này. Có sẵn để tái dùng: backtest engine E1 (CAGR/vol/maxDD), Monte Carlo E2/E4, stress G3, X-Ray G2, `/api/portfolio/summary` quy VND (B3-N32), life-stage N7; dataset 5 năm: VN-Index/VN30, vàng GC=F × USDVND, BTC, S&P500, T-bill Mỹ |
| Finhay (trang chủ 17/11) | Siêu app CK/quỹ/bảo hiểm/thẻ — **không có bảng hỏi khẩu vị hay công cụ theo mục tiêu** trên trang chủ |
| Investify | Có "hồ sơ khẩu vị + backtest" (chưa xác minh cách nối với danh mục đa tài sản) |
| M1 Advisor (06/10) | Hồ sơ **ghi nhớ** mục tiêu/ràng buộc, người dùng **sửa/xoá được** |
| FINRA 2210 sửa (10/2026) | Dự phóng lợi nhuận chỉ được khi nêu giả định + phương pháp + rủi ro + giới hạn → chuẩn tham chiếu cho cách trình bày template |
| Vanguard (30/9) | 3 nấc: giáo dục · hướng dẫn cá nhân hoá · tư vấn toàn diện → Bộ J đứng ở nấc **giáo dục / hướng dẫn chung**, mức LOẠI tài sản |

### Tính năng

| WP | Tính năng | AC phác | Effort |
|---|---|---|---|
| J1 | **Bảng hỏi → hồ sơ 5 bậc** (C1) | 8–10 câu: mục tiêu, thời hạn, mức sụt chịu được (hỏi bằng VND trên số dư thật: "100 triệu còn 80 triệu sau 3 tháng, bạn làm gì?"), nhu cầu thanh khoản, độ ổn định thu nhập, kinh nghiệm, ràng buộc (vd "không crypto") → điểm → 1 trong 5 bậc Bảo thủ / Thận trọng / Cân bằng / Tăng trưởng / Chủ động; engine PURE + bảng điểm minh bạch "vì sao bạn là Cân bằng"; người dùng tự chọn bậc khác được (ghi nhận lệch so với điểm) | Nhỏ |
| J2 | **5 template phân bổ ĐÃ BACKTEST** (C2) | Dải % theo LOẠI tài sản (tiền gửi · vàng · cổ phiếu VN · cổ phiếu Mỹ · crypto) cho 5 bậc; mỗi template chạy E1 trên 2020–2025 → CAGR, vol, maxDD, thời gian hồi phục; hiện **giả định** (lãi tiền gửi cố định x%/năm, vàng = GC=F × USDVND chưa tính chênh SJC, phí) + **giới hạn**; nhãn "kết quả quá khứ — không cam kết"; ràng buộc J1 (vd không crypto) loại lớp tương ứng | Nhỏ–trung |
| J3 | **Nghiêng theo GRI có lý do** (C3) | Bảng quy tắc: band Nguy cơ cao → giảm dải cổ phiếu 5–10 điểm %, tăng tiền gửi/vàng; Khủng hoảng → phòng thủ; mỗi quy tắc hiện lý do + backtest có/không quy tắc (E1) + công tắc tắt; dùng `griBand()` của L4 và chỉ áp khi GRI không `stale` (L2) | Nhỏ |
| J4 | **Gap analysis trên TOÀN gia sản** (C4) | Danh mục thật (`/api/portfolio/summary` VND, gồm vàng/sổ/BĐS) vs template sau nghiêng → lệch theo loại tài sản (điểm % + VND); cờ "lệch > 5 điểm %"; wording "lệch so với phân bổ BẠN chọn" — không nêu mã/sản phẩm; tài sản không định giá được tách riêng (pattern B3-N32) | Trung |
| J5 | **Trang "Phân bổ của TÔI" + lưu hồ sơ** (C6) | Wizard J1 → J2 → J3 → J4; lưu `InvestorProfile` (plan mục 5) + lịch sử chỉnh sửa; người dùng sửa/xoá hồ sơ; "Vì sao" ở mọi con số; disclaimer "tham khảo, không phải tư vấn đầu tư" + deny-list test (không tên mã/quỹ/sản phẩm) | Trung (cần Postgres) |

**Trình tự**: J1 → J2 → J3 là engine PURE (packages/backtest) — **làm được khi Postgres còn chết**; J4 cần dữ liệu danh mục và J5 cần lưu hồ sơ (Postgres). **Nối bộ khác**: K1 dùng hồ sơ J1; J3 dùng L2/L4; Goal Planner lấy template J2 làm điểm khởi đầu (WP nhỏ sau).

**Pháp lý**: dừng ở mức LOẠI tài sản là vùng xanh theo tư thế plan mục 8 — nhưng "bảng hỏi khẩu vị → phân bổ" gần nghiệp vụ "đánh giá mức độ phù hợp" của CTCK → đưa vào checklist review Q03(14) trước khi có user thật ngoài sếp (quy định VN cụ thể chưa xác minh được ngày 17/11).

---

## Bộ K — "Kênh phù hợp & Soi mã" (Module D — yêu cầu gốc D; hiện 0% trên develop)

> Ý tưởng trung tâm: hỏi-đáp AI trên dữ liệu công khai đang thành hàng phổ thông ở VN (SSI MCP 56 công cụ 05/10, VCBS MCP 26/10, VNDIRECT MCP — miễn phí, chỉ đọc) — **nhưng không nền tảng nào đọc được danh mục của chính người dùng**. Soi mã của ta không thi "AI nói hay hơn"; nó trả lời câu hỏi chỉ ta trả lời được: *"kênh/mã này nằm ở đâu trong TÀI SẢN CỦA TÔI, và làm rủi ro + mục tiêu của tôi thay đổi thế nào?"*

### Bằng chứng nghiên cứu (research-log 2026-11-17)

- **Investify** đã có "Portfolio 360" đa tài sản (cổ phiếu/quỹ/vàng/tiết kiệm, XIRR, so VN-Index, cảnh báo rủi ro) + hồ sơ khẩu vị + backtest; Professional 199.000đ/tháng (Early Bird −40% tới 31/12/2026) — đối thủ trùng trực tiếp nhất; vẫn gắn tín hiệu "Mua/Bán/Theo dõi" (RSI/MACD/SMA) dù tự nhận không tư vấn.
- **SSI**: từ 09/11/2026 báo cáo SSI Research chỉ còn trong iBoard Pro; trợ lý Cú DOHA trả lời "Mua gì hôm nay?" — **CTCK có phép mới được làm**. "Tài sản & Hiệu suất" của iBoard chỉ có 1 chỉ số rủi ro (Nợ ký quỹ/NAV).
- **Simplize** gắn nhãn từng mã "Rủi ro: Thấp / Định giá: Đủ biên an toàn"; app Nebula đề xuất lệnh theo 4 mức rủi ro.
- **Groww GR-1** (Ấn Độ, 23/10): thẻ insight "vì sao quan trọng / tác động / cần theo dõi gì" trả lời trên danh mục thật + kiểm tra quỹ có hợp hồ sơ rủi ro; không bao giờ đặt lệnh.
- **Pháp lý**: UBCKNN phạt Công ty ITP 225 triệu + cấm hoạt động chứng khoán 2 năm (từ 22/4/2026) vì đăng báo cáo phân tích + khuyến nghị mua/bán/nắm giữ khi không có phép.

### Vùng pháp lý bắt buộc cho Bộ K (đưa vào AC mọi WP)

| Vùng | Nội dung | Quyết |
|---|---|---|
| ĐỎ | Nhãn Mua/Bán/Nắm giữ, giá mục tiêu, "nên mua", "mua gì hôm nay", đề xuất lệnh, xếp hạng "cổ phiếu tốt" | **Cấm** — deny-list test |
| VÀNG | Điểm tổng hợp "Tích cực/Tiêu cực", "đủ biên an toàn", fair value/DCF ra 1 con số | **Không làm ở bản đầu** — chờ review pháp lý Q03(14) |
| XANH | Dữ kiện có nguồn + ngày công bố + độ trễ; vị thế của TÔI; đóng góp rủi ro; kịch bản ảnh hưởng mục tiêu; "nằm trong / vượt ngưỡng hồ sơ của bạn" kèm lý do | **Làm** |

### Tính năng

| WP | Tính năng | AC phác | Effort |
|---|---|---|---|
| K0 | **POC nguồn dữ liệu cơ bản doanh nghiệp** (gate cho K2/K3) | Bảng ≥4 nguồn (VNDIRECT finfo, FireAnt fundamentals — cùng token, CafeF trang tài chính, SSI FastConnect/MCP) × chi phí / license / độ ổn định / độ phủ VN30 / BCTC 5 năm; ≥2 fallback; exit: chọn 1 nguồn chính; fail → K2 chỉ dùng giá + tin (ghi mệnh đề ngoại lệ) | Nhỏ — WP nghiên cứu kiểu B3-N05, KHÔNG code sản phẩm |
| K1 | **"Kênh nào hợp với TÔI"** (D5) | Ma trận 6 loại kênh (tiền gửi · quỹ trái phiếu · quỹ cổ phiếu/ETF · cổ phiếu riêng lẻ · vàng · crypto) × đặc tính đo từ dataset nội bộ (vol/maxDD 5 năm, thanh khoản, kỳ hạn, chi phí điển hình) × hồ sơ J1 × band GRI (L4) → "khớp / lệch hồ sơ" + lý do từng dòng; **KHÔNG tên sản phẩm/quỹ/mã**; deny-list test | Trung (engine pure + UI) |
| K2 | **"Mã này trong tài sản của TÔI"** — soi mã VN30 (D3-lite) | Trang mã: dữ kiện có nguồn + ngày (giá, BCTC từ K0) · vị thế của tôi (trực tiếp + qua ETF VN30 — mapping X-Ray G1) · đóng góp vào điểm X-Ray / trụ Market · "nếu tỷ trọng lên X% thì X-Ray và stress G3 đổi ra sao" · tin RSS lọc theo mã có link nguồn · tách "dữ kiện" với "diễn giải" · KHÔNG giá mục tiêu / nhãn đánh giá | Trung–lớn (2 WP) |
| K3 | **Lọc theo hồ sơ** (D2-lite) | Lọc VN30 theo biến động / beta / thanh khoản / mức trùng ngành với danh mục hiện có; nhãn "trong / vượt ngưỡng hồ sơ của bạn" + lý do; KHÔNG xếp hạng | Trung |
| K4 | **Theo dõi + cảnh báo sự kiện có nguồn** (D4) | Watchlist; biến động giá ≥ x% hoặc tin mới có nguồn → vào chuông F4 (quy tắc sự kiện L5); "nhật ký luận điểm" do người dùng tự ghi thay cho tín hiệu | Nhỏ–trung |

**Trình tự**: K0 chạy song song ngay (nghiên cứu, không cần DB) → K1 sau J1 (cần hồ sơ) → K2/K3/K4 sau K0 đạt + Postgres sống. **Khuyến nghị phase**: K0–K1 Phase 1; K2–K4 Phase 1–2 (plan mục 7 đặt D3 tối giản ở MVP — research 11/11 đã khuyến nghị kéo sớm).

**Hệ quả định vị** (đính chính khi phát hành v0.8): plan mục 1 ghi "chưa sản phẩm nào kết hợp cả 4 trụ" (khảo sát 29/10). Investify nay phủ một phần A (đa tài sản) + C1 (khẩu vị) + D + E (backtest). **Hào phòng còn lại**: GRI giải thích được (B) + X-Ray theo yếu tố rủi ro (G2) + stress theo trụ (G3) + bộ VN thực dụng (thuế/import/lãi suất/life-stage) — vì vậy Bộ L (giữ GRI đáng tin) là P0.
