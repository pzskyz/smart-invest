# Nhật ký nghiên cứu thị trường & đối thủ — smart-invest

Tài liệu này do **cron nghiên cứu hằng ngày** nối thêm entry vào cuối file (không sửa entry cũ), làm đầu vào cho mục 13 của [product-plan.md](product-plan.md).

## Template entry (cron làm theo đúng khung này)

```
## [YYYY-MM-DD] — <đối thủ/chủ đề nghiên cứu>

**Phát hiện chính**
- ...

**Nguồn**
- ...

**Hàm ý cho smart-invest**
- ...
```

---

## 2026-10-28 — Khảo sát ban đầu: đối thủ toàn cầu & Việt Nam

**Phát hiện chính**

- **Monarch Money** (~99,99 USD/năm): dẫn đầu nhóm budget + net-worth tracking, kết nối ngân hàng và tài khoản đầu tư (thị trường Mỹ); được đánh giá là thay thế tốt nhất cho Empower.
- **Empower** (Personal Dashboard): miễn phí, mạnh về dashboard tài sản/đầu tư và kế hoạch hưu trí — mô hình freemium dựa trên dịch vụ quản lý tài sản.
- **Kubera**: trả phí, mạnh nhất về "theo dõi mọi thứ bạn sở hữu" — crypto, bất động sản, tài sản phi truyền thống; là chuẩn tham chiếu cho Module A của smart-invest.
- Nhánh khác đáng chú ý: **Quicken Simplifi** (budget + net worth), **TrackWorth** (privacy-first, hỗ trợ toàn cầu, có free plan), **Origin Financial** (đối thủ mới của Empower).
- **Việt Nam:** **Finhay** — nền tảng tài chính số cá nhân (thanh toán, tích luỹ, đầu tư, dòng tiền, nạp/rút 24/7); **FireAnt** — phân tích chứng khoán, tin tức, cộng đồng nhà đầu tư, liên kết giao dịch qua Chứng khoán Shinhan; **SSI iBoard** (iBoard Pro/Web) — giao dịch cơ sở & phái sinh, 7 lệnh điều kiện, mục "Tài sản & Hiệu suất đầu tư" đầy đủ; **Investify** (investify.vn) — nền tảng nghiên cứu đầu tư bằng AI (stock research, đánh giá chuyên sâu, portfolio tracking); **Finstock** — tín hiệu giao dịch tức thì.
- **Khoảng trống thị trường (gap):** chưa có sản phẩm nào cho người dùng Việt Nam kết hợp đồng thời (a) quản lý tài sản toàn-dịa gồm BĐS/vàng/crypto/nợ, (b) điểm rủi ro toàn cầu/địa chính trị quan sát được, (c) đề xuất theo kỳ vọng cá nhân, (d) phân tích sâu mã chứng khoán. Đây là differentiator của smart-invest.

**Nguồn**

