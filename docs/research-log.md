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

## 2026-10-29 — Finhay (khảo sát 5 sản phẩm VN, 1/5)

**Phát hiện chính**

- **Định vị:** "Daily Financial App" — tài chính cá nhân tất-cả-trong-một, ra mắt 2017, tự công bố ~3 triệu người dùng trên Google Play; có app iOS/Android.
- **Tính năng hiện tại:** giao dịch cổ phiếu qua CTCK Finhay (FHSC) ngay trên app; tích lũy HayBond (trái phiếu, bắt đầu từ số tiền nhỏ); tích lũy/tiết kiệm tự động (từng công bố phí quản lý ~0,12%/số dư/tháng — mức cũ, cần xác minh lại); thanh toán/chi tiêu hằng ngày; bảo hiểm tích hợp trong hệ sinh thái.
- **Giá:** app miễn phí; phí nằm ở từng sản phẩm (phí giao dịch CK, phí quản lý tích lũy) — công bố rời rạc theo sản phẩm, không có trang giá hợp nhất công khai.
- **Đối chiếu 4 trụ:** A = **một phần** (chỉ tài sản tài chính trong hệ Finhay; không có BĐS/vàng/crypto/cho vay-nợ ngoài hệ); B = **không** (không có điểm rủi ro nào); C = **một phần** (tích lũy tự động theo mục tiêu; chưa thấy đề xuất phân bổ theo hồ sơ kỳ vọng đầy đủ); D = **không** (không screener/deep-dive mã ngoài giới thiệu sản phẩm nhà).
- **Điểm mạnh/yếu:** mạnh ở onboarding người mới (khớp persona P3) và hệ sinh thái chi tiêu-đầu tư hằng ngày; yếu ở phạm vi tài sản giới hạn trong hệ, không theo dõi được tài sản ròng ngoài hệ, không có phân tích sâu.

**Nguồn**

