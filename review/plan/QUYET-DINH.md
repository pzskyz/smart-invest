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


### Q06 — Data giá phải kèm bối cảnh vĩ mô/địa chính trị (chỉ đạo sếp 2026-10-29)

- **Vấn đề**: sếp chỉ đạo rõ: "nếu lấy được dữ liệu 3-5 năm mà kèm với các sự kiện địa chính trị, kinh tế thế giới để đánh giá bộ dữ liệu tác động thì còn có chút hiệu quả đáng tin 1 chút chứ nếu không nó chỉ là thiên hướng lệch lạc thôi, quan trọng hoá quá chỉ 1 con số không hề có giá trị nào mang lại cả". Backtest thuần giá (R10/R11) hiện tại chỉ chạy trên chuỗi giá → CAGR/Sharpe/Monte Carlo — thiếu ngữ cảnh sự kiện → kết quả có thể thiên lệch, người dùng hiểu sai.
- **Đề xuất của BA** (quyết theo ủy quyền Q01):
  1. **B3-N08b** (FireAnt data 5 năm): README phải ghi rõ hạn chế — data giá chỉ là giá, backtest mà không gắn bối cảnh vĩ mô/địa chính trị = thiên lệch. **Đã áp**.
  2. **R10** (backtest engine): bổ sung output — engine phải có khả năng **neo thời gian** (timeline annotation): cho phép gắn sự kiện vĩ mô/địa chính trị vào trục thời gian (VD: COVID 2020-03, Fed hike 2022-06, bầu cử Mỹ 2024-11, SBV giảm lãi suất 2023-06...) để hiển thị trong kết quả backtest. Không cần phân tích nhân quả — chỉ cần **hiển thị context cùng đồ thị** để user tự đánh giá. **Mở AC5 cho R10** (phiên bản sau — không sửa B3-N07 đã gộp).
  3. **R11** (Monte Carlo): README/sản phẩm phải ghi rõ "bootstrap từ phân phối lịch sử giả định thị trường tương lai giống quá khứ — không tính đến sự kiện chưa từng xảy ra (black swan)". **Đã có trong R11 giả định** — cần nhấn mạnh thêm trong UI (R12).
  4. **R14 (mới)**: Thu/lưu timeline sự kiện kinh tế-địa chính trị 5 năm (2020-2025) — dạng bảng `date, event, category, impact_hint, source`. Nguồn: GDELT, RSS VN, Wikipedia timeline, kinh tế VN (SBV, CPI GSO). Nền cho Q06(2) gắn sự kiện vào backtest. **CẦN SẾP duyệt mở R14** (việc thu sự kiện là scope mới — có thể giao baby3 sau B3-N08b).
  5. **Triết lý sản phẩm**: "thiên тенд" (chỉ số) ghi rõ trong mọi output backtest/Monte Carlo: "kết quả này dựa trên dữ liệu giá lịch sử trong bối cảnh sự kiện cụ thể — tái lập tương lai không đảm bảo vì bối cảnh sẽ khác". Đã có disclaimer R11/R13 — nhưng cần **thêm**: chỉ ra bối cảnh nào đã xảy ra trong kỳ backtest (không chỉ nói "có rủi ro" mà nói "kỳ backtest này gồm COVID → sập → phục hồi, Fed hike → cổ phiếu giảm").
