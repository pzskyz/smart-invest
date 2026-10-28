# B3-N01 — Báo cáo soát `docs/product-plan.md` v0.1 (QA nghiệp vụ)

- **Người soát**: baby3 (độc lập với người soạn plan — BA).
- **Ngày**: 2026-10-29.
- **Nguồn đã đọc**: `docs/product-plan.md` v0.1 (Draft, 2026-10-28, đủ 13 mục); `docs/research-log.md` (entry 2026-10-28 — entry mới nhất và duy nhất); đối chiếu `review/plan/YEU-CAU-NGHIEP-VU.md` (R02), `review/plan/QUYET-DINH.md` (Q01, Q02).
- **Lưu ý quy trình**: đầu bài ghi đọc qua `git show develop:review/plan/baby3-QUY-TRINH.md` nhưng spec + `docs/` **chưa được commit lên develop** (develop chỉ có root `4ac0200`, không chứa `docs/`). Đã đọc từ working tree; đề nghị Cô cô commit các file này để baseline soát có vết trên git.

Ký hiệu: `[AC]` thiếu tiêu chí/kiểm chứng được · `[GD]` giả định rủi ro · `[MT]` mâu thuẫn nội bộ. Số `[Qn]` trỏ tới "CÂU HỎI CẦN BA" cuối file.

## Nhận xét theo mục 1–13

### Mục 1 — Tóm tắt
- `[GD]` "Khảo sát ngày 2026-10-28 xác nhận chưa có sản phẩm nào ở VN kết hợp cả 4 trụ": khảo sát chỉ là 1 ngày qua trang chính thức đối thủ, research-log tự gọi là "khảo sát ban đầu" và còn để ngõ "cần nghiên cứu riêng cho Investify". Nhận định phủ định toàn cục rất khó kiểm chứng mà lại đang là nền của differentiator + backlog P0 → nên hạ wording ("theo khảo sát nội bộ ngày 2026-10-28") và gắn tiêu chí kiểm chứng [Q2].
- `[AC]` "Định giá tự động" là năng lực của trụ cột số 1 nhưng phụ thuộc hoàn toàn nguồn giá có license — chưa một nguồn nào được xác nhận (xem Rủi ro R1).

### Mục 2 — Vấn đề & cơ hội
- Nỗi đau người dùng viết rõ, khớp 4 trụ cột — OK.
- `[GD]` "Wealthtech AI đang lên xu hướng" không có nguồn/số liệu; "hào phòng cạnh tranh… khó copy": GRI chấm từ chỉ báo công khai (VIX, CPI, tin tức) nên về nguyên lý có thể copy — cái khó copy là pipeline + chất lượng dữ liệu, nên phát biểu lại chính xác hơn.
- `[AC]` Chưa định lượng cơ hội (thị trường VN, willingness-to-pay) — v0.1 chấp nhận được nhưng nên ghi "cần bổ sung trước ra mắt thương mại".

### Mục 3 — Personas
- OK về cấu trúc: nỗi đau ↔ tính năng khớp (P2 có "cho vay" khớp class A1 "Khoản cho vay/phải thu").
- `[GD]` Khoảng tuổi/hành vi là giả định chưa có nguồn. `[AC]` Không persona nào neo vào nhóm sẵn sàng trả 99–149k/tháng — phần monetization (mục 9) hiện không có chân trong personas.

### Mục 4.1 — Module A
- OK tổng thể: A1–A7 phủ nhập liệu → định giá → dashboard → hộ gia đình → xuất/audit.
- `[AC]` A3 "định giá tự động hằng ngày" chưa có tiêu chí nghiệm thu đo được (VD: % khoản mục thanh khoản định giá tự động thành công/ngày; khi nguồn lỗi → giữ giá cũ kèm nhãn "cũ ngày N" hay đánh dấu thiếu?). "Mọi snapshot ghi rõ nguồn" cần định nghĩa UI bắt buộc hiển thị nguồn.
- `[GD]` A2 "sau MVP: kết nối bên thứ ba" khớp mục 8 (không lưu credential) nhưng "aggregator được cấp phép" ở VN chưa thấy tồn tại rõ — nên ghi là giả định cần xác minh.