- Trang chính thức: [monarchmoney.com](https://www.monarchmoney.com), [empower.com](https://www.empower.com), [kubera.com](https://www.kubera.com), [quicken.com](https://www.quicken.com), [fireant.vn](https://fireant.vn), [ssi.com.vn](https://www.ssi.com.vn), [finhay.com.vn](https://finhay.com.vn), [investify.vn](https://investify.vn)
- Tổng hợp qua tìm kiếm web ngày 2026-10-28.

**Hàm ý cho smart-invest**

- Kế hoạch 4 module (product-plan.md) hợp thị trường; ưu tiên làm flagship GRI "quan sát được" vì không đối thủ VN nào có.
- Module A nên nhắm chuẩn trải nghiệm của Kubera ("mọi thứ bạn sở hữu") nhưng bản địa hoá: vàng SJC/nhẫn trơn, sổ tiết kiệm, BĐS.
- Cần một lượt nghiên cứu riêng cho Investify — đối thủ AI-research gần nhất với Module D.

---

## 2026-10-29 — Investify (deep-dive)

**Phát hiện chính**

- **Định vị:** nền tảng nghiên cứu đầu tư bằng AI cho nhà đầu tư Việt Nam ("Nghiên cứu cổ phiếu, đánh giá chuyên sâu, theo dõi danh mục – tất cả bằng AI"); web app `app.investify.vn` tự gọi là "AI companion for your finance and investment journey", có bản tiếng Việt + tiếng Anh.
- **Tính năng cốt lõi:** nghiên cứu/đánh giá cổ phiếu bằng AI (xếp hạng và giá trị hợp lý/fair value tổng hợp tự động từ dữ liệu công khai), theo dõi danh mục kèm dashboard, tin tức thị trường, gợi ý nội dung cá nhân hoá; blog có chuyên mục phân tích doanh nghiệp và chuỗi "Market Beat" (còn cập nhật tới 5/2026), kèm kênh YouTube phân tích cổ phiếu.
- **Giá/gói (VND, đã gồm VAT):** Basic miễn phí (50 tín dụng AI, 1 danh mục, tín dụng làm mới mỗi 30 ngày); Professional 199.000đ/tháng (500 tín dụng) hoặc 1.990.000đ/năm (6.000 tín dụng); gói mua thêm tín dụng không hết hạn 149.000đ/250 → 519.000đ/1.000; khuyến mãi "Early Bird 2026" −40% tới 31/12/2026 (quy đổi ≈ 99.500đ/tháng). Không có trial riêng — gói Basic đóng vai trò dùng thử.
- **Mô hình tín dụng (credit-based):** mọi thao tác AI tiêu tín dụng; hết tín dụng phải chờ làm mới 30 ngày (Basic) hoặc mua thêm — freemium đủ trải nghiệm ban đầu nhưng đẩy monetisation khá sớm.
- **Vị thế pháp lý:** tự xác định là "nền tảng công nghệ cung cấp công cụ nghiên cứu và thông tin đầu tư bằng AI", **không phải** công ty chứng khoán/quản lý quỹ, không tư vấn đầu tư cá nhân hoá; xếp hạng/fair value chỉ mang tính tham khảo — cùng tư thế "công cụ + disclaimer" mà smart-invest định theo (C6).
- **Điểm yếu quan sát được:** toàn bộ tính năng nằm sau login wall nên bên ngoài khó đánh giá độ sâu báo cáo; chưa có review độc lập chuyên sâu từ báo chí lớn (đa phần là bài giới thiệu của chính đội ngũ trên Facebook/YouTube); chưa thấy app riêng trên Google Play/App Store VN rõ ràng (web-first) — khác hẳn FireAnt/TCBS vốn mạnh mobile.
- **Bối cảnh regulator:** SSC từng cảnh báo nhóm wealthtech Việt Nam nhận gửi tiền (2022, qua DealStreetAsia); Investify né rủi ro này bằng mô hình thu phí đăng ký thuần, không giữ tiền người dùng.
- **Cập nhật 2026:** blog/fanpage vẫn hoạt động đều (Market Beat 5/2026; fanpage đăng nhận định thị trường VPS, quỹ INFY, ETF); không tìm thấy thông tin gọi vốn hay số người dùng được công bố.

**Nguồn**

- Trang chính thức: [investify.vn](https://investify.vn), [investify.vn/en](https://investify.vn/en), [app.investify.vn](https://app.investify.vn)
- Giá: [investify.vn/pricing-policy](https://investify.vn/pricing-policy); nội dung: [investify.vn/blog](https://investify.vn/blog), [YouTube @investify_vn](https://www.youtube.com/@investify_vn); fanpage Facebook "Investify – Tài chính & Đầu tư" (đã kiểm tra ngày 2026-10-29)
- Bối cảnh: tổng hợp tìm kiếm web ngày 2026-10-29; cảnh báo wealthtech của SSC (DealStreetAsia 2022) và lưu ý dữ liệu công cụ AI có thể trễ (vietnam.vn 12/2024).

**Hàm ý cho smart-invest**

- **Xác nhận nhu cầu Module D:** Investify chứng minh thị trường VN sẵn sàng trả tiền cho báo cáo phân tích cổ phiếu bằng AI; nhưng họ chỉ làm đúng phạm vi D (stock research), bỏ trống Module A/C — smart-invest giữ differentiator "quản lý tài sản toàn-địa + GRI quan sát được + đề xuất theo hồ sơ", không cần đối đầu từng tính năng research.
- **Đối chiếu D3:** báo cáo deep-dive của họ là benchmark cần vượt — smart-invest phải rõ hơn ở trích nguồn, nhãn ngày cập nhật, và **rủi ro gắn GRI** (D3) vốn họ không có.
- **Đối chiếu D2/D5:** họ đưa xếp hạng chung cho mọi người dùng; smart-invest lọc theo hồ sơ ("phù hợp với hồ sơ của tôi", "kênh nào phù hợp với tôi") — đây là khác biệt chính cần nhấn khi so sánh sản phẩm.
- **Tham chiếu định giá:** mô hình tín dụng AI (free 50 credits + gói mua thêm) là tham chiếu tốt khi smart-invest thiết kế quota AI freemium; mức ~1,99 triệu/năm (sau giảm 40%) cho mặt bằng giá công cụ nghiên cứu AI cá nhân tại VN.
- **Kênh phân phối:** họ web-first, chưa có app mobile rõ ràng — cơ hội cho smart-invest nếu mobile-first (PWA) mượt hơn.
- **Bài học minh bạch:** login wall + thiếu review độc lập làm giảm niềm tin từ bên ngoài; smart-invest nên công khai mẫu báo cáo D3 và chủ động khuyến khích review độc lập từ sớm.

---