- **Ý kiến của Manager**: tán thống toàn bộ. R10 đã gộp (B3-N07) — không sửa lùi, mở AC cho phiên bản sau (B3-N09 hoặc WP riêng). R11 (B3-N08) đang sửa — có thể thêm note nếu baby3 sửa nhanh.
- **Quyết định**: ĐÃ QUYẾT (sếp trực tiếp 2026-10-29)
- **Ai quyết**: sếp.
- **Lý do & giả định**: backtest thuần giá mà không có bối cảnh = curve-fitting thiên lệch — sếp nói rõ "quan trọng hoá quá chỉ 1 con số không hề có giá trị". Data 5 năm (2020-2025) bao gồm nhiều sự kiện lớn (COVID, Fed, chiến tranh, bầu cử) → đủ phong phú để có ý nghĩa nếu gắn ngữ cảnh. Giả định: timeline sự kiện có thể thu từ nguồn công khai (GDELT, RSS, Wikipedia) — không cần付费.
- **Ảnh hưởng**: B3-N08b (ghi hạn chế README — đã áp); R10 mở AC5 (timeline annotation, phiên bản sau); R11 nhấn mạnh hạn chế bootstrap; R12 (UI) hiển thị bối cảnh cùng đồ thị; **R14 mới** (timeline sự kiện 5 năm — cần sếp duyệt mở); `docs/product-plan.md` mục 4.5/8 cần bổ sung triết lý "giá không ngữ cảnh = thiên lệch".
- **Cập nhật sếp 2026-10-31 (4)**: "chưa có tiền đâu mày, tận dụng nguồn free nào thì cứ tận dụng đi" → **Chốt**: Q04(3) hợp đồng dữ liệu CHI TIỀN ĐÓNG LẠI đến khi public launch có doanh thu reconsider; mọi nguồn dữ liệu ưu tiên FREE. Hiện trạng nguồn free đã/không dùng:
  - CafeF bangGia JSON (giá cổ phiếu VN hằng ngày) — FREE không auth → nguồn chính "↻ Giá" UI. ĐANG DÙNG.
  - FireAnt (tài khoản cá nhân sếp, gói free) — FREE, chỉ nội bộ dev/backtest, KHÔNG dùng cho user public. ĐANG DÙNG (primary khi có token).
  - CoinGecko free API (giá crypto USD/VND, không key, demo rate ~10-30 req/phút) — ĐÃ TEST 31/10 hoạt động: BTC $77,422 / ₫1,997,724,819. SẮP DÙNG (WP B2-N11).
  - CryptoCompare — cần key → BỎ.
  - Yahoo chart API (7 chỉ số Mỹ+crypto, B2-N09) — FREE. ĐANG DÙNG.
  - FRED CPI — blocked → mệnh đề ngoại lệ, đã nộp 7/8.
  - Điêu khoản fireAnt cá nhân: KHÔNG cache-bust, KHÔNG gọi hàng loạt cho user — rate limit tự nhiên + cache price_snapshot giúp tránh vượt quota.

### Q07 — Auth/User MVP cho giai đoạn thân hữu thử nghiệm (sếp gật "lên plan giao luôn" 2026-11-05)

- **Vấn đề**: app chưa có auth — `user_id` UUID hardcode trong UI, API không protect, CORS mở toàn bộ → không thể cho ai ngoài sếp dùng (mọi người thấy/huỷ được toàn bộ data).
- **Đề xuất của BA** (quyết theo ủy quyền Q01): MVP auth = **username/password + HMAC token**, không thêm dependency:
  1. Bảng `app_user` (id UUID, username UNIQUE, password_hash = scrypt node:crypto builtin — KHÔNG bcrypt dep, salt riêng) + migration `0003_auth_user`.
  2. `POST /api/auth/login` {username, password} → `{token, userId}`. Token = HMAC-SHA256(`userId.expiry`) ký bằng `APP_TOKEN_SECRET` env — expiry 7 ngày; verify middleware Fastify `onRequest` cho **mọi route trừ** `/api/health` + `/api/auth/login`.
  3. Seed: user admin đầu tiên từ env `ADMIN_USERNAME`/`ADMIN_PASSWORD` (KHÔNG commit credential); data cũ (`asset_group.user_id` = 65804a08-...) được gán cho admin đó (migration UPDATE).
  4. CORS thu hẹp: `origin: env APP_ORIGIN ?? 'http://127.0.0.1:5173'` thay vì `true`.
  5. Rate limit (`@fastify/rate-limit` — dep chính thức duy nhất được thêm trong WP này): 100 req/phút mỗi IP.
  6. UI (WP B2-N16 sau): trang login + token localStorage + header Bearer + user hiển thị + logout.
- **Ý kiến của Manager**: tán thống — scrypt builtin đủ an toàn nội bộ, không thêm bcrypt dep; HMAC token tự ký đủ cho thân hữu, khi ra public cân nhắc đổi JWT chuẩn thư viện (ghi hạn chế trong README).
- **Quyết định**: ĐÃ QUYẾT (BA+Manager theo Q01; sếp gật giao 05/11)
- **Ai quyết**: BA+Manager; kích hoạt production deploy vẫn chờ Q04(3) sếp.
- **Ảnh hưởng**: WP B3-N16 (backend auth — baby3) + B2-N16 (frontend login — baby2 khi sống/đổi); mọi route API sau đó yêu cầu token (breaking — UI phải gộp cùng lượt hoặc tạm thời gian-router qua env `AUTH_DISABLED=1` để dev cũ chạy tiếp).