### Mục 4.2 — Module B (GRI) — nhiều điểm cần BA chốt nhất
- Nguyên tắc "không hộp đen" + snapshot `factors[]` + log tự sinh: thiết kế tốt, OK.
- `[MT]` Trọng số 5 trụ (35/25/20/10/10) được chốt ngay trong khi mục 11 thừa nhận phải backtest 2–3 năm để "hiệu chỉnh trọng số trước khi tin dùng" → đây là giả định, không phải kết luận; mà mục 12 cấm sửa mục 1–12 thì khi backtest đổi trọng số sẽ cập nhật vào đâu? [Q5]
- `[AC]` MVP (Phase 0) chỉ chạy 3 trụ nhưng chưa định nghĩa cách chuẩn hoá khi thiếu 2 trụ (còn 80% trọng số) và thang mô tả 0–25/26–50/… áp cho thang nào. [Q1]
- `[AC]` Ngưỡng cảnh báo Δ≥10/24h, Δ≥20/7 ngày là con số chọn tay, chưa có cơ sở → nên gắn nhãn "chờ hiệu chỉnh sau backtest".
- `[AC]` "Độ chính xác GRI" (mục 11) chưa có định nghĩa đo được: ground truth là gì, metric nào (VD precision/recall của cảnh báo so với drawdown thật), ai chạy. [Q4]
- `[GD]` Bảng nguồn (FireAnt/SSI/CafeF, FRED, GDELT/ACLED, …) hiện là danh sách mong muốn: FireAnt API trả phí, CafeF không có API công khai, ACLED/GDELT có điều khoản sử dụng riêng cần xác minh — chưa nguồn nào được xác nhận. [Q3]
- `[AC]` "Rủi ro của TÔI": mapping danh mục → độ nhạy trụ cột là bài toán mô hình hoá nặng, chưa có mô tả phương pháp hay AC; sai số ở đây ảnh hưởng quyết định tiền thật của user. [Q7]

### Mục 4.3 — Module C
- OK: C6 (minh bạch + disclaimer + user tự giao dịch ngoài app) khớp định vị pháp lý mục 8; C3 cho tắt từng quy tắc + hiển thị lý do là đúng tinh thần "không hộp đen".
- `[GD]` C2: "kỳ vọng lợi suất và mức sụt giảm tối đa ước tính của từng template" — con số lấy từ đâu (backtest giai đoạn nào, giả định gì)? Đây là con số user dùng để so sánh và quyết, sai là gây thiệt hại + rủi ro pháp lý. [Q6]
- `[AC]` C3: ví dụ "GRI 51–75 → hạ dải cổ phiếu 5–10 điểm %" cần thêm hành vi khi GRI dao động quanh biên 50/75 (chống rung: chỉ điều chỉnh lại theo tuần? có hysteresis?).
- `[MT]` C1 thu 10+ thuộc tính (độ ổn định thu nhập, số tiền định kỳ, kinh nghiệm, ràng buộc…) nhưng `InvestorProfile` (mục 5) chỉ có horizon/target_return/max_drawdown/liquidity/constraints — thiếu field. [Q11]
- C5 Monte Carlo: ở Phase 1, chấp nhận; khi làm cần công bố giả định phân phối lợi suất.

### Mục 4.4 — Module D
- OK: D1 ưu tiên VN30/LVN30 trước là phạm vi hợp lý cho MVP.
- `[AC]` D3: "báo cáo do pipeline tự động sinh (dữ liệu + LLM tổng hợp có trích nguồn)" — chưa có AC về **tính đúng của số liệu** (P/E, ROE, tài chính 5 năm): nên cứng hoá "số liệu chỉ từ nguồn có cấu trúc đã verify, LLM chỉ tổng hợp chữ; trích nguồn bắt buộc kiểm schema" thành AC thay vì mô tả mục 6.

### Mục 5 — Mô hình dữ liệu
- OK: `Transaction` có type `revaluation` (khớp A3); snapshot partition theo tháng; `Recommendation` có status + rationale (khớp C6/audit).
- `[MT]` `RiskScoreSnapshot.scope` có giá trị `asset_class` nhưng không tính năng nào ở mục 4 mô tả điểm rủi ro theo asset class — bỏ hay có tính năng chưa viết? [Q10]
- `[MT]` `InvestorProfile` thiếu field cho C1 (nêu trên). [Q11]
- `[AC]` `Household(members[])` chưa đủ mô tả A6 "phân quyền xem/sửa **từng nhóm**" — cần entity phân quyền theo nhóm tài sản.

### Mục 6 — Kiến trúc
- OK: worker tách riêng + scheduler + event-driven; Postgres partition; Redis cache giá; LLM output bắt buộc trích nguồn + validate schema — đúng hướng.
- `[MT]` Mục 6 "NestJS hoặc Go" chưa chốt, trong khi Q02 đang thảo luận phương án Fastify/TS monorepo — cần mốc hội tụ trước WP code đầu tiên (tôi không quyết, chỉ đánh dấu phụ thuộc). [Q12]
- `[GD]` "PWA hoặc Flutter/RN" + câu hỏi mở "web-first hay app-native" (mục 11) còn bỏ trống nhưng Phase 0 cần chốt để dựng client. [Q13]