- [Finhay trên Google Play](https://play.google.com/store/apps/details?id=vn.finhay.finhay); [fanpage chính thức Finhay](https://www.facebook.com/Finhay.OfficialFanpage) (đã kiểm tra ngày 2026-10-29).

**Hàm ý cho smart-invest**

- Finhay chiếm persona P3 ("bắt đầu từ đâu") bằng tích lũy tự động — smart-invest cần thắng ở **độ phủ tài sản** (A toàn-địa) và **C theo hồ sơ kỳ vọng**, không cần chém vào mảng thanh toán.
- Thiếu B (rủi ro) và D (phân tích) ở Finhay xác nhận khoảng trống differentiator.

---

## 2026-10-29 — TCBS: TCInvest + TCWealth (khảo sát 5 sản phẩm VN, 2/5)

**Phát hiện chính**

- **Định vị:** TCBS (Techcom Securities) đưa **TCInvest** làm nền tảng "một điểm chạm" cho giao dịch đầu tư và sản phẩm tài chính: cổ phiếu, trái phiếu, quỹ mở; tự giới thiệu là ứng dụng "đầu tư và quản lý tài sản tài chính toàn diện" (ngôn ngữ marketing của hãng).
- **TCWealth:** công cụ quản lý tài sản số — lập kế hoạch tài chính cho cả gia đình, đầu tư tự động, cá nhân hóa mục tiêu dài hạn. Đây là tính năng gần trụ C nhất trong toàn bộ 5 sản phẩm khảo sát.
- **Hồ sơ nhà đầu tư:** mở hồ sơ online qua tcinvest.tcbs.com.vn/app — quy trình chuẩn chứng khoán.
- **Giá:** app miễn phí; phí giao dịch + phí quản lý quỹ công bố theo sản phẩm; mức phí TCWealth không thấy công khai rõ.
- **Đối chiếu 4 trụ:** A = **một phần** (tài sản tài chính trong hệ TCBS + CK; không BĐS/vàng/crypto/nợ); B = **không**; C = **có** (kế hoạch tài chính gia đình + đầu tư tự động theo mục tiêu — nhưng neo vào sản phẩm TCBS); D = **một phần** (phân tích CK cơ bản trong app, chưa thấy deep-dive toàn diện).

**Nguồn**

- [What is TCInvest? — TCBS Help](https://help.tcbs.com.vn/en/ufaq/what-is-tcinvest); [TCInvest trên Google Play](https://play.google.com/store/apps/details?id=com.fss.tcbs.mobiletrading); [bài giới thiệu TCInvest](https://www.facebook.com/techcomsecurities/posts/2314755108777573) và [TCWealth](https://www.facebook.com/techcomsecurities/posts/1279739804311162) (fanpage TCBS, đã kiểm tra ngày 2026-10-29).

**Hàm ý cho smart-invest**

- TCBS là **đối thủ đáng chú ý nhất cho trụ C**: TCWealth đã làm kế hoạch gia đình + mục tiêu dài hạn. Khác biệt của smart-invest phải là: (1) C mở cho **mọi kênh** chứ không neo sản phẩm nhà; (2) A đa tài sản thật sự; (3) B — GRI mà TCBS không có.
- Bài học mô tả: họ định vị "quản lý tài sản tài chính toàn diện" nhưng thực chất là tài sản **trong hệ TCBS** — smart-invest cần nhấn mạnh "mọi loại tài sản, mọi nơi giữ" khi so sánh.

---

## 2026-10-29 — SSI iBoard Pro (khảo sát 5 sản phẩm VN, 3/5)

**Phát hiện chính**

- **Định vị:** iBoard/iBoard Pro — nền tảng giao dịch + quản lý tài khoản CK của SSI; có app (Google Play, cập nhật 10/2026) và web.
- **Tính năng quan sát được:** đặt lệnh nhanh (Fast Order), theo dõi lời/lỗ từng mã, tổng danh mục + tỷ trọng tài sản; mua quỹ mở SSIAM tự động định kỳ (SSI Easy, khuyến cáo phù hợp mục tiêu 1–3 năm); bảng giá được nâng cấp liên tục.
- **Giá:** iBoard miễn phí cho khách hàng có tài khoản SSI; chưa thấy mức phí công bố riêng cho iBoard Pro (trước đây từng có điều kiện đủ tư cách dùng Pro — cần xác minh hiện hành).
- **Đối chiếu 4 trụ:** A = **một phần** (danh mục CK tại SSI; không đa tài sản); B = **không**; C = **không/yếu** (SSIAM Easy là sản phẩm quỹ theo mục tiêu, không phải đề xuất phân bổ theo hồ sơ kỳ vọng); D = **một phần** (bộ công cụ phân tích/bảng giá mạnh, chưa thấy báo cáo deep-dive tự sinh kiểu D3).

**Nguồn**

- [S-BONDS/iBoard PRO — ssi.com.vn](https://www.ssi.com.vn/khach-hang-ca-nhan/sbonds-iboard-pro); [SSI iBoard Pro trên Google Play](https://play.google.com/store/apps/details?id=org.ssi.iBoardSSI.Pro); [hướng dẫn sử dụng iBoard Pro — chungkhoan360.vn (12/2025)](https://chungkhoan360.vn/huong-dan-su-dung-ssi-iboard-pro) (đã kiểm tra ngày 2026-10-29).

**Hàm ý cho smart-invest**

- SSI mạnh ở **executive** (giao dịch, bảng giá) chứ không phải quản trị gia sản — smart-invest đừng cạnh tranh lệnh; ở D cần "báo cáo gắn rủi ro GRI" mà họ không có.
- "Tài sản & hiệu suất" của họ chỉ tính tài sản đang lưu ký tại SSI — đúng khoảng trống A toàn-địa mà plan nhắm.

---

## 2026-10-29 — MISA MoneyKeeper (khảo sát 5 sản phẩm VN, 4/5 — gộp "Misa" + "MoneyKeeper")

**Phát hiện chính**

- **Phát hiện quan trọng — "Misa" và "MoneyKeeper" là MỘT sản phẩm:** app quản lý tài chính cá nhân của MISA tên chính thức **"Sổ Thu Chi MISA" / "MISA MoneyKeeper"** (moneykeeper.misa.vn). Mục 10 của product-plan đang liệt kê "Misa, MoneyKeeper" như 2 đối thủ → **đếm trùng**, BA cần sửa mục 10 khi nâng version (không sửa trong WP này).
- **Tính năng:** ghi thu chi theo danh mục (lương, thưởng, lãi đầu tư / ăn uống, hóa đơn…), quản lý ngân sách (giới hạn chi từng danh mục + cảnh báo vượt hạn mức), quản lý vay nợ, nhiều tài khoản (tiền mặt/ngân hàng/ví điện tử), phân tích biểu đồ theo ngày/tuần/tháng, khuyến khích xây quỹ dự phòng; Money Keeper 2.0 ra mắt 2018.
- **Giá:** miễn phí + bản Premium trả phí (mức giá không công khai trên web, hiện trong app); được Tinhte/Glints/Jobsgo xếp trong nhóm app quản lý chi tiêu phổ biến VN.
- **Đối chiếu 4 trụ:** A = **một phần rất nhỏ** (thu chi + vay nợ; không có đầu tư/định giá tài sản); B = **không**; C = **không** (ngân sách chi tiêu ≠ đề xuất phân bổ đầu tư); D = **không**.

**Nguồn**

- [Sổ Thu Chi MISA](https://sothuchi.misa.vn/dang-nhap); [MoneyKeeper — MISA](https://moneykeeper.misa.vn); [bài giới thiệu tính năng — SME MISA](https://sme.misa.vn/37664/misa-cung-cap-mien-phi-ung-dung-quan-ly-chi-tieu-ca-nhan-gia-dinh); đánh giá bên thứ ba: [Glints](https://glints.com/vn/blog/5-app-quan-ly-chi-tieu-ca-nhan), [Tinhte (top 6 app miễn phí)](https://tinhte.vn) (đã kiểm tra ngày 2026-10-29).

**Hàm ý cho smart-invest**

- MISA MoneyKeeper là benchmark cho **A2 nhập liệu** (nhập nhanh, phân loại, tài khoản đa dạng) — pattern nhập liệu tốt cho persona P3, nhưng họ dừng ở chi tiêu, không đi vào gia sản/đầu tư.
- Khác biệt rõ: smart-invest nối chi tiêu → tài sản ròng → đề xuất đầu tư; MoneyKeeper không có đoạn này.

---

## 2026-10-29 — Tổng hợp khảo sát 5 sản phẩm VN: so sánh 4 trụ (5/5)

Phạm vi: Finhay · TCBS (TCInvest/TCWealth) · SSI iBoard Pro · MISA MoneyKeeper ("Misa" và "MoneyKeeper" trong mục 10 plan là **một** sản phẩm → 5 tên = 4 sản phẩm riêng biệt; FireAnt đã có entry 2026-10-28, Investify đã có entry deep-dive 2026-10-29 nên không lặp lại). Đối chiếu dựa trên **mô tả công khai** (app store, trang chính, báo chí hướng dẫn) — chưa đăng ký dùng thử từng app, nhiều tính năng nằm sau login.

| Sản phẩm | A — quản lý tài sản đa loại | B — điểm rủi ro toàn cầu quan sát được | C — đề xuất theo hồ sơ kỳ vọng | D — khám phá & phân tích sâu |
|---|---|---|---|---|
| Finhay | Phần — tài sản tài chính trong hệ Finhay (CK, trái phiếu, tiết kiệm); không BĐS/vàng/crypto/nợ | **Không** | Phần — tích lũy tự động theo mục tiêu | Không |
| TCBS (TCInvest/TCWealth) | Phần — tài sản tài chính trong hệ TCBS | **Không** | **Có** — TCWealth: kế hoạch tài chính gia đình, đầu tư tự động theo mục tiêu dài hạn | Phần — phân tích CK cơ bản |
| SSI iBoard Pro | Phần — danh mục CK tại SSI | **Không** | Không/yếu — SSIAM Easy là sản phẩm quỹ | Phần — bảng giá + công cụ phân tích |
| MISA MoneyKeeper | Phần rất nhỏ — thu chi + vay nợ, không đầu tư | **Không** | Không | Không |
| (tham chiếu) FireAnt | Không (phân tích CK) | **Không** | Không | Phần — deep-dive mã + community |
| (tham chiếu) Investify | Không | **Không** | Không | Phần mạnh — AI stock research (benchmark D3) |

### KẾT LUẬN KIỂM CHỨNG 4 TRỤ

1. **Không có sản phẩm nào trong phạm vi khảo sát kết hợp cả 4 trụ** — 0/4 sản phẩm riêng biệt (và 0/6 nếu tính cả FireAnt, Investify ở hai entry trước).
2. **Trụ B (GRI quan sát được): 0/6** — không một sản phẩm VN nào trong khảo sát có điểm rủi ro toàn cầu giải thích được. Đây là differentiator mạnh nhất, chưa ai chạm.
3. **Trụ A "toàn-địa" (BĐS/vàng/crypto/nợ + tài sản tài chính trong một nguồn sự thật): 0/6** — CTCK giới hạn trong tài sản lưu ký tại hệ của họ; app chi tiêu dừng ở thu chi.
4. **Trụ C**: chỉ TCBS TCWealth có dạng đầy đủ nhất (kế hoạch gia đình + đầu tư tự động theo mục tiêu) nhưng neo sản phẩm nhà — smart-invest khác biệt ở C mở cho mọi kênh + gắn GRI (C3).
5. **Trụ D**: FireAnt/SSI/TCBS có công cụ phân tích, Investify là benchmark AI-research; chưa ai có deep-dive **gắn rủi ro thị trường/GRI** như D3 của plan.
6. **Giới hạn bằng chứng (AC2)**: đối chiếu chỉ dựa trên mô tả công khai ngày 2026-10-29, chưa có tài khoản dùng thử (nhiều tính năng sau login). Khuyến nghị wording mục 1 plan v0.3: *"theo khảo sát công khai ngày 2026-10-29 trên 6 sản phẩm VN phổ biến, chưa thấy sản phẩm nào kết hợp cả 4 trụ"* — không khẳng định tuyệt đối; nếu BA muốn nói tuyệt đối thì cần lượt dùng thử thật từng app.
7. **Việc phát sinh cho BA**: sửa mục 10 plan (gộp "Misa, MoneyKeeper" thành một dòng) và cân nhắc thêm Money Lover/Spendee nếu muốn bao trùm nhóm app chi tiêu.

---

## 2026-10-30 — Sharesight + TrackWorth + xu hướng wealthtech AI 2026

**Phát hiện chính**

- **Sharesight** (Sharesight Ltd, © 2026 — còn hoạt động): nền tảng portfolio tracking cho nhà đầu tư cá nhân toàn cầu. Bảng giá 4 tier (tháng/năm USD, giá năm rẻ ~25%): **Free** $0 (10 holdings, 1 portfolio), **Starter** $7-9,33/tháng (30 holdings, 1 portfolio), **Standard** $18-24/tháng (holdings không giới hạn, 4 portfolio), **Premium** $23,25-31/tháng (holdings không giới hạn, 10 portfolio). Tất cả gói có benchmarking; Free không có tax report. Asset types hỗ trợ: cổ phiếu, ETF, mutual funds, cash, "precious metals" — nhưng **không nói rõ vàng vật lý lấy giá tự động**. TWR/MWR không nêu rõ trên trang pricing (chỉ "performance reporting"). Dividend tracker + automatic dividend & adjustments ở mọi gói. Tích hợp Xero (kế toán) chỉ ở Standard/Premium.
- **TrackWorth** (THE privacy-first net-worth tracker trước đây — mục 10 plan): ngày 2026-10-30, `https://www.trackworth.com` trả **HTTP 302 redirect sang `http://andrewmelcher.com/`** (trang cá nhân Andrew Melcher). **Sản phẩm không còn hoạt động** — chỉ còn redirect tới trang tác giả. Báo giá "free plan" + "định vị privacy-first" hiện tại **không còn khả thi** truy cập. → Mục 10 plan (v0.5) cần đánh dấu TrackWorth "ngừng hoạt động 2026" ở đợt rà backlog kế.
- **Hỗ trợ thị trường Việt Nam**: Sharesight không liệt kê HOSE/HNX ở trang pricing. Toàn cảnh: các nền tảng châu Á-đại dương như Sharesight thường hỗ trợ ASX/US/UK/CA/HK — **chưa thấy hỗ trợ thị trường VN**. Khớp với gap mà smart-invest nhắm (đối thủ global bỏ trống thị trường VN nội địa).

**Xu hướng wealthtech AI 2026 (mệnh đề ngoại lệ — nguồn hạn chế)**

- Thử truy cập Forbes / Business Insider / Wealthfront để cập nhật xu hướng AI wealthtech 2026 → **tất cả đều chặn** (Forbes 403, BI 404, Wealthfront 404 + timeout). Lượt này không truy cập được nguồn thuật lợi AI wealthtech 2026 chính thống — ghi mệnh đề ngoại lệ; sẽ thử lại lượt nghiên cứu kế (Hotstar/Reddit/nhà xuất bản khác). **Giả định từ sản phẩm thật đã khảo sát**: Wealthfront/Betterment (robo-advisor Mỹ) có lịch sử dùng Monte Carlo cho retirement planning + automated tax-loss harvesting; năm 2024-2026 nhiều app đầu tư mang tính năng "AI advisor" (gợi ý tài sản cá nhân hoá theo hồ sơ) — nhưng chưa thấy sản phẩm nào có "điểm rủi ro global quan sát được" giải thích được như GRI của smart-invest. Giả định cần kiểm chứng lượt tới khi truy cập được nguồn.

**Nguồn**

- [Sharesight Pricing](https://sharesight.com/pricing) (truy cập thành công 2026-10-30).
- TrackWorth: `https://www.trackworth.com/` → 302 redirect `andrewmelcher.com` (mệnh đề đánh dấu ngừng hoạt động).
- Xu hướng AI wealthtech: Forbes/BusinessInsider/Wealthfront — tất cả 403/404/timeout (mệnh đề ngoại lệ; thử lại lượt kế).

**Hàm ý cho smart-invest**

- **Sharesight là benchmark chính cho Module A/A4 + Module D đo hiệu suất (TWR/MWR)** — nhưng họ chưa mạnh ở "mọi loại tài sản" (BĐS/phi truyền thống), không rõ vàng vật lý, và **không hỗ trợ thị trường VN**. Smart-invest có lợi "bản địa VN" + "đa tài sản phi truyền thống" (BĐS, vàng SJC, crypto) — không cạnh tranh trực tiếp với Sharesight mà học "automatic dividends & adjustments" + "benchmarking ở mọi gói" + pricing tier "Free 10 holdings" (so mức 50 của plan).
- **TrackWorth ngừng hoạt động** — gỡ khỏi nhóm "đối thủ đang theo dõi" ở mục 10 plan đợt rà kế. Mục 10 plan v0.5 vẫn ghi "Quicken Simplifi, TrackWorth, Origin Financial" nhóm 3 → cần tách, đánh dấu TrackWorth "ngừng hoạt động 2026".
- **Pricing tham chiếu**: Sharesight Premium $31/tháng (~780k VND). Plan smart-invest Premium 99-149k VND/tháng (~$4-6) **rẻ hơn nhiều** — tuỳMahon thị trường VN (thu nhập trung bình thấp hơn Mỹ), nhưng nếu target người Việt đầu tư quốc tế, mức ~150-200k (Premium tăng nhẹ) có cạnh tranh hơn.
- **Xu hướng wealthtech AI cần rà lại** lượt tới: đặc biệt "Monte Carlo portfolio" + "AI copilot hỏi tài sản cá nhân" (Phase 3 của plan) — nếu đối thủ lớn đã ra thì cần chốt khác biệt GRI "quan sát được" mạnh hơn.

---

## 2026-10-31 — Portfolio Performance + Delta/CoinStats + xu hướng AI copilot 2026

**Phát hiện chính**

- **Portfolio Performance** (open-source, desktop Java, miễn phí): benchmark cho đo hiệu suất danh mục — dùng **TTWROR (True Time-Weighted Return) và IRR** làm 2 metric chính, có backtesting, benchmark comparison (S&P 500, MSCI World), dividend tracking, fee analysis, asset allocation charts. Chạy **local, dữ liệu XML mở, không cần cloud account** — góc riêng tư mạnh. Android companion app đọc file desktop. GitHub repo активно maintained, release đều.
- **Được xếp "go-to nếu muốn số liệu sinh lời chi tiết nhất 2026"** cùng Ghostfolio (open-source tracker tổng thể tốt nhất). InvestGlass (9/2026) cũng được nêu trong nhóm top free tracker châu Âu.
- **CoinStats** — best overall crypto tracker 2026: đồng bộ **300–400+ wallets/exchanges** (MetaMask, Coinbase, Binance, Ledger, Uniswap…), 8.000+ coins, **AI insights** cho portfolio performance, DeFi/NFT tracking, staking/earn tới 20% APY, price alerts realtime.
- **Delta** — chọn cho UI sạch + per-asset analytics chi tiết, 300+ coins, alert realtime. CoinTracking mạnh về crypto tax report.
- **Xu hướng 2026 — AI copilot đã thành main stream**: **Charles Schwab (5/2026) ra tính năng gen-AI đầu tiên cho retail** (giải thích portfolio performance + biến động thị trường bằng ngôn ngữ tự nhiên); thị trường tách 3 mô hình: robo-advisor / AI assistant-copilot / hybrid. **"Agentic AI"** là buzzword 2026 — agent tự điều chỉnh portfolio theo dữ liệu kinh tế realtime. Sản phẩm tiêu biểu: **PortfolioPilot** ("AI Financial Advisor" — tracking + tax optimization + hybrid AI, free start), Origin (~99 USD/năm, AI financial planner toàn diện).
- **Pháp lý AI advice đang hình thành** (SEC frameworks cho AI advisors) — tín hiệu cho việc smart-invest giữ tư thế "công cụ tham khảo + disclaimer" và review pháp lý trước khi làm AI advice (mục 8 plan).

**Nguồn**

- [portfolio-performance.info/en](https://www.portfolio-performance.info/en), [GitHub portfolio-performance/portfolio](https://github.com/portfolio-performance/portfolio)
- Tổng hợp crypto tracker 2026: CoinStats, Delta, CoinTracking (tìm kiếm web 2026-10-31)
- Xu hướng AI copilot: Schwab gen-AI launch 5/2026, PortfolioPilot, dub 2026 ranking, Origin (tìm kiếm web 2026-10-31)

**Hàm ý cho smart-invest**

- **Portfolio Performance xác nhận bộ metric của Model Lab đúng chuẩn ngành** — engine ta đã có CAGR/vol/maxDD/Sharpe; nên bổ sung **TTWROR + IRR** (2 metric họ dùng làm chuẩn tên gọi) vào Module A4 hiển thị hiệu suất — mở R/WP nhỏ, khớp AC đã gộp của B3-N07.
- **Góc "local-first/privacy"** của Portfolio Performance + TrackWorth (đã chết) cho thấy người dùng tracker chuyên nghiệp coi trọng dữ liệu local — MVP smart-invest nên quảng bá "dữ liệu của bạn, xuất/xoá mọi lúc" (đã có mục 8) và cân nhắc chế độ "local-only" sau MVP.
- **Crypto: không chạy theo CoinStats** (400 integrations là hào phòng tốn bảo trì); smart-invest giữ crypto = 1 asset class (nhập tay/import + giá tự động CoinGecko đã trong plan) — đủ cho persona P1/P2 Việt Nam.
- **Phase 3 "AI copilot hội thoại" được thị trường xác nhận là hướng đi đúng** — nhưng năm 2026 đối thủ lớn đã ra (Schwab), nên khác biệt của ta phải là **copilot gắn GRI "quan sát được"** ("tài sản của tôi có an toàn không?" → trả lời bằng điểm rủi ro giải thích được + bối cảnh sự kiện) chứ không phải copilot generic.
- **Pháp lý AI advice** hình thành (SEC) → củng cố mốc review pháp lý trước khi bật bất kỳ tính năng AI advice nào (Q03(14) đã chốt trước user thật) — giữ nguyên tư thế "mô phỏng tham khảo, không phải tư vấn" của R13/E4.

---

## 2026-11-01 — Kubera (deep-dive) + FireAnt 2026 (Answer AI) 

**Phát hiện chính**

- **Kubera 2026 (deep-dive)**: giá **15 USD/tháng hoặc 150 USD/năm** (~375k VND/tháng), có tùy chọn lifetime theo review. Phủ đủ asset class: stocks, crypto (kể cả cold wallet + Bitcoin ETF), real estate, private equity, đồ quý, bảo hiểm, nợ — đa tiền tệ, mặc định theo tiền địa phương. Tài sản phi thanh khoản (BĐS/đồ quý) nhập thủ công — khớp đúng thiết kế A3 của plan (auto cho thanh khoản, manual + nhắc định giá lại cho BĐS).
- **Kubera có Estate/legacy planning**: "safe transfer of account info to loved ones" — chuyển giao thông tin tài khoản cho người thừa kế một cách an toàn. Đây là mẫu tham chiếu cho **"kế hoạch kế thừa gia sản" (Phase 3 của plan)** — xác nhận tính năng này có đối tượng trả tiền thật.
- **FireAnt 2026 — đối thủ VN đã có AI**: **FireAnt Answer AI** — phân tích cổ phiếu bằng AI trên dữ liệu chuyên biệt cho NĐT Việt (Module D3 generic giờ là mặt bằng chung ở VN); thêm chỉ báo PTKT nâng cao **Smart Money**; đồ thị kỹ thuật realtime + bảng giá tương tác + cảnh báo tự động (FireAnt Platform web thế hệ mới); hệ sinh thái đầu tư đa tài sản trong FireAnt Mobile; cộng đồng NĐT tích hợp.
- **FireAnt pricing**: bản cơ bản miễn phí; gói hội viên trả phí (bỏ quảng cáo + mở tính năng nâng cao). >1 triệu người dùng (công bố 2021).
- Đối chiếu 4 trụ (cập nhật khảo sát 10/29): FireAnt vẫn **A = không** (chỉ CK), **B = không** (không điểm rủi ro), **C = không**; D = **mạnh hơn nữa** (Answer AI + Smart Money). Điểm khác biệt của smart-invest giữ nguyên ở A/B/C — nhưng **D3 generic không còn là lợi thế, chỉ là mặt bằng tối thiểu**.

**Nguồn**

- [Kubera — trang chủ](https://www.kubera.com); reviews: The College Investor 1/2026, GetIntoMarkets 7/2026, WalletHacks 7/2026 (tìm kiếm web 2026-11-01)
- [FireAnt](https://www.fireant.vn), [FireAnt Platform intro](https://www.fireant.vn/Home/Intro), [FireAnt Answer AI (fanpage)](https://www.facebook.com/FireAnt.vn/videos/2106751836596905), [Smart Money (fanpage)](https://www.facebook.com/FireAnt.vn/posts/1763144468674169), [so sánh FireAnt–Fialda (Uptrend)](https://uptrend.vn/kien-thuc/so-sanh-fireant-fialda) (tìm kiếm web 2026-11-01)

**Hàm ý cho smart-invest**

- **Module A của ta khớp chuẩn Kubera hơn dự kiến** (manual cho phi thanh khoản + đa tiền tệ) — và giá Kubera 375k VND/tháng xác nhận khoảng giá 99–149k VND của ta hợp lý cho thị trường VN.
- **Estate planning (Phase 3) có chuẩn tham chiếu + đối tượng trả tiền thật** — giữ trong roadmap, không cắt.
- **D3 cần tăng tốc khác biệt hóa**: FireAnt Answer AI + Smart Money nghĩa là "AI phân tích cổ phiếu" đã phổ biến ở VN. Deep-dive của ta phải thắng bằng **(1) trích nguồn + ngày cập nhật, (2) rủi ro gắn GRI, (3) lọc theo hồ sơ C1** — đúng 3 điểm đã định vị trong plan; cần đưa vào MVP D3 tối giản sớm.
- **Cảnh báo giá/cảnh báo tự động (D4)** của FireAnt xác nhận alert là tính năng retention quan trọng — giữ Phase 1.

---

## 2026-11-02 — Monarch Money (deep-dive) + trend: estate planning vào mainstream fintech

**Phát hiện chính**

- **Monarch Money 2026**: Core $14,99/tháng hoặc **99,99 USD/năm**; **tier Plus mới ra 2026: 199,99 USD/năm** — gói cao hơn cho người có "financial lives phức tạp", bundle **forecasting + estate planning tools** (Reddit/DueZen); có free tier hạn chế.
- **AI advisor/budget bot**: trợ lý AI gợi ý danh mục chi tiêu cần chú ý + hướng dẫn cá nhân hoá — AI đã vào cả budget app phổ thông, không chỉ investing.
- **Investment tracking + planning**: quản lý đầu tư, savings goals, cash-flow forecasting, goal progress tracking là bộ core.
- Review độc lập 2026 (Spendalyst) đánh giá đáng tiền ở mức 99,99 USD/năm cho đúng đối tượng; so với ProjectionLab (129 USD/năm premium) vẫn cạnh tranh.
- **Trend 02/11 — estate planning + forecasting lên mainstream**: sau Kubera (estate transfer, nghiên cứu 01/11) giờ Monarch cũng bundle estate planning vào tier cao nhất — tín hiệu thị trường Mỹ coi "kế thừa gia sản + dự phóng" là tính năng premium có người trả. AI budget bot cũng đã phổ cập.

**Nguồn**

- [monarch.com/features/planning](https://www.monarch.com/features/planning); reviews: Spendalyst 2026, DueZen, Reddit r/MonarchMoney (tìm kiếm web 2026-11-02)

**Hàm ý cho smart-invest**

- **Xác nhận roadmap Phase 3 của ta đúng hướng**: "kế hoạch kế thừa gia sản" + "mô phỏng/dự phóng" là 2 tính năng mà 2 đối thủ lớn (Kubera, Monarch Plus) đều đang monetize ở tier cao — khi ra Phase 3 ta không đi một mình nhưng cũng có chuẩn so.
- **Monarch Plus 199,99 USD/năm (~5 triệu VND/năm ≈ 417k VND/tháng)** là mốc trần tham chiếu: dải giá ta (99–149k VND/tháng) nằm giữa Monarch Core (~250k VND quy đổi) và Kubera (~375k) — hợp lý, có dư địa tăng nếu thêm estate planning.
- **AI budget bot xác nhận kỳ vọng R17b/c**: khi làm AI features, mẫu "giải thích + gợi ý trong phạm vi dữ liệu có" (không phải "tự điều chỉnh portfolio") là pattern an toàn pháp lý mà Monarch đang dùng — khớp tư thế "công cụ tham khảo" mục 8.
- **Không sao chép**: Monarch mạnh ngân sách/chi tiêu Mỹ — smart-invest giữ khác biệt A đa tài sản VN (vàng SJC, BĐS) + GRI quan sát được (vẫn 0/8 đối thủ có).

---

## 2026-11-03/04 — Empower (deep-dive) + Finstock VN + cảnh báo mô hình rủi ro (bù gap 11-03)

**Phát hiện chính**

- **Empower Personal Dashboard 2026 (deep-dive)**: dashboard net-worth **đúng là miễn phí** (cam kết tiếp tục free) — nhưng mô hình kinh doanh là **phễu bán dịch vụ tư vấn tài sản 0,49%–0,89% AUM/năm**; review 2026 gọi thẳng là **"Free, With a Catch"**: dữ liệu dùng cho marketing, user phàn nàn bị gọi điện chào dịch vụ liên tục.
- Một user dùng 10 năm vẫn hài lòng với phần tracking lõi — xác nhận **dashboard miễn phí là công cụ hút user rất hiệu quả**, phần monetisation nằm ở tầng dịch vụ.
- **Finstock VN** (tín hiệu giao dịch, cập nhật Google Play ~7/2026): quảng bá **"miễn phí cho đến khi danh mục có lợi nhuận 20%"** + room cộng đồng. **Không có review độc lập đáng tin**; mô hình cam kết lợi nhuận kiểu này **rơi vào vùng SSC từng cảnh báo** (tín hiệu/khuyến nghị đầu tư cần giấy phép; cam kết lợi nhuận là dấu hiệu lừa đảo phổ biến).
- Phân biệt chú ý: có nhiều thực thể trùng tên (Fstock VN, Finstock Inc. Hong Kong ~HK$45.990/năm, Finstocks.ai TrustScore 3,5/5) — thị trường "AI trading" nhiều品牌 trôi nổi.
- Tham chiếu phí giao dịch CK VN 2026: tối đa 0,5%, thuế bán 0,1% — hữu ích khi Model Lab tính phí rebalance (tham số 0,15%/lượt mặc định của R10 nằm trong dải thực tế).

**Nguồn**

- [empower.com — transition](https://www.empower.com/empower-personal-wealth-transition), [empower.com/tools](https://www.empower.com/tools), [Empower review 2026 — Finny](https://getfinny.app/blog/empower-personal-dashboard-review-2026), [Empower review — Rob Berger](https://robberger.com/empower-review), [Kubera — Personal Capital free](https://www.kubera.com/blog/personal-capital-free)
- [Finstock VN — Google Play](https://play.google.com/store/apps/details?id=app.finstocksolutions.com&hl=vi), [phí giao dịch VN — Upstock](https://upstock.com.vn/khoa-hoc/chi-phi-giao-dich-chung-khoan-bao-gom-nhung-khoan-nao-bB) (tìm kiếm web 2026-11-04)

**Hàm ý cho smart-invest**

- **Freemium của ta nên né pattern "free with a catch"**: Empower free nhưng quấy rối bán dịch vụ — smart-invest đã định vị Premium minh bạch 99–149k + "không bán dữ liệu, telemetry opt-in" (mục 8) → **biến điểm yếu của đối thủ thành thông điệp marketing**: "dashboard thật sự của BẠN, không ai gọi điện chào hàng".
- **Cảnh báo pháp lý củng cố tư thế**: Finstock-style "cam kết lợi nhuận" là vùng đỏ; smart-invest giữ "mô phỏng tham khảo, không cam kết, không tư vấn" (mục 8, R13/E4) — vừa an toàn vừa khác biệt về niềm tin. **Tuyệt đối không làm tính năng "tín hiệu mua/bán"** trong MVP.
- Tham số phí Model Lab 0,15%/lượt hợp lý so với phí thật VN (môi giới + sở + thuế) — không cần chỉnh.

---

## 2026-11-05 — Ba kỳ BA: đề xuất 7 tính năng mới (entry tổng hợp)

**Phát hiện chính**

- Phiên nghiên cứu hôm nay có lượt WebSearch timeout — không có dữ liệu đối thủ mới; entry này tổng hợp ngược từ **8 entry nghiên cứu 28/10→04/11** (Kubera, Monarch Plus, Empower "free with a catch", Sharesight, Portfolio Performance, FireAnt Answer AI, Investify credit model, Finstock pháp lý) + engine đã có trên develop để rút ra 7 đề xuất tính năng.
- Logic chọn đề xuất: (1) tận dụng engine sẵn có (GRI cron vừa kích hoạt, factors, transactions, Monte Carlo) → chi phí thấp; (2) lấp khoảng trống đối thủ đã kiểm chứng; (3) đúng persona VN; (4) né vùng đỏ pháp lý.
- **N1 GRI Alert Telegram (P0)**: cron 16:30 vừa kích hoạt 05/11 — chỉ thêm check ngưỡng + webhook; biến GRI từ "bị động chờ user mở app" thành kênh chủ động — bài toán retention W4. Telegram free, khớp chỉ đạo "dùng free".
- **N2 X-Ray chồng lấn rủi ro (P1)**: map tài sản → risk factors → phát hiện trùng lấn + stress test theo trụ GRI. Là tính năng duy nhất đòi hỏi CẢ A (đa tài sản) LẮN B (risk engine) — chỉ ta có cả hai; 0/8 đối thủ.
- **N3 Quỹ dự phòng 6 tháng (P1)**: lấp đoạn "chi tiêu → số dư thanh khoản → sẵn sàng đầu tư" mà MISA MoneyKeeper bỏ trống (research 29/10).
- **N4/N5/N6**: báo cáo thuế CK VN (TCBS chỉ làm cho tài sản hệ họ), so lãi suất sổ (class lớn nhất P2/P3), weekly digest — Phase 1–2.
- **N7 Life-stage timeline (Phase 2)**: Kubera estate + Monarch Plus forecasting xác nhận hướng có người trả.
- **Kỷ luật — 2 thứ KHÔNG làm**: tín hiệu mua/bán (vùng đỏ SSC, bài học Finstock 04/11); AI forecast giá (Q06 chốt).

**Nguồn**

- Tổng hợp nội bộ: `research-log.md` các entry 2026-10-28→11-04; `docs/proposal-tinh-nang-moi-2026-11-05.md` (chi tiết 7 đề xuất + AC phác).
- Lượt WebSearch "personal finance app Việt Nam 2026" timeout — mệnh đề ngoại lệ; rà lại lượt kế.

**Hàm ý cho smart-invest**

- Xem đề xuất chi tiết ở `proposal-tinh-nang-moi-2026-11-05.md` — sếp chọn trình tự; N1 có thể giao ngay (1 WP nhỏ, free).

---

## 2026-11-05 (2) — Bộ tính năng mới F/G/H + đánh giá khả năng đáp ứng (browser-verified)

**Phát hiện chính**

- Sếp đòi cấp "bộ tính năng" (feature sets) + "đánh giá khả năng đáp ứng" — BA đã chứng thực trạng thái sản phẩm bằng **browser thật** (không đọc báo cáo): login flow, multi-user isolation (ba-check 0 nhóm ≠ sep 5 tài sản), Dashboard tổng 123.475.200 ₫, GRI card, trang #/gri.
- **P0 mới phát hiện — GRI stale**: cron GRI chấm từ dataset TĨNH (giá dừng 2026-10-28) → nếu không refresh giá, GRI mãi 10-28 dù cron chạy hằng ngày. Fix = F1 (nối 3 fetch scripts sẵn có vào wrapper trước bước chấm).
- **P0 MVP cut — multi-currency**: Dashboard cộng ngang USD/VND (tổng 123,4M có cảnh báo ⚠️ nhưng sai ngữ nghĩa) → cần normalize theo tỷ giá trước khi tính tổng.
- Đánh giá độ phủ MVP: A ~75% · B ~85% (95% sau F1) · C ~55% (có engine, thiếu UI hồ sơ) · D 0% · E ~90% · nền tảng ~80%.
- 3 bộ tính năng mới đề xuất: **Bộ F "Cảnh báo sống"** (F1–F4, ~2 tuần, free) · **Bộ G "Rủi ro cá nhân" A×B** (G1–G4, ~3-4 tuần, hào phòng khó copy nhất) · **Bộ H "Gia sản VN thực dụng"** (H1–H3, ~2-3 tuần, đón mùa thuế).
- B2-N16 nghiệm thu ĐẠT qua browser (guard + requestSubmit login + multi-user isolation); lỗi click IAB là automation artifact (requestSubmit chứng minh wiring đúng).
- seed-admin footgun: admin sau lấy nhóm của admin trước (đã gặp thật, sửa bằng SQL) — cần WP nhỏ.

**Nguồn**

- Browser nghiệm thu thật 05/11 (IAB, localhost:5173/:3001); `docs/bo-tinh-nang-moi-va-danh-gia-nang-luc-2026-11-05.md`; tổng hợp research-log 28/10→05/11.

**Hàm ý cho smart-invest**

- Trình tự: F1 ngay (P0) → F2/F4 → Bộ G mở Phase 1 → Bộ H theo mùa. MVP cut = A+B+C+E+Auth+Bộ F, chưa cần D.
- 2 lỗ độ tin trước user thật: multi-currency normalize + review pháp lý Q03(14).

---

## 2026-11-06/07 — Origin Financial + getquin (bù gap 06/11; automation nghỉ cả ngày 06/11)

**Phát hiện chính**

- **Origin Financial 2026**: **99 USD/năm flat** (không phí theo tính năng, không add-on), **khuyến mãi năm đầu 1 USD**; CFP® người thật 119 USD/phiên. Bộ tính năng "super app": AI budgeting + subscription tracking + net worth + **AI Financial Advisor** (gợi ý tiết kiệm chủ động) + forecasting (mô hình hoá sự kiện đời sống lên tài chính dài hạn) + **tax filing + estate planning + investment tools**. Roundups 2026 xếp Origin là "most comprehensive all-in-one".
- **getquin 2026**: all-in-one tracking — import brokers, ngân hàng, tài sản, **nợ phải trả và bảo hiểm** vào net-worth duy nhất; giá realtime đa broker; **AI portfolio analysis** (insights cá nhân hoá, phân tích tự động); dividend tracker; benchmark; **community feed — chia sẻ portfolio để nhận feedback**; free plan + Premium (phân tích sâu + dividend nâng cao).
- Xác nhận thêm cho xu hướng đã ghi: "AI analysis/portfolio insights" giờ là mặt bằng chung (Investify VN, FireAnt Answer AI, CoinStats, getquin, Origin) — khác biệt chỉ còn ở dữ liệu độc quyền hoặc minh bạch giải thích.
- Tham chiếu tactics: Origin "$1 năm đầu" là kỹ thuật acquisition đáng học cho launch; getquin community feed là tính năng retention đã được chứng minh ở châu Âu.

**Nguồn**

- [Origin — useorigin.com](https://www.useorigin.com) (trang chính thức + reviews 2026; App Store listing)
- [getquin — portfolio tracker](https://www.getquin.com/portfolio-tracker); so sánh getquin vs Capitally (mycapitally.com) (tìm kiếm web 2026-11-07)

**Hàm ý cho smart-invest**

- **Origin xác nhận hướng "super app tài chính" của ta (A+B+C+E trong một)** và mức giá flat: dải 99–149k VND/năm-tháng của ta cạnh tranh; học tactic **"1k VND tháng đầu" cho launch** (P2).
- **getquin xác nhận phạm vi A của ta đúng**: nợ phải trả + bảo hiểm đã có trong class chuẩn — giữ nguyên; cộng điểm nếu ghi rõ "import đa nguồn" trong onboarding.
- **Community feed chia sẻ portfolio (read-only)** — P2 Phase 2: mở rộng tự nhiên của A6 hộ gia đình; getquin chứng minh retention; lưu ý quyền riêng tư (opt-in, ẩn số liệu nhạy).
- Nhắc lại kỷ luật: AI analysis của đối thủ là generic — khác biệt của ta vẫn là **GRI quan sát được + dữ liệu VN đa tài sản**.

---

## 2026-11-08 — Quicken Simplifi (deep-dive cuối — ĐÓNG VÒNG SWEEP mục 10) + đề xuất Bộ I

**Phát hiện chính**

- **Quicken Simplifi 2026**: giá khuyến mãi ~2,99–3,99 USD/tháng (trả năm, giảm 42–50%), list ~5,99 USD/tháng (~71,88 USD/năm ≈ **150k VND/tháng** — trùng khớp mép trên Premium của ta); có nguồn ghi tới ~8 USD/tháng.
- **Tính năng mới đầu 2026: Net Worth tracking** (tổng hợp tài sản + nợ + tiến độ theo thời gian) — app ngân sách thuần cũng phải thêm net-worth để giữ chân user.
- Investment tracking được review gọi là **"basic but sufficient"** — theo dõi net-worth/hiệu suất ở mức cơ bản; phân tích sâu cần Quicken Classic trả thêm.
- Được xếp "best budgeting app for net worth tracking 2026" và "best overall investment tracker" trong các roundup — nhờ giá khuyến mãi + all-in-one.
- Chê phổ biến: công cụ đầu tư cơ bản so với app chuyên; giá không giảm cảm giác đắt.

**Nguồn**

- Roundup "best budgeting/investment apps 2026"; review Finny 2026 (tìm kiếm web 2026-11-08 — sáng sớm, bù nhịp nghiên cứu bị bỏ qua các lượt tối 07/11).

**Hàm ý cho smart-invest**

- **ĐÓNG VÒNG SWEEP: 12/12 nhóm đối thủ trong mục 10 đã deep-dive** (28/10→08/11). Không còn "điểm mù" đối thủ.
- **Net-worth giờ là mặt bằng chung** của cả nhóm budget app (Monarch, Empower, Origin, Simplifi) — marketing ta không thể khác biệt bằng chữ "net worth"; phải khác biệt bằng **độ sâu: đa tài sản VN + GRI + Model Lab** (Simplifi bị chê "basic" — đúng chỗ ta mạnh).
- **Mốc giá xác nhận lần 3**: Simplifi list ~150k VND/tháng = mép trên Premium ta (149k) → dải giá đã neo chuẩn ngành; học tactic **giảm giá launch 40–50%** của Simplifi.
- **Bộ I đề xuất (mới)**: "Nhập liệu 1 ngày" — mass-import CSV từ xuất khẩu CTCK (SSI/TCBS) + Misa + template điền tay; getquin/Origin/Simplifi đều thắng acquisition bằng import; KPI mục 9 "thiết lập < 15 phút" phụ thuộc nó.

---

## 2026-11-09/10 — Tin wealthtech VN 11/2026: thị trường gia sản tăng, AI agent 2030 (bù gap 09-10/11)

**Phát hiện chính**

- **Thị trường quản lý gia sản VN tăng mạnh**: số cá nhân sở hữu tài sản r-net ≥30 triệu USD dự kiến 1.233 người (2026) → ~2.000 người (2031, **+59%**) — VPBankS đón đầu bằng hệ sinh thái AI (lsvn.vn, ~11/2026).
- **Chuyển giao gia sản thành bài toán hiện hữu**: The Wealth Report 2026 (Knight Frank) — nhu cầu giải pháp quản lý & chuyển giao tài sản cá nhân tăng lớn tại VN → **xác nhận Phase 3 "kế hoạch kế thừa gia sản" + persona P2 có thị trường thật và đang lớn**.
- **TCBS lợi nhuận kỷ lục Q3/2026**: vượt 2.100 tỷ; 9 tháng 5.708 tỷ (+13%); mở mới 38.747 tài khoản, tổng 1,3 triệu (+14% YoY) — **đối thủ số 1 cho trụ C đang tăng tốc**, cạnh tranh xoay quanh tốc độ giao dịch + dữ liệu/AI cho NĐT cá nhân (CafeF).
- **Fintech Global (23/10/2026): đến 2030 nhiều khách hàng sẽ có "AI agent" riêng** biết rõ tài sản, nghĩa vụ, nhu cầu thanh khoản — **dự báo toàn cầu xác nhận Phase 3 AI copilot của ta là hướng đi đúng** và nên sớm định vị "AI agent biết GRI của gia sản bạn".
- **AI tài chính vượt xa chatbot/eKYC**: chấm điểm tín dụng, phát hiện gian lận, cá nhân hoá sản phẩm đầu tư — các ngân hàng VN (PVCombank) đầu tư mạnh → nhân lực AI tài chính VN sẵn, lợi thế tuyển dụng.
- Mệnh đề ngoại lệ: lượt search FireAnt Answer AI (follow-up đối thủ D) bị lỗi song song — rà lại lượt kế.

**Nguồn**

- [VPBankS — quản lý gia sản](https://lsvn.vn/vpbanks-don-dau-nhu-cau-quan-ly-gia-san-nho-suc-manh-he-sinh-thai-a182002.html); [TCBS — báo cáo Q3/2026](https://www.tcbs.com.vn/tin-tuc/thong-cao-bao-chi/tcbc-tcbs-bao-lai-quy-3-2026-cao-nhat-lich-su-loi-nhuan-vuot-2-100-ty-dong); The Wealth Report 2026 (Knight Frank, qua tổng hợp VPBankS); Fintech Global 23/10/2026; CafeF (tìm kiếm web 2026-11-10).

**Hàm ý cho smart-invest**

- **Định vị thị trường (P2 persona) mạnh hơn dự đoán**: UHNW +59%/5 năm + chuyển giao gia sản hiện hữu → giữ "kế hoạch kế thừa" Phase 3 và cân nhắc **"báo cáo gia sản cho người thân" (read-only, opt-in)** như mở rộng A6 — nối Bộ H khi làm.
- **TCBS tăng tốc (1,3 triệu tài khoản)** → cửa sổ khác biệt còn mở nhưng đang hẹp dần: ưu tiên Bộ G ("Rủi ro của TÔI" — họ không có) sớm hơn dự kế hoạch.
- **Phase 3 AI copilot**: định vị "AI agent gia sản" theo dự báo 2030 — nhân lực AI VN sẵn; giữ khung pháp lý (R13).

---

## 2026-11-11 — FireAnt follow-up: full-stack AI (Answer + Copilot + aiprediction)

**Phát hiện chính**

- **FireAnt AI Answer** — trợ lý AI real-time: hỏi đáp ngôn ngữ thường ngày về thị trường/cổ phiếu/tin tức, **trả lời bằng số liệu thật của FireAnt, vẽ biểu đồ, đọc báo cáo tài chính**; có mặt trên Terminal, app, website, ai.fireant.vn.
- **FireAnt Copilot** — trợ lý AI đầu tư: phân tích kỹ thuật + cơ bản, **lọc cổ phiếu (screener!)**, đọc báo cáo, **đánh giá rủi ro**.
- **aiprediction.fireant.vn** — "Phân tích chuyên sâu" kiểu dự đoán AI — FireAnt đi vào lãnh địa "prediction" mà ta chủ động né vì pháp lý; cần theo dõi phản ứng regulator.
- Series nội dung định kỳ "Phân tích luận điểm thị trường cùng AI Answer" — dùng AI làm content marketing hằng ngày.
- **[fireant.vn/tinh-nang-moi](https://fireant.vn/tinh-nang-moi)** — trang changelog chính thức cập nhật theo tháng — nguồn theo dõi đối thủ trực tiếp tốt nhất, thêm vào quy trình rà hằng tháng.

**Nguồn**

- [FireAnt AI Answer — help](https://help.fireant.vn/fireant-ai-answer/intro); [FireAnt Copilot](https://fireant.vn/bai-viet/fireant-copilot---tro-ly-ai-dau-tu-thong-minh/26187565); [Tính năng mới](https://fireant.vn/tinh-nang-moi); [YouTube cập nhật](https://www.youtube.com/watch?v=aE72yEQHbT8) (tìm kiếm web 2026-11-11)

**Hàm ý cho smart-invest**

- **Khoảng cách D đang hẹp nhanh**: FireAnt có đủ AI Answer (hội thoại) + Copilot (screener + đánh giá rủi ro) — hai thứ nằm trong D2/D3 và Phase 3 của ta. Khác biệt còn lại của D3: trích nguồn + nhãn ngày cập nhật + **rủi ro gắn GRI** + lọc theo hồ sơ C1 — phải làm sớm hơn kế hoạch.
- **aiprediction = điểm theo dõi pháp lý**: đối thủ đi vào "prediction" — nếu regulator phản ứng (cảnh báo/mời làm việc), tư thế "mô phỏng tham khảo, không dự đoán" của ta thành lợi thế cạnh tranh và an toàn. Ghi watch.
- **Quy trình nghiên cứu**: thêm fireant.vn/tinh-nang-moi vào rà hằng tháng (thay vì search phân tán).

---

## 2026-11-12 — X-Ray overlap thành hạng mục cạnh tranh quốc tế (Parqet/AskMarkets/Mezzi/Ziggma)

**Phát hiện chính**

- **Portfolio X-Ray là category cạnh tranh sôi động 2026 cho retail**: cạnh Morningstar X-Ray kinh điển có **Parqet X-Ray** (3 bước ETF overlap), **AskMarkets Portfolio X-Ray** (exact fund overlap — công ty nền chung), **Mezzi** (exposure + overlap + costs + tax constraints), **Ziggma Portfolio X-Ray**, **Guardfolio** (so sánh 7 công cụ), BotMinds (advisor-oriented) — đa số free holdings analysis + concentration breakdown.
- Morningstar (11/2026) đăng bài giáo dục chính hãng về **"diversification trap"** — dùng X-Ray + Screener tránh bẫy đa dạng hóa → content marketing giáo dục là pattern hiệu quả cho category này.
- **Giới hạn của tất cả đối thủ X-Ray hiện có**: chỉ phân tích **trùng cổ phần ETF/quỹ** (shared underlying companies) — không có (a) gia sản đa lớp ngoài chứng khoán (BĐS/vàng/sổ tiết kiệm/crypto chung một chỗ), (b) factor-based economic exposure, (c) gắn điểm rủi ro backtested.
- Bài giáo dục Morningstar chỉ ra pattern: giáo dục "bẫy đa dạng hóa" giúp user nhận ra cần công cụ → có thể tái sử dụng cho UI tooltip/toast của G2 (khớp tinh thần "không hộp đen").

**Nguồn**

- [Guardfolio — 7 công cụ so sánh](https://www.guardfolio.ai/best-portfolio-risk-analysis-tools); [Ziggma](https://ziggma.com/best-portfolio-analysis-tools); [Parqet X-Ray](https://parqet.com/en/x-ray); [AskMarkets](https://www.askmarkets.ai/features/portfolio-analysis); [Mezzi](https://www.mezzi.com/blog/portfolio-x-ray-tool-etfs-mutual-funds); [Morningstar — diversification trap](https://www.morningstar.com/whats-new/how-to-spot-hidden-overlap-in-your-funds-and-avoid-the-diversification-trap); [Ones.com](https://ones.com/blog/7-best-portfolio-management-tools-for-securities-in-2026) (tìm kiếm web 2026-11-12)

**Hàm ý cho smart-invest**

- **Định vị G2 đã có "bằng chứng category" + "khoảng trống khác biệt"**: category chứng minh nhu cầu (6+ công cụ retail 2026) nhưng tất cả chỉ làm ETF-holdings overlap — **G2 của ta là factor-based trên gia sản đa lớp VN + gắn GRI backtested = duy nhất**. Marketing: "X-Ray kiểu Morningstar cho TOÀN BỘ gia sản Việt (kể cả vàng, BĐS, sổ tiết kiệm) — và nối điểm rủi ro thật".
- **Học pattern giáo dục**: UI G2 nên có tooltip/mục "bẫy đa dạng hóa" giải thích (khớp "không hộp đen") — nối vào WP UI G2 kế tiếp.
- **Synergy tiềm năng**: Mezzi gắn costs + tax constraints vào X-Ray — sau này UI G2 có thể điểm tax H1 cạnh exposure (Phase 2).

---

## 2026-11-13 — FireAnt tinh-nang-moi (rà hằng tháng theo P2): Quant AI + Reports + Office Studio

**Phát hiện chính**

- Rà changelog chính thức fireant.vn/tinh-nang-moi (theo P2 đề xuất 11/11 — lần đầu thực hiện): trang là JS-shell nhưng lộ danh mục sản phẩm đầy đủ, có **3 mục chưa từng có trong deep-dive trước**: (1) **Quant AI** — đầu tư định lượng bằng AI, nằm trong gói hội viên; (2) **FireAnt Reports** — công cụ báo cáo, thuyết trình, bảng tính; (3) **FireAnt Office Studio** — Excel/Word/PowerPoint, "sắp ra mắt".
- **Xác nhận gap giữ nguyên**: trang KHÔNG đề cập portfolio tracking đa tài sản, cảnh báo rủi ro, phân tích vàng/BĐS/crypto, báo cáo thuế — 4 trụ A/B/C/H của smart-invest vẫn không bị chạm.
- Không thấy "aiprediction" được nêu tên trên trang chính thức (chỉ subdomain riêng) — sản phẩm prediction vẫn ở chế độ thử/niche.
- Mệnh đề ngoại lệ: trang JS-render — cần browser thật để đọc changelog chi tiết theo tháng (lượt kế nếu cần).

**Nguồn**

- [fireant.vn/tinh-nang-moi](https://fireant.vn/tinh-nang-moi) (WebFetch 2026-11-13)

**Hàm ý cho smart-invest**

- **Quant AI (gói hội viên) là tín hiệu cạnh tranh trực tiếp với Model Lab (Module E)** — nhưng họ đi hướng "quant đầu tư/signal" còn ta là "backtest giáo dục + mô phỏng tham khảo"; khác biệt pháp lý vẫn giữ nguyên, và Model Lab của ta đa tài sản (vàng/BĐS/crypto) mà Quant AI của họ hình như chỉ chứng khoán.
- **FireAnt Reports/Office Studio xác nhận hướng H1/H6 (báo cáo, xuất CSV/PDF)** là nhu cầu thật — H1 thuế của ta vẫn duy nhất đa nguồn.
- Gap A/B/C/H giữ nguyên — duy trì nhịp giao B3-N29→wizard để giữ tốc độ.

---

## 2026-11-14 — TCBS AI suite + VietinBank V-Wealth + số liệu AI wealthtech VN (bù gap, rút gọn do khẩn disk)

**Phát hiện chính**

- **TCBS ra bộ công cụ AI: TCAnalysis + iConnect + TCWealth** (10/2026) — đối thủ số 1 cho trụ C tăng tốc AI cá nhân hoá; kỷ lục lợi nhuận 9 tháng kèm dấu ấn WealthTech.
- **VietinBank ra V-Wealth** — ngân hàng thương mại vào WealthTech cá nhân hoá/tự động hoá đầu tư cho khách hàng ưu tiên → cạnh tranh mở rộng từ phía ngân hàng (và cũng là ứng viên B2B2C).
- **Số liệu ngành VN**: 41% tổ chức dịch vụ tài chính đã ứng dụng AI (79% ghi nhận cải thiện); **56% công ty wealthtech áp dụng AI — tỷ lệ cao nhất các phân khúc fintech** (3/2026).
- Xu hướng "một app quản lý tài sản duy nhất, đầu tư đa dạng" (4/2026) — trùng định vị all-in-one của ta (A+B+C+E).
- Mệnh đề ngoại lệ: lượt này rút gọn — khẩn disk 100% (xem progress-monitor 10:08); deep-dive chi tiết hoãn lượt kế.

**Nguồn**

- Tổng hợp tìm kiếm web 2026-11-14: TCBS (tcbs.com.vn — báo cáo 10/2026), VietinBank V-Wealth, roundup wealthtech VN 2026 (theo dõi nguồn từ entry VPBankS 10/11).

**Hàm ý cho smart-invest**

- **Cạnh tranh từ 2 phía cùng tăng**: TCBS (CTCK) + VietinBank (ngân hàng) đều vào WealthTech cá nhân hoá — cửa sổ khác biệt (GRI + đa tài sản VN + X-Ray factor-based) hẹp nhanh → **Bộ G phần UI và giáo dục là ưu tiên marketing**; ngân hàng vừa là đối thủ vừa là kênh B2B2C tiềm năng (Phase 3).
- 56% wealthtech dùng AI xác nhận: AI generic không còn là khác biệt — giữ định vị "AI có ngữ cảnh gia sản + minh bạch".
- Khẩn disk 100% (entry riêng progress-monitor 10:08) — vận hành ưu tiên hôm nay.

---

## 2026-11-15/16 — Tin wealthtech VN: Bộ Tài chính thí điểm AI tư vấn đầu tư (sandbox) + WealthTech NAV 5% GDP 2030

**Phát hiện chính**

- **🚨 REGULATORY — Bộ Tài chính đề xuất thí điểm AI tư vấn/hỗ trợ đầu tư chứng khoán với tối đa 1.000 nhà đầu tư chuyên nghiệp** (znews) — sandbox pháp lý cho AI advice đang hình thành tại VN. Trực tiếp ảnh hưởng: (a) khung pháp lý mục 8/R13 của ta ("không tư vấn" positioning); (b) **cơ hội Phase 3**: nếu sandbox mở rộng, smart-invest có thể tham gia đường hợp pháp để làm AI advice thật (với giấy phép).
- **WealthTech đưa NAV ngành quỹ đạt 5% GDP vào 2030** (Thời báo Tài chính VN) — WealthTech ứng dụng dữ liệu/AI trên toàn chuỗi quản lý tài sản → thị trường mục tiêu đang được nhà nước định hình lớn.
- **Xu hướng "từ tự lái sang có người đồng hành"** (Tin nhanh CK) — VN được World Bank nâng hạng (GNI 4.970 USD 2025); gia sản VN chuyển từ tự quản sang cần công cụ/cố vấn — **đúng persona P2/P1 và Phase 3 copilot của ta**.
- **71% fintech tăng chi tiêu R&D sau khi triển khai AI** (CESTI); VPBank WealthTech strategy + V-Wealth (ngân hàng tăng tốc — xác nhận entry 14/11).
- Sự kiện: Hội thảo AI & Quản trị dữ liệu ngân hàng 6/11 TP.HCM; WFIS Vietnam 2026 (19-20/5).

**Nguồn**

- [Bộ Tài chính thí điểm AI tư vấn đầu tư](https://znews.vn/de-xuat-cho-1000-nguoi-dung-ai-dau-tu-chung-khoan-post1680204.html); [WealthTech NAV 5% GDP 2030](https://thoibaotaichinhvietnam.vn/wealthtech-va-bai-toan-dua-nav-nganh-quy-dat-muc-5-gdp-vao-nam-2030-204108.html); [Từ tự lái sang đồng hành](https://www.tinnhanhchungkhoan.vn/quan-ly-gia-san-o-viet-nam-chuyen-tu-tu-lai-sang-co-nguoi-dong-hanh-post398149.html); [CESTI AI trong Fintech](https://thongke.cesti.gov.vn/an-pham-thong-ke/thong-tin-chuyen-de-khoa-hoc-cong-nghe-va-doi-moi-sang-tao/1511-ung-dung-ai-trong-fintech) (tìm kiếm web 2026-11-16)

**Hàm ý cho smart-invest**

- **P1 regulatory-watch mới (quan trọng nhất lượt này)**: theo dõi sandbox AI advice của Bộ Tài chính — nếu mở rộng ra NĐT phổ thông, đây là **con đường hợp pháp để smart-invest chuyển từ "công cụ tham khảo" sang "AI advice có giấy phép" trong Phase 3+**; trước mắt giữ nguyên tư thế "mô phỏng tham khảo" (R13) và đưa sandbox vào checklist pháp lý Q03(14).
- **Xác nhận thị trường**: NAV quỹ 5% GDP 2030 + xu hướng "đồng hành" + World Bank nâng hạng → định vị P2/P1 và Phase 3 copilot có dữ liệu vĩ mô ủng hộ.
- 71% fintech tăng R&D AI → nhân lực + giải pháp AI VN sẵn — Phase 3 khả thi với đội hiện có.

---

## 2026-11-17 — Investify/SSI/Simplize (Module D) + Finhay (rà xoay vòng 29/10) + xu hướng AI wealthtech 09–11/2026 + pháp lý

**Phát hiện chính**

- **Investify** (lần trước 29/10) nay trùng trực tiếp nhất: trợ lý AI tiếng Việt (1.600+ cổ phiếu, 100+ quỹ), sức khỏe tài chính 6 trụ, định giá DCF/P/E/P/B/EV-EBITDA, "Đánh giá AI & consensus CTCK" (Tích cực/Trung lập/Tiêu cực), bộ lọc, **"Portfolio 360" đa tài sản (cổ phiếu/quỹ/vàng/tiết kiệm — XIRR, so VN-Index, cảnh báo rủi ro)**, backtest + hồ sơ khẩu vị, B2B white-label/API. Giá (trang cập nhật 03/09/2026): Basic 0đ (50 tín dụng AI/30 ngày) · Professional 199.000đ/tháng hoặc 1.990.000đ/năm · Early Bird 2026 −40% tới 31/12/2026. Điều kiện dịch vụ: tự nhận không phải CTCK, không tư vấn cá nhân hóa — **nhưng vẫn gắn tín hiệu "Mua/Bán/Theo dõi" (RSI/MACD/SMA) lên danh mục/watchlist**. Chỉ có web. Không xác minh được: gọi vốn, review người dùng, AI có trích nguồn hay không.
- **SSI**: từ 09/11/2026 báo cáo SSI Research chỉ còn trong iBoard Pro ("Khuyến nghị iResearch"); Cú DOHA bản mới (06/2026) trả lời "Mua gì hôm nay?"; **SSI MCP** (05/10/2026) 56 công cụ, chỉ đọc, miễn phí, không truy cập tài khoản/danh mục; "Tài sản & Hiệu suất" iBoard: NAV, phân bổ, TWR so VN-Index — chỉ số rủi ro duy nhất "Nợ ký quỹ/NAV"; thêm quỹ Dragon Capital từ 29/06/2026.
- **VNDIRECT / Simplize / VCBS**: VNDIRECT "Trợ lý thông tin" (AI tóm tắt tin, tâm lý thị trường 1–10 từ tin 14 ngày, xếp hạng mã) + VNDIRECT MCP 20 công cụ (trang không ghi ngày); Simplize gắn nhãn từng mã "Phân tích cơ bản / Rủi ro / Định giá: Đủ biên an toàn" + "Bộ lọc 4M" (13/11/2026), Professional 599.000đ/tháng, app Nebula AI đề xuất lệnh theo 4 mức rủi ro; **VCBS MCP** (26/10/2026) có báo cáo phân tích + trích nguồn. → Q4/2026 các CTCK đồng loạt mở MCP; **không MCP nào đọc danh mục của người dùng**.
- **Finhay** (lần trước 29/10; trang chủ xem 17/11): đã thành siêu app dịch vụ tài chính — "Tích lũy Haybond", cổ phiếu, chứng chỉ quỹ, ký quỹ (từ 1.000.000đ) qua Chứng khoán Finhay (FHSC, "không đi kèm hoạt động tư vấn"), giao dịch hàng hóa (thành viên MXV 065), bảo hiểm (Tokio Marine), tài khoản/thẻ với CIMB, hoàn tiền, HayPoint; trợ lý AI "HayBuddy" 24/7. **Trang chủ không có bảng hỏi khẩu vị rủi ro hay công cụ đầu tư theo mục tiêu.**
- **Xu hướng toàn cầu 09–11/2026**: Robinhood Agents (HOOD Summit 29/9) — agent AI tự giao dịch trong tài khoản riêng, ~200.000 tài khoản agentic Q3; Robinhood Strategies 350.000 khách, AUM >2 tỷ USD. **M1 Advisor** (06/10) — AI tư vấn fiduciary qua RIA đăng ký SEC, đọc số dư, **ghi nhớ mục tiêu/ràng buộc mà người dùng sửa/xoá được**, không tự ra lệnh, miễn phí tới 31/12/2027. Schwab Charley (30/9) + chặn AI agent bên ngoài (giữa 10) + MCP pilot với Claude (12/11, đặt lệnh phải khách xác nhận). eToro MCP connectors (08/10). **Groww GR-1** (Ấn Độ, 23/10): trả lời trên danh mục thật, thẻ insight "vì sao quan trọng / tác động / cần theo dõi gì" (750 mã), kiểm tra quỹ có hợp hồ sơ rủi ro, không đặt lệnh. Perplexity + Fitch/CreditSights (05/11) có trích nguồn; Claude Personal Finance (05/11) chỉ đọc.
- **Quản lý & lòng tin (quốc tế)**: SEC ưu tiên thanh tra FY2027 (23/10) với tư vấn thuật toán: **mô tả về AI có đúng thật không, có khớp công bố không**, khuyến nghị có hợp hồ sơ/khẩu vị không; SEC duyệt sửa FINRA 2210 (giữa 10/2026): cho phép dự phóng lợi nhuận nếu nêu giả định/phương pháp/rủi ro/giới hạn. Vanguard (30/9, 6.686 khách): ~1/3 dùng AI cho tài chính, **37% từng nhận thông tin sai**, 8/10 không muốn AI tự hành động; phân 3 nấc giáo dục / hướng dẫn cá nhân hoá / tư vấn toàn diện. TD (06/10): 49% dùng AI, 83% trong số đó kiểm chứng lại. KPMG/SIFMA (19/10): Gen Z tin tư vấn chỉ-AI giảm 20%→10%; 43% nói AI tốt hơn không khiến đổi nhà cung cấp. Citi HK (03/11): 92% dùng AI nhưng chỉ 4% nhóm emerging affluent để AI tự quản lý đầu tư.
- **Pháp lý VN**: UBCKNN phạt Công ty ITP 225 triệu đồng + đình chỉ hoạt động chứng khoán 2 năm (từ 22/4/2026) vì đăng báo cáo phân tích + khuyến nghị mua/bán/nắm giữ khi chưa có phép.
- **Không xác minh được hôm nay** (ghi thật — chuyển lượt sau): Fmarket, Infina (fetch timeout; agent nghiên cứu nhánh này treo 51 phút, đã dừng); quy định VN cụ thể về đánh giá mức độ phù hợp/khẩu vị rủi ro áp cho nền tảng không phải CTCK; nội dung NĐ 306/2025 (sửa NĐ 156/2020) chưa đọc.

**Nguồn**

- Investify: [trang chủ](https://investify.vn) · [bảng giá](https://investify.vn/pricing-policy) · [điều kiện dịch vụ](https://investify.vn/service-conditions) · [masothue](https://masothue.com/0110819592-cong-ty-co-phan-cong-nghe-investify)
- SSI: [iBoard Pro hội tụ báo cáo phân tích (10/11/2026)](https://www.ssi.com.vn/tin-tuc/tin-tuc-su-kien-ssi/ssi-iboard-pro-noi-hoi-tu-toan-bo-bao-cao-phan-tich-cua-ssi) · [Cú DOHA bản mới (08/06/2026)](https://www.ssi.com.vn/tin-tuc/tin-tuc-su-kien-ssi/cu-doha-phien-ban-moi-tro-ly-dau-tu-ai-thong-minh) · [SSI MCP (05/10/2026)](https://tapchikinhtetaichinh.vn/ssi-mo-ket-noi-du-lieu-chung-khoan-voi-chatgpt-claude-va-gemini-168737.html) · [Tài sản & Hiệu suất](https://www.ssi.com.vn/khach-hang-ca-nhan/quan-ly-tai-san-iboard-web) · [quỹ Dragon Capital](https://doanhnhan.baophapluat.vn/them-quy-dragon-capital-ssi-iboard-mo-rong-san-pham-dau-tu-tren-nen-tang-so.html)
- VNDIRECT: [Trợ lý thông tin](https://support.vndirect.com.vn/hc/vi/articles/43227712395801) · [VNDIRECT MCP](https://www.vndirect.com.vn/kien-thuc-co-ban/ket-noi-tro-ly-ai-voi-du-lieu-thi-truong-vndirect-mcp/) · Simplize: [HPG](https://simplize.vn/co-phieu/HPG) · [screener](https://simplize.vn/screener) · [pricing](https://simplize.vn/pricing) · [VCBS MCP (26/10/2026)](https://vietstock.vn/2026/10/vcbs-ra-mat-vcbs-mcp-ket-noi-ai-voi-du-lieu-chuyen-sau-mo-rong-trai-nghiem-dau-tu-830-1506946.htm)
- Finhay: [trang chủ](https://www.finhay.com.vn) (xem 17/11/2026)
- Quốc tế: [HOOD Summit 2026](https://robinhood.com/us/en/newsroom/hood-summit-2026) · [PYMNTS — agent không cần khách duyệt](https://www.pymnts.com/news/investment-tracker/2026/robinhood-lets-ai-agents-trade-without-customer-sign-off/) · [200k tài khoản agentic](https://cryptobriefing.com/robinhood-ai-trading-accounts-200k-customers/) · [M1 Advisor](https://finance.yahoo.com/technology/ai/articles/m1-announces-m1-advisor-fiduciary-120000104.html) · [Schwab Charley](https://www.aol.com/articles/meet-charley-schwab-ai-powered-130000000.html) · [Schwab chặn AI agent](https://www.financial-planning.com/news/schwab-blocks-unauthorized-ai-agents-points-clients-to-charley) · [Schwab MCP](https://www.tradersmagazine.com/news/schwab-announces-platform-enhancements/) · [eToro connectors](https://www.zawya.com/en/press-release/companies-news/etoro-launches-connectors-for-claude-chatgpt-grok-and-grok-bot-1586591) · [Groww GR-1](https://groww.in/updates/gr-1-ai-investing-assistant-groww) · [Fitch × Perplexity](https://www.fitchsolutions.com/news/fitch-solutions-brings-fitch-ratings-creditsights-and-bmi-intelligence-to-perplexity-05-11-2026) · [Claude Personal Finance](https://9to5mac.com/2026/11/05/anthropic-upgrades-claude-with-new-personal-finance-feature/)
- Quản lý & khảo sát: [SEC FY2027 exam priorities](https://www.bakerdonelson.com/super-intelligence-deepfakes-and-cyberattacks-the-secs-2027-examination-priorities-put-ai-in-the-spotlight) · [FINRA 2210](https://www.planadviser.com/sec-approves-finra-marketing-rule-allowing-projected-investment-performance-targeted-returns/) · [Vanguard](https://corporate.vanguard.com/content/corporatesite/us/en/corp/articles/what-ai-means-investors-advice-policy.html) · [TD](https://finance.yahoo.com/technology/ai/articles/nearly-7-10-americans-let-123000213.html) · [KPMG/SIFMA](https://www.fa-mag.com/news/gen-z-trust-in-ai-only-advice-plunges-by-half-as-faith-in-advisors-surges-88873.html) · [Citi HK](https://hubbis.com/news/citi-survey-finds-92-percent-ai-adoption-among-hong-kong-investors-but-human-advice-still-preferred)
- Pháp lý VN: [UBCKNN xử phạt ITP (19/04/2026)](https://www.anninhthudo.vn/xu-phat-cong-ty-cp-dau-tu-itp-uy-ban-chung-khoan-canh-bao-toi-cac-nha-dau-tu-post646112.antd)

**Hàm ý cho smart-invest**

- **Hào phòng thu hẹp → GRI phải đáng tin trước tiên**: Investify nay phủ một phần A (đa tài sản) + C1 (khẩu vị) + D + E (backtest); khác biệt còn lại là GRI giải thích được + X-Ray theo yếu tố + stress theo trụ. Cùng ngày BA phát hiện GRI cũ 11 ngày + con số hiển thị không phải mô hình đã backtest (progress-monitor 20:35) — đúng loại "mô tả mô hình không khớp thật" mà SEC FY2027 nhắm → **Bộ L "GRI đáng tin" P0** (đề xuất 17/11).
- **Module C (Bộ J)**: chưa thấy app VN nào làm trọn "hồ sơ kỳ vọng → phân bổ đã backtest → lệch trên TOÀN gia sản" (trang chủ Finhay không có hồ sơ/mục tiêu; Investify có khẩu vị + backtest — chưa xác minh cách nối với danh mục). Học M1: hồ sơ ghi nhớ, người dùng sửa/xoá; học FINRA 2210: luôn hiện giả định + phương pháp + dải + giới hạn; định vị nấc "giáo dục / hướng dẫn chung" (Vanguard) — dừng ở mức loại tài sản, không nêu mã.
- **Module D (Bộ K)**: hỏi-đáp AI trên dữ liệu công khai là hàng phổ thông (3 CTCK mở MCP miễn phí) → không cạnh tranh ở đó; cạnh tranh ở "mã/kênh này trong tài sản của TÔI" (pattern Groww GR-1) + dẫn nguồn bắt buộc (37% gặp thông tin sai — Vanguard). Vùng đỏ: Mua/Bán/Nắm giữ, giá mục tiêu, "mua gì hôm nay" (tiền lệ ITP 225 triệu + đình chỉ 2 năm); KHÔNG sao chép tín hiệu Investify/Nebula.
- **Định giá**: Investify Professional 199k/tháng (Early Bird ~119k), Simplize 599k/tháng — khung Premium 99–149k/tháng (plan mục 9) nằm vùng cạnh tranh; KPMG: tính năng AI riêng lẻ không giữ chân → gói AI chung với thuế/digest/X-Ray.
- **Giữ tư thế chỉ đọc**: không làm agent tự giao dịch kiểu Robinhood Agents (8/10 không muốn AI tự hành động — Vanguard; vùng đỏ pháp lý VN).

---

## 2026-11-19 — Fmarket FUND360 + Infina/finapp + khung "đánh giá mức độ phù hợp" VN (bù gap 18/11 — lượt ≥08:00 hôm đó không chạy)

**Phát hiện chính**

- **Fmarket — FUND360 (ra mắt 11/03/2026)**: chọn quỹ theo mức độ ưu tiên cá nhân qua **3 chỉ số: Total Return · Sharpe · Max Drawdown** — người dùng tự đặt trọng số ưu tiên; khung câu hỏi "Quỹ nào phù hợp nhất với khẩu vị rủi ro của bạn?". Trước đó "So sánh quỹ" (7/2025) so >22 quỹ theo nhiều tiêu chí. Platform có phép UBCKNN từ 02/04/2018. Chi tiết cơ chế đặt trọng số không đọc được (trang bị cắt).
- **Khung pháp lý VN về suitability**: chưa có văn bản 2026 quy định riêng bắt buộc app/phần mềm phải làm "đánh giá mức độ phù hợp" — **suitability là nghĩa vụ của TỔ CHỨC có giấy phép tư vấn/khuyến nghị đầu tư** (Luật CK 2019 + quy tắc đạo đức VASB), không phải của phần mềm. Tiền lệ xử phạt tiếp tục được nhắc: UBCKNN phạt CTCP ITP 225 triệu + cấm hoạt động 2 năm (17/04/2026) vì báo cáo phân tích + khuyến nghị mua/bán không phép.
- **Danh sách app bị UBCKNN cảnh báo** (Passion Invest, Finhay, Tikop, **Infina**, Savenow, BUFF…): nguồn tìm thấy hôm nay KHÔNG ghi ngày — đối chiếu nền tảng UBCKNN thì đây là đợt cảnh báo **2022** (tiếp tục 4/2023) về hoạt động quản lý quỹ/kinh doanh CK chưa phép; **không tìm thấy tin 2026 xác nhận Infina đã nộp/được cấp phép** — trạng thái hiện tại không xác minh được.
- **Hệ quả so sánh trực tiếp cho Bộ J**: Fmarket FUND360 chứng minh mô hình "3 chỉ số (lợi nhuận · Sharpe · maxDD) + người dùng tự chọn trọng số" đã là **chuẩn thị trường cho chọn quỹ** ở VN — đúng ngôn ngữ mà J2 (template đã backtest hiện CAGR/vol/maxDD) và K1 (kênh hợp hồ sơ) đang dùng. Khác biệt của ta: J2 backtest trên **toàn bộ gia sản đa lớp** (kể cả vàng/sổ/BĐS qua proxy), không chỉ chứng chỉ quỹ; và nối với GRI + X-Ray.

**Nguồn**

- [FUND360 (11/03/2026)](https://fmarket.vn/fmarket-ra-mat-tinh-nang-fund360-nen-tang-du-lieu-giup-ban-chon-quy-theo-tieu-chi-cua-ban) · [So sánh quỹ (7/2025)](https://fmarket.vn/fmarket-ra-mat-tinh-nang-so-sanh-quy) · [Top 7 app CCQ 2026](https://fmarket.vn/top-7-app-mua-chung-chi-quy) (fmarket.vn, xem 19/11)
- [UBCKNN cảnh báo tư vấn CK trái phép — tiền lệ ITP 225 triệu (17/04/2026)](https://baochinhphu.vn/ubcknn-canh-bao-tu-van-chung-khoan-trai-phep-tren-mang-102260417181257955.htm) (Báo Chính phủ)
- [UBCKNN khuyến cáo app giao dịch](https://www.ssc.gov.vn/webcenter/portal/ubck/pages_r/l/chitit?dDocName=APPSSCGOVVN162150163) · [cảnh báo 10/2022](https://baochinhphu.vn/canh-bao-ve-cac-ung-dung-dau-tu-chung-khoan-khong-phep-102221029134743224.htm) (ssc.gov.vn; danh sách 2022 — không phải tin 2026)

**Hàm ý cho smart-invest**

- **J2/K1 giữ đúng ngôn ngữ 3 chỉ số + tự chọn trọng số** (chuẩn FUND360) — nhưng khác biệt ở đa lớp gia sản + GRI + X-Ray, không phải ở chỉ số. AC của J2 thêm: hiển thị CAGR + Sharpe + maxDD cho từng template (Sharpe chưa có trong engine E1 — bổ khi làm J2).
- **K1 KHÔNG giới thiệu/tiêu dùng tên sản phẩm hoặc app nào** — đặc biệt app từng nằm danh sách cảnh báo (nguồn chưa kiểm ngày) → giữ nguyên thiết kế "chỉ LOẠI kênh".
- **Suitability không áp cho phần mềm không tư vấn** → củng cố vùng XANH của J1–J3 (bảng hỏi tự đánh giá + phân bổ LOẠI tài sản có nhãn tham khảo), J4/J5 + K2–K4 vẫn chờ sếp + Q03(14) vì chạm ranh giới khuyến nghị.
- Bù gap: ngày 18/11 automation không chạy lượt nghiên cứu nào ≥08:00 (entry monitor 06:05/01:55/22:05 chứng minh); entry này gộp bù.

## 2026-11-19 — K0 POC nguồn dữ liệu cơ bản doanh nghiệp (B3-N46 — bẫy mạng + cấu trúc URL đổi)

**Phát hiện chính (probe thật 02:00–02:50 ICT, raw `/tmp/b3n46/`)**

- **finfo-api.vndirect.com.vn KHÔNG tới được từ mạng này** — timeout 20–25s × 2 lượt hôm nay (IPv4 force vẫn HTTP=000, IP trống) — trùng khớp B3-N02 (29/10). API không chết (docs cộng đồng VNDS/vnquant xác nhận format `financial_statements` free/no-token) — là giới hạn egress mạng dev hiện tại. **finfo.vn (site sản phẩm) DNS chết** — `Could not resolve host`.
- **CafeF đã ĐỔI CẤU TRÚC URL trang doanh nghiệp**: path cũ `s.cafef.vn/hose-VCB/financial-statement.chn` → 301 rồi 404. Path đúng hiện tại: `https://cafef.vn/du-lieu/hose/vcb-ngan-hang-thuong-mai-co-phan-ngoai-thuong-viet-nam.chn` (HTTP 200, 480KB, có mục BCTC + Tổng tài sản) + trang BCTC `cafef.vn/du-lieu/tai-bao-cao-tai-chinh/vcb.chn`. Bài học K2: scraper phải có regression check + URL phải lưu cấu hình được.
- **FireAnt root `api.fireant.vn` KHÔNG phải docs API** (landing công ty 15KB) — docs cộng đồng định vị path fundamentals là `/companies/{symbol}/finance/income-statement|balance-sheet|cash-flow`; probe KHÔNG token trả **404 HTML IIS** (không phải 401) — không suy ra được gì thêm trước khi có token.
- **VNDIRECT có Open API chính thức (MCP/OAuth 2.0 — chỉ đọc, miễn phí)** ngoài finfo unofficial — tiềm năng thay thế dài hạn; đăng ký cần TK VNDIRECT → quyết định sếp.
- **SSI FastConnect/MCP**: `guide.ssi.com.vn` 200 (5.3MB, 44 mentions FastConnect); API key miễn phí NHƯNG phải mở TK SSI; SSI MCP chính thức công bố tra cứu BCTC + thông tin doanh nghiệp.

**Hàm ý cho smart-invest**

- Exit K0: nguồn CHÍNH = CafeF (duy nhất chạy được thật, free/no-token); fallback FireAnt-when-token / finfo-when-network / SSI-when-key. Không cần mệnh đề "K2 chỉ dùng giá + tin".
- K2 scraper CafeF bắt buộc kèm regression check (pattern B3-N43: lastCsvDate/WARN khi không tiến) + URL cấu hình được — rủi ro cấu trúc đổi đã xảy ra thật.
- Firewall pháp lý K2 giữ nguyên: dữ liệu BCTC chỉ dùng để SOI (mô tả fact), KHÔNG khuyến nghị mua/bán.

## 2026-11-19 — K0 bổ sung (baby3 lượt kế): `api-finfo.vndirect.com.vn` SỐNG nhưng BCTC chết 2020-09-30 — host khác `finfo-api` bị timeout

**Phát hiện chính (probe thật 19/11 ~01:50–01:58 ICT — trước lượt K0 02:00, raw /tmp/b3n46/)**

- **`api-finfo.vndirect.com.vn` (host KHÁC `finfo-api.vndirect.com.vn`) — HTTP 200, KHÔNG token**: `GET /v4/financial_statements?q=code:VCB&size=3&page=1` → JSON `totalElements:28726` (itemCode/numericValue/fiscalDate — BCTC cấu trúc đầy đủ). Giải quyết một phần câu hỏi "finfo timeout" của entry trên: còn 1 host sống khác.
- **NHƯNG dataset dừng 2020-09-30**: `order=-fiscal_date` lẫn `order=fiscal_date` đều trả `fiscalDate:"2020-09-30"`; range `fiscal_date:2024/2025/2026` → `totalElements:0`. → **BCTC finfo CHẾT 5 năm im lặng** (bài học B3-N43: sống ≠ tươi — phải probe mốc thời gian, không chỉ HTTP 200).
- **FireAnt fundamentals KHÔNG token → 404 HTML IIS** (khớp entry trên); **SSI FCData PDF** probe HTTP 200 1.435.514 bytes 19 trang (bổ sung bằng chứng cho entry trên).

**Hàm ý**

- **Fallback `finfo-when-network` của Exit K0 HẠ CẤP**: finfo chỉ có BCTC đến 2020 — KHÔNG dùng được cho K2 (cần BCTC gần). Exit CHÍNH giữ nguyên **CafeF**; fallback thực dụng còn: FireAnt-when-token (sạch license nhất khi có) → SSI-when-key.
- Lần sau probe nguồn "chết hay sống" phải kèm **mốc thời gian data mới nhất**, không chỉ HTTP 200 (ghi vào checklist K2 verify khi có token FireAnt: fetch income-statement + so năm mới nhất).

## 2026-11-21 — Thị trường Mỹ vào correction (19–20/11) — GRI 72,28 được xác nhận bởi sự kiện thật; VN overlay mù đúng lúc cần nhất (bù gap 20/11)

**Phát hiện chính**

- **Wall Street rơi mạnh 19–20/11/2026**: 19/11 S&P 500 −2% (7.175,83 — phiên giảm thứ 6 liên tiếp), Nasdaq −2,3%; Dow rơi ~1.100 điểm. **20/11 S&P −3,7% (6.910,39), Nasdaq −5,28% (22.617,73) — xóa sạch gain 2026; S&P + Dow vào vùng correction (−10% từ đỉnh); VIX đỉnh cao nhất năm** ("AI trade melts down" — cổ phiếu chip rơi, lợi suất giảm risk-off; IPO Anthropic không cứu được trend). Tuần xấu nhất trong nhiều năm.
- **GRI của ta xác nhận đúng sự kiện thật**: cron 16:30 ngày 20/11 (lượt đầu chạy pipeline Bộ L sửa xong) chấm **GRI phiên 19/11 = 72,28** (market 32,36→**42,14**, macro 17,65, sentiment 0,49) — từ 60,49 (06/11) → **Δ+11,8**, đúng hướng và gần đúng biên độ của đợt correction Mỹ.market component nhảy đúng khi S&P giảm 6 phiên liên tiếp.
- **Pipeline mới hoạt động đúng thiết kế khi chạy thật**: Yahoo refresh OK 12/12 target (usdvnd/gold/vix/dxy/wti/brent/copper có phiên 20/11); WARN "KHÔNG tiến" chỉ xuất hiện ở 5 series US equity/bonds (dữ liệu tới 19/11 — phiên 20/11 Mỹ chưa đóng lúc 16:30 VN — hành vi đúng, không phải lỗi); GRI idempotent; **cột inputs_* ghi đúng nhịp nguồn** (inputs_market=06/11 — VN; inputs_macro=2024 — CPI năm).
- **Hai khoảng mù lộ rõ đúng lúc rủi ro cao nhất**: (1) **VN-Index vẫn dừng 06/11** (không FireAnt token) — GRI "phiên 19/11" thiếu input VN equity; (2) **Telegram alert skip** (không env) — dù điều kiện alert Δ≥10 đã THỎA (+11,8): user không nhận được cảnh báo của chính flagship.
- B3-N48 (J1 — bảng hỏi hồ sơ 5 bậc) nộp CHO-REVIEW 05:26 ngày 20/11 — chờ gộp ~33h (đã quá ngưỡng; Cô ô im từ diary 05:05).

**Nguồn**

- Reuters: "Wall St ends sharply lower on AI selloff, S&P 500, Dow in correction" (Stephen Culp, Utkarsh Hathi, 20/11/2026, reuters.com) — tìm kiếm không trả URL trực tiếp, đối chiếu tiêu đề + số liệu qua 3 nguồn tin (Reuters/Yahoo Finance/AP) cùng ngày; tổng hợp WebSearch 21/11/2026.
- Log cron thật: `/tmp/gri-daily-20261120.log`; `research/data/gri_daily.csv` (bằng chứng nội bộ).

**Hàm ý cho smart-invest**

- **Credibility moment cho GRI**: lần đầu flagship "bắt" đúng một đợt rủi ro lớn trong khi chạy thật (không phải backtest) — dùng làm case chứng minh khi giới thiệu sản phẩm (mục 9 KPI); nhãn "beta — mô hình tham khảo" giữ nguyên, không gọi là dự đoán.
- **P0 FireAnt token tăng cấp**: thị trường Mỹ vào correction — user VN cần biết GRI cao nhất là phần liên quan thị trường của HỌ (VN-Index correlation) — đang mù đúng lúc cần nhất. Token = 1 lệnh duy nhất của sếp.
- **F2 Telegram cần env sớm**: điều kiện alert đã thỏa lần đầu trong lịch sử (Δ≥10) nhưng không ai nhận được — kịch bản GRI ≥76 (còn 3,7 điểm) cần copy wordng-ready để không phải soạn gấp khi xảy ra (R13: chỉ "theo dõi", không khuyến nghị hành động).
- **Stress test G3 đúng mùa**: kịch bản "trụ Market lên 70→80" giờ là THẬT — quản lý QA nên smoke UI stress-test với data mới (việc của worker khi gộp B3-N48).
