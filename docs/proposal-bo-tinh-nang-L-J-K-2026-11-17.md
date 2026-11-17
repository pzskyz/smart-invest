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
| E3 | **12/15 series engine dùng không có refresh nào** | `apps/api/src/routes/gri.ts` (`runGriDaily`): market = VNINDEX/VN30/GSPC/DJI/IXIC, macro = DXY/GC=F/WTI/BZ/HG/TNX/IRX; wrapper chỉ refresh sentiment, CoinGecko, yahoo-extra (3 file), FireAnt | Trụ Vĩ mô + phần Mỹ của trụ Thị trường đứng ở 28–30/10 (~20 ngày) |
| E4 | **Mô hình chấm hằng ngày ≠ mô hình đã backtest** | Backtest B2-N15 gộp CPI vào trụ Vĩ mô (`packages/backtest/src/gri-backtest.ts:368-383`); `runGriDaily` gọi `factorForPillar` KHÔNG gộp CPI; nhãn `apps/web/src/GriPage.tsx:223` ghi "đã backtest (f1=.75, plan v0.6 — CPI Macro)" | Nhãn kiểm chứng không mô tả con số đang hiển thị (thực chất là cấu hình B2-N10, f1=.600) |
| E5 | **4 nhãn khác nhau cho cùng một giá trị** | GRI 60,49: Dashboard "rủi ro cao" màu đỏ (`apps/web/src/Dashboard.tsx:16-33`, biên ≤51) · trang GRI "ORANGE cao (51–76)" (`apps/web/src/GriPage.tsx:33-44`, biên <51) · Telegram ">51 AMBER/ORANGE" (`scripts/gri-alert-telegram.ts:51-52`) · chuông B3-N42 "cảnh báo vàng" | Không bề mặt nào dùng thang chuẩn plan 4.2 "An toàn / Cảnh giác / Nguy cơ cao / Khủng hoảng"; biên 51 lệch giữa Dashboard và trang GRI |
| E6 | Chuông báo theo **trạng thái**, không theo **sự kiện** | B3-N42 `apps/web/src/NotificationCenter.tsx`: id `gri-<ngày phiên>` khi GRI ≥ 26 → mỗi phiên mới 1 thông báo chưa đọc; GRI ≥ 26 liên tục từ 28/10 | Nhiễu hằng ngày — trái plan 4.2 "cảnh báo khi VƯỢT ngưỡng hoặc Δ≥10/24h, Δ≥20/7 ngày" và F2 Telegram. Lỗi ở đặc tả ("GRI vượt ngưỡng hiện tại" mơ hồ), KHÔNG phải lỗi worker — không chặn gộp B3-N42 |

### Tính năng

| WP | Tính năng | AC phác | Effort |
|---|---|---|---|
| L1 | **Refresh đủ 15 series, ngày kết thúc động** | `P2 = thời điểm chạy`; danh sách refresh = đúng danh sách ticker engine dùng (1 hằng số chung, không 2 danh sách tách rời); mã Yahoo theo B2-N09/B2-N12; test: ngày giả lập → dòng cuối ≥ phiên giao dịch gần nhất; wrapper log WARN khi file ghi xong mà ngày cuối KHÔNG tiến | Nhỏ |
| L2 | **Nhãn độ tươi** (plan mục 6: "quan sát được áp dụng cả cho dữ liệu đầu vào") | GRI lưu `inputs_asof` theo trụ; `/api/gri/current` trả thêm `stale` + `staleDays` khi phiên GRI cũ hơn hôm nay > 3 phiên giao dịch, hoặc 1 trụ có đầu vào cũ hơn phiên chấm > 3 phiên; Dashboard / trang GRI / digest / chuông hiển thị "dữ liệu cũ N ngày — <trụ nào>" | Nhỏ |
| L3 | **Parity production ↔ backtest** | 1 hàm `buildGriFactors()` dùng chung cho `runGriBacktest` và `runGriDaily` (gồm CPI); test parity: GRI daily ngày D == giá trị chuỗi backtest ngày D với bộ trọng số chính thức; nhãn f1 trên UI lấy từ hằng số cấu hình đang chạy, không gõ tay | Nhỏ |
| L4 | **Một thang — một nguồn** | `griBand()` duy nhất (packages/shared) theo plan 4.2: [0,26) An toàn · [26,51) Cảnh giác · [51,76) Nguy cơ cao · [76,100] Khủng hoảng (xanh/vàng/cam/đỏ); Dashboard, trang GRI, chuông, digest, Telegram đều dùng; test bảng biên 25,99 / 26 / 50,99 / 51 / 75,99 / 76 trên mọi bề mặt | Nhỏ |
| L5 | **Chuông theo sự kiện** | Thông báo GRI chỉ khi: vượt LÊN 1 band so phiên trước, hoặc Δ≥10 so phiên trước, hoặc Δ≥20 trong 7 phiên (khớp plan 4.2 + F2); id theo sự kiện (`gri-<band>-<ngày vào band>`); test: GRI đứng yên trong 1 band 5 phiên → 0 thông báo mới | Nhỏ |

**Gom WP gợi ý cho Cô cô**: WP-a = L1+L2 (scripts + route gri, KHÔNG DB) · WP-b = L3 (packages/backtest + route) · WP-c = L4+L5 (shared + web + script Telegram). **Cả bộ không cần Postgres** — làm được ngay khi DB còn chết.

**Việc chỉ sếp làm được (Bộ L không thay thế)**: `FIREANT_TOKEN` — VN-Index vừa là trụ Thị trường VN vừa là chuỗi ground truth của backtest.

**Đính chính tài liệu khi phát hành v0.8**: plan 4.2 ghi "VIX nằm trong pool Market" nhưng code (cả backtest lẫn production) KHÔNG có VIX — f1=.750 đạt được không có VIX.