### Mục 7 — Lộ trình
- OK: điều kiện hoàn thành Phase 0 đo được ("thiết lập < 15 phút và thấy tổng tài sản + GRI + gợi ý").
- `[GD]` Phase 0 = 6–8 tuần cho A1–A5 + B (3 trụ + drill-down) + C1–C3 + D3 tối giản là rất dày, chưa nói đội hình bao nhiêu người, chưa có phương án cắt khi trễ. [Q8]
- `[MT]` Phase 2 "Premium ra mắt" nhưng cổng thanh toán/hóa đơn không nằm ở phase nào; "review pháp lý trước public launch" (mục 8) cũng chưa có mốc trong lộ trình. [Q9], [Q14]
- `[AC]` Phase 1 exit "Retention W4 ≥ 30%" chưa nói đo bằng hạ tầng/công cụ nào — analytics chưa thuộc scope phase nào. [Q15]

### Mục 8 — Bảo mật, riêng tư & tuân thủ
- OK: không lưu credential; disclaimer bắt buộc; "dữ liệu giá phải có quyền sử dụng"; quyền xuất/xoá; audit log.
- `[AC]` "Mã hoá at rest (per-user key)": chưa nói quản lý key (KMS, xoay key, recovery; per-user key làm mất khả năng aggregate server-side — trade-off cần ghi rõ).
- `[AC]` Chưa nêu Nghị định 13/2023/NĐ-CP (bảo vệ dữ liệu cá nhân VN) và quy trình phản ứng sự cố — nên đưa vào checklist review pháp lý. [Q14]

### Mục 9 — KPI & kinh doanh
- OK: north star đo được ("số tài sản đang được định giá tự động mỗi user hoạt động").
- `[GD]` Giá Premium 99–149k/tháng chưa có căn cứ (anchor gần nhất trong research-log: Monarch ~99,99 USD/năm — thị trường Mỹ). Cần thử nghiệm giá hoặc ghi rõ là giả định.
- `[AC]` KPI "tỷ lệ mở alert" cần hạ tầng push/email — chưa thuộc phase nào.

### Mục 10 — Đối thủ cần theo dõi
- OK: bảng chọn đối thủ hợp lý, cron xoay vòng thực thi được.
- Lỗi đánh máy: "analytisc" → "analytics" (hàng Portfolio Performance/Sharesight/getquin).
- `[GD]` Định vị "Investify = đối thủ trực tiếp gần nhất cho Module D" được ghi vào plan trước khi R01 (deep-dive Investify) hoàn thành — nên ghi chú "chờ R01 xác nhận".

### Mục 11 — Rủi ro sản phẩm & câu hỏi mở
- OK: 3 rủi ro tự liệt kê trúng điểm (nguồn giá, độ chính xác GRI, pháp lý).
- `[MT]` "POC nguồn dữ liệu sớm nhất có thể" nhưng lộ trình không có mốc POC nào → nên xếp POC vào tuần 1–2 Phase 0 với exit criteria (bảng nguồn: chi phí + license + fallback). [Q3]

### Mục 12 — Quy tắc bảo trì tài liệu
- OK: append-only mục 13 + rà backlog 2–4 tuần là quy tắc rõ, cron làm theo được.
- `[MT]` Hệ quả "không sửa mục 1–12": mọi kết luận sau backtest (trọng số GRI, giá free tier…) chỉ vào được plan bằng bản v0.x mới — cần ghi ai có quyền nâng version, tần suất bao lâu, tránh plan trôi khỏi thực tế.

### Mục 13 — Backlog động
- OK: 3 dòng đúng format (`[ngày] (P) đề xuất — nguồn`), P0 khớp roadmap Phase 0 (GRI), P1 khớp hướng Kubera của Module A, P2 khớp R01.
- `[GD]` Dòng P0 dùng lại nhận định "khảo sát xác nhận không đối thủ nào…" — cùng vấn đề mục 1. [Q2]

## TOP 3 RỦI RO (kèm đề xuất giảm rủi ro)