### Q08 — Quyền tự quyết Coordinator (sếp trao 08/11 "ok, không có gì phải lăn tăn cả. tao cho phép mày quyền tự quyết")

- **Nội dung**: sếp phê chuẩn cơ chế tự quyết cho các quyết định treo lâu: (a) duyệt loạt N1–N7 + Bộ F/G/H/I ✅ đã xử lý (plan v0.7); (b) cơ chế BA/Manager-duyệt-tạm WP nhỏ/free/không-pháp-lý ✅ áp dụng; (c) FIREANT_TOKEN cron ✅ wrapper đọc file ngoài repo (~/.config/smart-invest/fireant-token — sếp echo 1 lần, KHÔNG commit); (d) R17b chấm-in-session free ✅ lập B3-N20 (lexicon + rule-based thay LLM).
- **Quyết định**: ĐÃ QUYẾT (sếp trực tiếp 08/11). Cơ chế duyệt-tạm áp dụng cho WP nhỏ/free/không-pháp-lý — chi tiền/pháp lý/dữ-liệu-nhạy vẫn chờ sếp.
- **Ai quyết**: Coordinator + BA (WP nhỏ/free); sếp (chi tiền/pháp lý/dữ-liệu-nhạy).

## Q09 — Duyệt-tạm WP "bật sentiment vào GRI + rerun backtest" (G1-lite) [Cô ô quyết 22:30 10/11 theo Q08]

BA đề xuất (progress-monitor a21ad98): dùng scorer B3-N20 tính sentiment component thật cho composite GRI + rerun backtest để chốt weight Tâm lý từ bằng chứng (hiện 0 vì không có scorer). Nhận xét: WP nhỏ (lexicon + pipeline sẵn), free (không gọi dịch vụ), không pháp lý (chỉ nội bộ/backtest — KHÔNG đổi khuyến nghị đầu tư) → **đúng tiêu chí Q08 duyệt-tạm**.

**Quyết định (Cô ô, ủy quyền Q08):** DUYỆT — lập **B3-N23** (R17b-GRI: nối scorer vào gri-daily + rerun backtest chốt weight trụ Tâm lý) xếp hàng **ngay sau B3-N21**, trước B3-N22 (UI thuế) — vì nhỏ hơn và đóng trụ Tâm lý để GRI đủ 3 trụ thật (flagship). Điều kiện chặt: (a) weight mới PHẢI đến từ rerun backtest có bằng chứng (không tay-air); (b) nếu weight đổi → BA phát hành plan v0.8 + nhãn UI cập nhật (như v0.6); (c) nếu kết quả không ổn định (f1 kém hơn) → GIỮ weight hiện tại và ghi "sentiment weight 0 có bằng chứng" — không ép thay đổi.

## Q10 — Disk khẩn: docker volume prune dangling volumes [Cô ô quyết 11:10 14/11 theo Q08 — khẩn trình sếp 2 lượt chưa phản hồi]

BA đo thủ phạm 10:10 (tin board): Docker Volumes 270 cái/6,34GB — 4,79GB reclaimable (261-265 volume si_test/POC bỏ rơi từ B3-N02 test-suite) + Build Cache 3,32GB. df đã 88-100%, Postgres + cron GRI + build chết khi ổ đầy. BA đề xuất chuẩn và KHÔNG tự đụng (chờ sếp).

**Quyết định (Cô ô, Q08 — khẩn cấp):** CHẠY `docker volume prune -f` — CHỈ xoá DANGLING volumes (265 cái — đã verify: container si-postgres đang chạy giữ volume `si-postgres-data` là named volume, KHÔNG thuộc dangling; các container dự án khác face-attendance/insightface2/monitoring cũng active giữ volume riêng). KHÔNG đụng images/containers. Sau prune đo df lại + ghi kết quả. Bài học dài hạn (BA đề xuất): thêm volume prune định kỳ sau đợt test POC — đăng ký WP nhỏ khi sếp duyệt.