1. **R1 — Chưa một nguồn dữ liệu giá/tin nào được xác nhận (license/phí/chặn).** Đe doạ cả 3 module: A3 (định giá tự động — trụ cột 1), đầu vào GRI, D3 (số liệu deep-dive). *Đề xuất*: POC nguồn dữ liệu tuần 1–2 Phase 0, exit criteria = bảng nguồn (chi phí + điều khoản + độ ổn định) với ≥2 phương án fallback cho mỗi loại; nếu fail → MVP chạy chế độ nhập tay + định giá thủ công có nhắc lịch (A3 vẫn sống, GRI dùng nguồn công khai đã verify).
2. **R2 — GRI cam kết "không hộp đen" nhưng trọng số/ngưỡng hiện là giả định chưa backtest, độ chính xác chưa có metric.** Rủi ro user quyết tiền thật theo điểm chưa tin cậy + rủi ro pháp lý khi wording giống "tư vấn". *Đề xuất*: (a) định nghĩa ground truth + metric backtest trước khi code; (b) mọi nơi hiển thị điểm GRI ở MVP gắn nhãn "beta — mô hình tham khảo"; (c) chốt trước cách chuẩn hoá điểm khi MVP chỉ chạy 3 trụ.
3. **R3 — Phase 0 quá dày cho 6–8 tuần + mốc pháp lý/thanh toán không có trong lộ trình.** Nguy cơ trễ hoặc cắt ẩu phần an toàn/compliance. *Đề xuất*: (a) chốt đội hình + thứ tự cắt khi trễ (đề xuất: cắt D3 tối giản → C3 trước; giữ A1–A3 + GRI hiển thị + C1–C2); (b) thêm vào lộ trình: review pháp lý + PDPD (NĐ 13/2023) trước Phase 2, hạ tầng thanh toán vào Phase 1, hạ tầng analytics trước khi đo Retention W4.

## CÂU HỎI CẦN BA

1. MVP chạy GRI 3 trụ: trọng số 3 trụ chuẩn hoá thế nào (35/25/20 chia lại lên 100, hay hiển thị "điểm thô" trên 80)? Thang mô tả 0–25/26–50/… áp cho cách nào?
2. Nhận định "chưa có sản phẩm nào ở VN kết hợp cả 4 trụ": tiêu chí nào coi là đã kiểm chứng (sau R01 + khảo sát bổ sung), và có chấp nhận wording "theo khảo sát nội bộ ngày 2026-10-28" cho tới khi đó?
3. Nguồn giá VN: ngân sách/điều kiện cho POC license FireAnt (hoặc thay thế)? POC fail thì fallback chính thức là gì (nhập tay + nhắc định giá)?
4. "Độ chính xác GRI": ground truth + metric cụ thể? (VD: % lần GRI>70 mà trong 30 ngày sau đó VN-Index drawdown ≥10%.) Ai sở hữu backtest, dữ liệu lịch sử lấy nguồn nào?
5. Trọng số 35/25/20/10/10 hiện lấy từ đâu? Khi backtest đổi trọng số thì cập nhật vào đâu (mục 12 cấm sửa mục 1–12)?
6. C2: con số "lợi suất kỳ vọng / sụt giảm tối đa ước tính" của 5 template lấy từ nguồn nào (backtest giai đoạn nào, giả định gì)? Chịu trách nhiệm pháp lý thế nào nếu sai?
7. "Rủi ro của TÔI": phương pháp mapping danh mục → độ nhạy trụ cột (beta ngành? stress test %?) là gì, và AC kiểm chứng được cho tính năng này?
8. Phase 0 6–8 tuần: đội hình bao nhiêu người/ai, và thứ tự cắt scope khi trễ (đề xuất của tôi: cắt D3 tối giản rồi C3)?
9. Premium ở Phase 2: cổng thanh toán VN (MoMo/ZaloPay/QR ngân hàng) + hóa đơn nằm ở phase nào, ai chốt nhà cung cấp?
10. Mục 5 có `RiskScoreSnapshot.scope=asset_class` nhưng không tính năng nào dùng — bỏ khỏi model hay có tính năng chưa mô tả?
11. `InvestorProfile` thiếu field cho C1 (độ ổn định thu nhập, số tiền đầu tư định kỳ, kinh nghiệm) — mở rộng model hay thu hẹp C1?
12. Mục 6 "NestJS hoặc Go" vs Q02 (đang thảo luận Fastify/TS): mốc nào phải chốt để không cản WP code đầu tiên?
13. "Web-first hay app-native" + client (PWA/Flutter/RN): chốt trước tuần mấy của Phase 0?
14. Review pháp lý + NĐ 13/2023: phải xong trước mốc nào (trước user thật đầu tiên hay trước Premium Phase 2), ai chịu trách nhiệm kết quả?
15. Retention W4 ≥ 30% (exit Phase 1): đo bằng công cụ nào, hạ tầng analytics thuộc phase nào?

---
*Hết báo cáo — baby3, B3-N01, loại A (không cần slot). File này là kênh dự phòng `.team/out/` — Cô cô chép vào `review/plan/evidence/`.*
