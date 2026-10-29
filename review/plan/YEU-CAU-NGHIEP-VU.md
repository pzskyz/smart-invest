# YEU-CAU-NGHIEP-VU — backlog yêu cầu (Anh BA giữ)

Quy tắc đọc/ghi:

- Mỗi yêu cầu là một mục `### R<ID>` (R01, R02…) **nối cuối file**; chỉ dòng `Ưu tiên`/`Trạng thái` được sửa trực tiếp.
- Chuỗi trạng thái: `NHÁP → CHỜ ĐỒNG THUẬN → DUYỆT → ĐANG LÀM → CHỜ NGHIỆM THU → HOÀN THÀNH / BỊ LOẠI`.
- **WP chỉ được lập từ R ở trạng thái DUYỆT** (luật 0.19).
- AC phải kiểm chứng được bằng số liệu/màn hình/log/query DB — cấm "chạy tốt", "đẹp".

## Mẫu R

### Rxx — <tên ngắn>

- **Nguồn**: sếp nói gì, khi nào (nguyên văn ngắn)
- **Vấn đề/Bối cảnh**: vì sao cần
- **User story**: Là \<vai\>, tôi muốn \<việc\>, để \<giá trị\>
- **Tiêu chí nghiệm thu (AC)**: AC1 … / AC2 …
- **Không nằm trong phạm vi (Non-goals)**: …
- **Giả định & câu hỏi mở**: …
- **Ưu tiên**: P0/P1/P2 — **Trạng thái**: NHÁP

## VIỆC MỚI TỪ SẾP

- 2026-10-28 ~22:45 (miệng, qua phiên điều phối): "Xây ra quy trình cùng BA, nhớ ghi ra files và hướng dẫn quy trình follow theo. Khi gặp vấn đề cần phải hỏi hay học cùng nhau ra quyết định. Tao trao toàn quyền cho mày + BA." → đã dựng quy trình; ủy quyền ghi ở Q01 `QUYET-DINH.md`.
- 2026-10-29 ~07:20 (trực tiếp): "tôi mong muốn sẽ có nhiều tính năng dự đoán và kiểm tra lịch sử. các mô hình và kiểm tra hiệu quả của các mô hình phân bố tài sản...% lợi nhuận, % risk...các điều kiện để đạt được các mục tiêu...." → BA tách thành R10–R13 (Module E — Model Lab), plan v0.4; giữ nguyên văn ở đây để đối chiếu.

### R01 — Nghiên cứu chuyên sâu Investify (đối thủ Module D)

- **Nguồn**: `docs/research-log.md` entry 2026-10-28 ghi "Cần một lượt nghiên cứu riêng cho Investify — đối thủ AI-research gần nhất với Module D".
- **Vấn đề/Bối cảnh**: Module D (khám phá & phân tích sâu) chưa có bức tranh đối thủ AI-research đầy đủ; Investify là gần nhất, cần deep-dive trước khi chốt khác biệt.
- **User story**: Là BA, tôi muốn có deep-dive Investify trong research-log, để soạn R cho Module D trên cơ sở thực tế thị trường.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: entry mới cuối research-log đúng template (5–10 phát hiện có nguồn link; có "Hàm ý cho smart-invest" đối chiếu Module D).
  - AC2: chỉ nối thêm cuối file, không sửa nội dung cũ.
- **Non-goals**: không sửa product-plan trong WP này.
- **Giả định & câu hỏi mở**: Investify còn hoạt động đến nay (cần xác minh trong entry).
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (BA quyết tạm theo ủy quyền Q01; sếp giữ quyền phủ)

### R02 — Soát kế hoạch sản phẩm v0.1 với tư cách QA nghiệp vụ

- **Nguồn**: `docs/product-plan.md` v0.1 ghi "Draft, chờ sếp duyệt"; sếp ủy quyền BA+Manager (Q01).
- **Vấn đề/Bối cảnh**: baseline xây dựng cần bản plan đã được soát độc lập; thiếu soát thì AC yếu sẽ lan vào WP code.
- **User story**: Là BA, tôi muốn có báo cáo soát 13 mục của product-plan kèm câu hỏi, để nâng plan thành baseline có AC kiểm chứng được.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: báo cáo có nhận xét cho từng mục 1–13 (mục ổn ghi "OK" + lý do).
  - AC2: có "CÂU HỎI CẦN BA" đánh số, mỗi câu cụ thể.
  - AC3: có "TOP 3 RỦI RO" kèm đề xuất giảm rủi ro.
- **Non-goals**: không sửa product-plan trong WP này; không chốt stack kỹ thuật (đó là Q02).
- **Giả định & câu hỏi mở**: người soát độc lập với người soạn plan.
- **Ưu tiên**: P0 — **Trạng thái**: DUYỆT (BA quyết tạm theo ủy quyền Q01; sếp giữ quyền phủ)

### R03 — Khởi tạo monorepo + scaffold web/api (stack theo Q02)

- **Nguồn**: plan v0.2 mục 6–7 (Phase 0 tuần 1); Q02 chốt stack 2026-10-29.
- **Vấn đề/Bối cảnh**: chưa có khung code — mọi WP code sau đều cần monorepo + công cụ chạy được.
- **User story**: Là dev, tôi muốn `npm install` một lệnh và chạy được web + api, để làm tính năng mà không dựng hạ tầng lặp lại.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: `npm install` một lệnh cho cả monorepo; `npm run dev` chạy web (Vite, cổng dev) và api (Fastify, `GET /health` trả `{ok:true}`).
  - AC2: `tsc -b`, eslint, vitest xanh trên ≥1 test ví dụ mỗi app.
  - AC3: cấu trúc `apps/web`, `apps/api`, `packages/shared` (types zod dùng chung); README có phần "chạy dự án" đúng lệnh.
- **Non-goals**: chưa nối DB, chưa dựng UI nghiệp vụ (R04/R sau).
- **Giả định & câu hỏi mở**: Node LTS có sẵn trên máy; không cần docker trong WP này.
- **Ưu tiên**: P0 — **Trạng thái**: DUYỆT (theo Q01)

### R04 — Mô hình dữ liệu lõi Module A

- **Nguồn**: plan v0.2 mục 5, Module A (A1–A3); phụ thuộc R03.
- **Vấn đề/Bối cảnh**: định giá + dashboard cần bảng tài sản/giao dịch/giá chuẩn hoá ngay từ đầu, migration sạch (0.18 cấm sửa migration cũ).
- **User story**: Là dev, tôi muốn migrations tạo bảng lõi Module A + CRUD có test, để tính năng sau chỉ nối vào.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: migrations tạo `AssetClass`, `AssetGroup`, `AssetItem`, `Transaction`, `PriceSnapshot` đúng mục 5 plan v0.2 (bỏ `asset_class` ở RiskScoreSnapshot — bảng đó WP sau).
  - AC2: seed 10 asset class chuẩn (mục 4.1).
  - AC3: test CRUD chạy trên DB test riêng, xóa DB sau khi xong; toàn bộ test xanh.
- **Non-goals**: chưa làm UI nhập liệu, chưa nối nguồn giá thật.
- **Giả định & câu hỏi mở**: dùng Drizzle ORM + drizzle-kit (migrations SQL đọc được) — ghi trong WP đặc tả.
- **Ưu tiên**: P0 — **Trạng thái**: DUYỆT (theo Q01); lập WP sau khi B2-N02 gộp

### R05 — POC nguồn dữ liệu giá/tin (giảm rủi ro R1)

- **Nguồn**: plan v0.2 mục 7 Phase 0 (tuần 1–2 bắt buộc), rủi ro R1 trong B3-N01; mục 4.2 bảng nguồn.
- **Vấn đề/Bối cảnh**: chưa một nguồn giá/tin nào được xác nhận — đe doạ A3, GRI, D3. POC phải chạy trước khi code nghiệp vụ định giá.
- **User story**: Là BA, tôi muốn bảng so sánh nguồn đã thử gọi thật, để chốt nguồn chính + fallback mà không tự gây rủi ro license/chi phí.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: mỗi loại dữ liệu cần cho Module A/B (giá CK VN, crypto, vàng, tỷ giá, vĩ mô, tin tức/sự kiện) có ≥3 nguồn khảo sát và ≥1 nguồn thử gọi thật thành công (kèm mẫu dữ liệu + thời điểm).
  - AC2: khuyến nghị nguồn chính + ≥2 fallback cho mỗi loại, ghi điều kiện dùng (phí/license/rate limit).
  - AC3: KHÔNG chi tiền, KHÔNG đăng ký gói trả phí, KHÔNG lưu credential vào repo/log.
- **Non-goals**: không viết code nghiệp vụ; không mua license.
- **Giả định & câu hỏi mở**: API không xác thực đủ cho POC; cần đăng ký (free) thì ghi hướng dẫn, để Manager duyệt trước khi tạo tài khoản.
- **Ưu tiên**: P0 — **Trạng thái**: DUYỆT (theo Q01)

### R06 — Khảo sát ≥5 sản phẩm Việt Nam kiểm chứng nhận định khác biệt

- **Nguồn**: Q03 mục 2 (wording "theo khảo sát nội bộ ngày 2026-10-28" cần kiểm chứng); plan v0.2 mục 1 + bảng mục 10; câu hỏi 2 trong B3-N01.
- **Vấn đề/Bối cảnh**: nhận định "chưa thấy sản phẩm VN nào kết hợp cả 4 trụ" là nền của differentiator nhưng mới dựa trên khảo sát ban đầu 1 ngày; cần deep-dive các sản phẩm VN chưa nghiên cứu kỹ để trả wording gốc hoặc giữ wording có bằng chứng.
- **User story**: Là BA, tôi muốn có deep-dive ≥5 sản phẩm VN chưa khảo sát kỹ, để chốt wording differentiator của plan trên bằng chứng.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: ≥5 sản phẩm VN trong danh mục mục 10 nhưng chưa deep-dive (gợi ý: Finhay, TCBS, SSI iBoard, Misa, MoneyKeeper — FireAnt đã có entry 2026-10-28, Investify đã có B2-N01) mỗi sản phẩm có entry deep-dive hoặc gộp 1 entry tổng hợp có bảng so sánh theo 4 trụ (A quản lý tài sản / B điểm rủi ro quan sát được / C đề xuất theo hồ sơ / D phân tích sâu).
  - AC2: kết luận rõ: có hay không sản phẩm nào kết hợp cả 4 trụ, kèm bằng chứng (tính năng cụ thể + nguồn).
  - AC3: nối cuối `docs/research-log.md` đúng template, không sửa nội dung cũ.
- **Non-goals**: không sửa plan; không nghiên cứu sản phẩm ngoài VN trong WP này.
- **Giả định & câu hỏi mở**: kết luận dùng để chốt wording, không dùng cho marketing.
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (theo Q01) — **HOÀN THÀNH qua B3-N03 (gộp `952b033`), wording đã áp vào plan v0.3**

### R07 — Dataset lịch sử phục vụ backtest GRI

- **Nguồn**: Q03 mục 4 (ground truth + metric backtest GRI); plan v0.2 mục 4.2/11 — rủi ro R2 (trọng số GRI chưa backtest); nguồn đã POC ở B3-N02 (CafeF, Yahoo, gold-api, open.er-api).
- **Vấn đề/Bối cảnh**: backtest GRI cần chuỗi dữ liệu lịch sử thật; nếu để tới lúc code GRI mới đi tìm data thì trễ Phase 0. Thu trước, mỗi file nhỏ, có nguồn rõ.
- **User story**: Là dev GRI, tôi muốn dataset lịch sử CSV có nguồn rõ ràng trong repo, để backtest trọng số và metric cảnh báo mà không phụ thuộc API lúc chạy.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: CSV lịch sử hàng ngày ≥3 năm cho: VN-Index (+ VN30 nếu lấy được cùng nguồn), VIX, USD/VND, vàng thế giới (XAU/GC=F). Nguồn công khai đã POC (CafeF, Yahoo Finance).
  - AC2: mỗi CSV có cột chuẩn `date,ticker,close[,open,high,low,volume]`; file README trong thư mục data ghi: nguồn từng file, URL/lệnh lấy, ngày lấy, license/điều khoản nguồn.
  - AC3: tổng thư mục data < 5MB, mỗi file < 1MB (0.14); không API trả phí, không credential.
- **Non-goals**: không viết code backtest; không thu tin tức lịch sử (GDELT) trong WP này.
- **Giả định & câu hỏi mở**: Yahoo cho phép tải lịch sử qua endpoint chart không chính thức; nếu một ticker lỗi thì ghi rõ vào README và nộp phần còn lại.
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (theo Q01) — **HOÀN THÀNH qua B3-N04 (gộp `69997ab`); VN-Index/VN30 chỉ được ~1 năm do CafeF ghim → tiếp nối bằng R08**

### R08 — Nguồn VN-Index/VN30 lịch sử ≥3 năm cho backtest GRI

- **Nguồn**: B3-N04 — CafeF ghim ~248 phiên gần nhất cho chỉ số dù StartDate=2020; backtest GRI trụ Thị trường (overlay VN) cần VN-Index sâu hơn.
- **Vấn đề/Bối cảnh**: dataset hiện có VIX/USD-VND/vàng ~3,8 năm nhưng VN-Index/VN30 chỉ ~1 năm — backtest trụ Thị trường cho thị trường VN chưa đủ sâu.
- **User story**: Là dev GRI, tôi muốn chuỗi VN-Index/VN30 ≥3 năm, để backtest overlay VN đủ độ tin cậy.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: ≥1 nguồn công khai cho VN-Index và VN30 lịch sử ≥3 năm, thử gọi thật thành công (Yahoo `^VNINDEX`/`^VN30` nếu có, VNDirect finfo API (lần trước timeout — thử lại), SSI dchart, nguồn khác); bổ sung `vnindex.csv`/`vn30.csv` ≥3 năm vào `research/data/` (giữ đúng cột chuẩn, ghi nguồn mới vào README).
  - AC2: nếu không nguồn công khai nào cho đủ 3 năm → ghi rõ bảng thử (nguồn × kết quả) + đề xuất phương án (hợp đồng dữ liệu / chấp nhận 1 năm cho MVP) vào README + post KET kèm đề xuất.
  - AC3: ràng buộc như R07 (không API trả phí, không credential, file <1MB).
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (theo Q01) — **HOÀN THÀNH qua B3-N05 (gộp `dac2408`): KHÔNG có nguồn index thật ≥3 năm (AC2 đúng quy trình), proxy ETF đã duyệt Q04; 3 phương án còn lại CẦN SẾP**

### R09 — Dataset vĩ mô VN và toàn cầu tần suất cao cho GRI trụ Vĩ mô

- **Nguồn**: plan v0.2 mục 4.2 (trụ Vĩ mô 25%: CPI, lãi suất điều hành, DXY, dầu); dataset hiện có WB/IMF chỉ hàng năm (B3-N04) — GRI cần tần suất cao hơn; Q04 (backtest GRI dùng dataset nội bộ).
- **Vấn đề/Bối cảnh**: trụ Vĩ mô của GRI không chấm được từ số CPI hàng năm; cần chuỗi tháng/tuần: CPI VN (GSO), lãi suất điều hành/tái chiếu SBV, DXY, dầu thô (Brent/WTI).
- **User story**: Là dev GRI, tôi muốn dataset vĩ mô tần suất tháng/tuần ≥3 năm có nguồn rõ, để chấm trụ Vĩ mô thật thay vì số năm.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: ≥3 chuỗi trong danh sách (CPI VN hàng tháng từ GSO/World Data, lãi suất SBV, DXY từ Yahoo `DX-Y.NYB`, dầu Brent `BZ=F`/WTI `CL=F` từ Yahoo) với dữ liệu ≥3 năm, tần suất cao nhất nguồn cho phép.
  - AC2: CSV cột chuẩn + README ghi nguồn/ngày lấy/license (như B3-N04); tổng < 5MB.
  - AC3: không API trả phí, không credential; nguồn lỗi thì bảng thử + phần còn lại (mệnh đề ngoại lệ như R07).
- **Non-goals**: không chấm điểm GRI; không thu tin tức.
- **Giả định & câu hỏi mở**: GSO công bố file tải được; nếu chỉ là trang HTML bảng thì ghi vào README và chấm phương án khác.
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (theo Q01)

### R10 — Backtest engine phân bổ tài sản (Model Lab core)

- **Nguồn**: chỉ đạo trực tiếp sếp 2026-10-29 ~07:20 (nguyên văn ở VIỆC MỚI TỪ SẾP); dataset đã có từ B3-N04/B3-N05 (`research/data/`).
- **Vấn đề/Bối cảnh**: sếp muốn "các mô hình phân bố tài sản + kiểm tra hiệu quả trên lịch sử: % lợi nhuận, % risk" — cần engine chạy mô hình trên dữ liệu thật, đo được, tái lập được.
- **User story**: Là người dùng, tôi muốn chạy một mô hình phân bổ (VD 60% cổ phiếu/30% vàng/10% tiền) trên dữ liệu lịch sử để xem % lợi nhuận và % risk của nó so với benchmark.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: engine thuần TypeScript (thuần toán, không đụng DB trong WP đầu): input = dải phân bổ theo asset class + chu kỳ rebalance + khoảng thời gian + dataset giá `research/data/`; output = chuỗi giá trị danh mục + **CAGR (% lợi nhuận/năm)**, **volatility**, **max drawdown (% risk)**, **Sharpe**, và so benchmark (VN30 ETF proxy, 60/40).
  - AC2: tái lập được — cùng input ra cùng output (test snapshot), không lookahead (mô hình tại thời điểm t chỉ dùng dữ liệu ≤ t; có test chứng minh).
  - AC3: walk-forward: hỗ trợ chia giai đoạn đánh giá chồng trượt (mô hình hiệu chỉnh trên quá khứ, chấm trên tương lai gần).
  - AC4: test xanh (vitest); nếu sau này đụng Postgres thì test DB riêng (0.10).
- **Non-goals**: WP này chưa có UI, chưa đụng bảng DB (nếu cấu trúc yêu cầu thì để WP sau); không dự đoán giá tương lai.
- **Giả định & câu hỏi mở**: dữ liệu giá dùng dataset nội bộ (proxy ETF cho VN30 — Q04); phí giao dịch/thuế rebalance lấy tham số mặc định (0.15%/lượt, cấu hình được) — ghi rõ trong README engine.
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (chỉ đạo trực tiếp sếp; kéo lên chạy song song MVP core)

### R11 — Điều kiện đạt mục tiêu (goal-based planning)

- **Nguồn**: chỉ đạo sếp 2026-10-29 ~07:20 ("các điều kiện để đạt được các mục tiêu"); nối Module C (C2/C4).
- **User story**: Là người dùng, tôi nhập mục tiêu (số tiền cuối **hoặc** % lợi suất + thời hạn + % risk tối đa chấp nhận + đóng góp định kỳ), hệ thống cho biết điều kiện nào để đạt: dải phân bổ nào, đóng góp bao nhiêu, xác suất bao nhiêu.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: Monte Carlo bootstrap từ dữ liệu lịch sử (≥1.000 kịch bản) → xác suất đạt mục tiêu theo 3 dải (biến động), P10/P50/P90.
  - AC2: đảo ngược: cho mục tiêu + %risk tối đa → đề xuất dải phân bổ gần nhất thỏa (dùng backtest engine R10).
  - AC3: đầu ra bắt buộc kèm disclaimer "mô phỏng tham khảo, không phải cam kết/tư vấn" (mục 8 plan).
  - AC4: test xanh; tái lập được.
- **Non-goals**: không hứa hẹn lợi suất; không tự động giao dịch.
- **Giả định & câu hỏi mở**: bootstrap từ phân phối lịch sử có hạn chế (thị trường cấu trúc khác quá khứ) — ghi vào UI.
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (chỉ đạo trực tiếp sếp)

### R12 — UI Model Lab (chạy backtest từ web)

- **Nguồn**: chỉ đạo sếp 2026-10-29 ~07:20; phụ thuộc R10 + UI nhập liệu A2.
- **User story**: Là người dùng, tôi chọn mô hình/thời gian/benchmark trên web, bấm chạy và xem biểu đồ chuỗi giá trị + bảng % lợi nhuận/% risk + bảng so sánh các mô hình.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: form phân bổ (kéo % theo asset class) + chọn giai đoạn + benchmark; chạy ≤5 giây cho 3 năm dữ liệu.
  - AC2: hiển thị biểu đồ chuỗi giá trị + bảng chỉ số (CAGR/vol/maxDD/Sharpe) + bảng so sánh N mô hình cạnh benchmark.
  - AC3: disclaimer hiển thị cùng kết quả; test component xanh.
- **Ưu tiên**: P2 — **Trạng thái**: DUYỆT (chỉ đạo sếp; xếp sau UI nhập liệu)

### R13 — "Dự đoán" = mô phỏng xác suất tương lai (khung pháp lý)

- **Nguồn**: chỉ đạo sếp 2026-10-29 ~07:20 ("nhiều tính năng dự đoán"); ràng buộc pháp lý mục 8 plan (không tư vấn đầu tư).
- **Khung BA (quan trọng)**: sản phẩm **không dự đoán giá**. Tính năng "dự đoán" được đóng khung thành **mô phỏng xác suất** (Monte Carlo/bootstrap từ phân phối lịch sử + GRI hiện tại) → dải kết quả P10/P50/P90 + xác suất đạt mục tiêu. Mọi màn hình gắn nhãn "mô phỏng tham khảo, không phải dự đoán/cam kết". Nếu sếp muốn dự đoán mạnh hơn (mô hình ML forecast) thì phải qua review pháp lý trước (Q014 mục 14 plan) — để Q mở cho sếp.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: sinh ≥1.000 kịch bản tương lai từ bootstrap lịch sử, cộng biến GRI hiện tại (trụ rủi ro cao → dải kết quả dẹt xuống).
  - AC2: hiển thị dải P10/P50/P90 + xác suất đạt mục tiêu; disclaimer bắt buộc.
  - AC3: test xanh.
- **Ưu tiên**: P1 (engine) / P2 (UI) — **Trạng thái**: DUYỆT (chỉ đạo sếp, với khung pháp lý trên)

### R14 — Timeline sự kiện kinh tế-địa chính trị 5 năm (Q06 chỉ đạo sếp 2026-10-29)

- **Nguồn**: Q06 — sếp chỉ đạo trực tiếp: "nếu lấy được dữ liệu 3-5 năm mà kèm với các sự kiện địa chính trị, kinh tế thế giới để đánh giá bộ dữ liệu tác động thì còn có chút hiệu quả đáng tin — nếu không nó chỉ là thiên hướng lệch lạc thôi".
- **Vấn đề/Bối cảnh**: backtest thuần giá (R10/R11) không có ngữ cảnh sự kiện → kết quả có thể thiên lệch, người dùng hiểu sai. Cần dataset sự kiện 5 năm (2020-2025) để gắn vào trục thời gian backtest, giúp user thấy bối cảnh (COVID, Fed, chiến tranh, bầu cử, SBV) mà số liệu trải qua.
- **User story**: Là người dùng Model Lab, tôi muốn thấy trên đồ thị backtest những sự kiện kinh tế/địa chính trị lớn trong kỳ đã chạy (VD "COVID 2020-03 → VN-Index sập 25%", "Fed加息 2022 → cổ phiếu giảm", "SBV giảm lãi suất 2023 → phục hồi"), để hiểu mức tin cậy của kết quả — biết vì sao kỳ đó lợi nhuận cao/thấp chứ không chỉ thấy 1 con số CAGR.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: tập dữ liệu sự kiện ≥20 sự kiện trong 5 năm (2020-2025), mỗi sự kiện có: `date`, `event` (tên ngắn VN), `category` (pandemic/monetary/geopolitical/election/policy/market_crash), `impact_hint` (1 câu mô tả tác động tiềm năng lên thị trường VN), `source` (link).
  - AC2: README ghi nguồn + cách tái hiện + phân loại; dữ liệu < 100KB (CSV hoặc JSON); không chi tiền, không credential.
  - AC3: không đụng code engine (R10) — đây chỉ là dataset; gắn sự kiện vào engine là WP riêng sau.
- **Non-goals**: không phân tích nhân quả定量 (không đo "sự kiện X gây sập bao nhiêu %"); không tự động giao dịch theo sự kiện; không thu tin tức real-time (chỉ lịch sử).
- **Giả định & câu hỏi mở**: nguồn sự kiện — GDELT (B3-N02 đã thử bị 429), RSS VN (đã có POC), Wikipedia timeline (công khai), báo VN ( CafeF/VnExpress). Phase 0: thu thủ công/tập trung 20 sự kiện quan trọng nhất → đủ minh hoạ. Sau này: tự động thu + phân loại NLP.
- **Ưu tiên**: P1 (kéo lên — sếp duyệt mở R14 2026-10-29: "ok làm luôn đi") — **Trạng thái**: DUYỆT (sếp chỉ đạo trực tiếp; phục vụ kép: trụ Địa chính trị GRI + neo bối cảnh Model Lab R10 AC5)

### R15 — Bổ sung chỉ số Mỹ + kim loại + crypto cho correlation matrix (Q06 chỉ đạo sếp 2026-10-29)

- **Nguồn**: Q06 — sếp chỉ đạo: "theo toán học xác suất thì bộ chỉ số liên quan đến nhau càng đa dạng ta càng xây dựng ra mô hình chuẩn xác". Sếp nêu cụ thể: giá kim loại quý, CPI, lãi suất, thị trường Mỹ.
- **Vấn đề/Bối cảnh**: hiện có 8 chỉ số (VN-Index, VN30, VN-Index, USD/VND, VIX, DXY, Gold, Brent, WTI). Thiếu: chỉ số Mỹ (S&P 500, Dow, Nasdaq — thị trường ảnh hưởng lớn nhất VN), lãi suất Mỹ (Treasury 10Y, T-bill — định hướng dòng tiền toàn cầu), CPI (Mỹ + VN — lạm phát kỳ vọng), kim loại công nghiệp (Copper — chỉ báo kinh tế), crypto (BTC — rủi ro risk-on/off). Correlation matrix đa chiều giữa 16+ chỉ số → mô hình phân bổ rủi ro/phục hồi tin cậy hơn.
- **User story**: Là người dùng Model Lab, tôi muốn backtest trên bộ chỉ số 16+ chuỗi (VN + Mỹ + vĩ mô + kim loại + crypto) để thấy correlation giữa các thị trường — biết khi VN-Index sập thì S&P 500 + VIX + vàng phản ứng thế nào, Treasury có phải safe haven không, Copper có tiên phong chỉ báo suy thoái không.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: thu ≥8 chỉ số mới 5 năm (2020-2025) daily: S&P 500 (`^GSPC`), Dow (`^DJI`), Nasdaq (`^IXIC`), Treasury 10Y (`^TNX`), T-bill 13W (`^IRX`), Copper (`HG=F`), BTC (`BTC-USD`), CPI Mỹ (FRED `CPIAUCSL` tháng — nếu FRED blocked thì thử alternative). Mỗi file CSV chuẩn `date,ticker,close[,open,high,low,volume]`.
  - AC2: README đầy đủ nguồn/ticker/ngày/license; tổng data < 5MB; không chi tiền, không credential.
  - AC3: không đụng code engine/R10 — chỉ dataset; ghi correlation note ngắn trong README (ngoài phạm vi WP: tính correlation là việc engine).
- **Non-goals**: không tính correlation (engine R10 làm); không phân tích nhân quả; không thu sự kiện (R14); không thu lãi suất SBV (GSO/SBV blocked — thay bằng CPI + Treasury Mỹ).
- **Giả định & câu hỏi mở**: Yahoo Finance cho 7/8 chỉ số (đã dò HTTP 200); CPI Mỹ cần FRED key (B3-N06 đã dùng FRED cho DXY → baby3 biết cách lấy); CPI VN GSO blocked → có thể thay bằng CPI Mỹ (VN-Index bị ảnh hưởng bởiFed/kinh tế Mỹ nhiều hơn CPI VN). Phase 0: 16 chỉ số đủ cho correlation matrix MVP.
- **Ưu tiên**: P1 (làm song song B3-N08b — cùng Yahoo/FireAnt, cùng format CSV) — **Trạng thái**: DUYỆT (sếp chỉ đạo trực tiếp, nối tiếp Q06)

### R16 — Backtest trọng số GRI khớp sụt giảm thật (BA mở 2026-10-29)

- **Nguồn**: BA phân tích bộ chỉ số 2026-10-29 (`review/ba-analysis-2026-10-29.md` mục 2.2 điểm 3 + 4): trọng số GRI 35/25/20/10/10 là "khởi điểm nghiệp vụ" (Q03) nhưng chưa có WP cụ thể nào backtest để khớp với sụt giảm thật → dễ bị quên vì R10/R11 đang tập trung Model Lab. Ground truth đã chốt ở Q03(4): VN-Index −10%/30 ngày, S&P 500; metric precision trong cửa sổ 90 ngày cuộn.
- **Vấn đề/Bối cảnh**: GRI là flagship (B = 0/6 đối thủ) nhưng nếu trọng số không được kiểm chứng bằng dữ liệu, cảnh báo GRI có thể sai lệch → mất niềm tin ngay từ MVP. Q03 đã ghi "khi backtest đổi → BA phát hành plan v0.x" nhưng chưa có việc cụ thể. Đây là R đó.
- **User story**: Là BA, tôi muốn chạy backtest trọng số 5 trụ (và 3 trụ MVP) trên dữ liệu lịch sử để đo precision của cảnh báo GRI (% cảnh báo đúng trước sụt giảm ≥10% trong 30 ngày), để cập nhật trọng số từ bằng chứng thay vì cảm tính nghiệp vụ.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: pipeline TypeScript thuần (dùng dataset `research/data/` + FireAnt 5 năm khi B3-N08b gộp) chấm GRI hằng ngày theo trọng số khởi điểm, so với ground truth (sụt giảm ≥10%/30 ngày VN-Index + S&P 500), tính precision + recall trong cửa sổ 90 ngày cuộn.
  - AC2: output bảng: (trọng số × precision × recall) cho ít nhất 3 bộ trọng số ứng viên (35/25/20/10/10 khởi điểm; 3-trụ MVP 43,75/31,25/25; một bộ BA đề xuất sau khi thấy data) → BA chốt bộ tối ưu + đề xuất cập nhật plan v0.x.
  - AC3: tái lập được (test snapshot), không lookahead, test xanh (vitest); nếu đụng Postgres thì DB test riêng (0.10).
  - AC4: nhãn bắt buộc trong output: "backtest trên dữ liệu lịch sử 2020-2025 — không đảm bảo cho tương lai; trọng số tối ưu có thể đổi khi thêm data".
- **Non-goals**: không làm GRI realtime (đó là WP sản phẩm); không thu data mới (dùng dataset có sẵn + FireAnt B3-N08b); không làm UI (chỉ CLI/script).
- **Giả định & câu hỏi mở**: phụ thuộc B3-N08b gộp (VN-Index 5 năm thật) — nếu B3-N08b trễ, chạy tạm với proxy ETF `vn30-etf-proxy` (3,3 năm) + ghi rõ hạn chế. Trụ Địa chính trị cần R14 (sự kiện) để chấm — nếu R14 chưa xong, backtest trụ Địa chính trị = 0/nhãn "chưa data", BA quyết có giữ 3 trụ hay tạm 2 trụ (BA-3).
- **Ưu tiên**: P0 (chốt trước khi GRI cảnh báo ra user thật) — **Trạng thái**: DUYỆT (BA quyết tạm theo ủy quyền Q01; sếp giữ quyền phủ)
- **Tiền đề**: B3-N08b (FireAnt index 5 năm) phải gộp trước khi chạy R16 — BA chờ rồi giao WP (đã báo sếp "việc kia chờ rồi tiếp tục").

### R17 — Sentiment/tin tức cho trụ Tâm lý GRI (BA mở 2026-10-29)

- **Nguồn**: BA phân tích mục 2.2 điểm 5 — trụ Tâm lý/tin tức (10%) hiện không có data định lượng; Q03 GRI 3 trụ MVP cắt trụ này ra nhưng Phase 1 cần đưa vào; Q06 (sếp) nhấn data phải có bối cảnh.
- **Vấn đề/Bối cảnh**: trụ Tâm lý GRI cần chỉ báo định lượng (news sentiment tổng hợp LLM scoring, Fear & Greed, dòng khối ngoại VN) — hiện chưa thu source nào. Phase 1 phải có.
- **User story**: Là người dùng, tôi muốn thấy "hôm nay tin tức thị trường tích cực/tiêu cực mức nào, khối ngoại mua/bán bao nhiêu" trên GRI drill-down, để hiểu vì sao trụ Tâm lý chấm điểm đó.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: pipeline thu ≥2 nguồn tin tức VN (RSS CafeF/VnExpress) + ghi dòng khối ngoại HOSE hằng ngày → LLM sentiment scoring (0–1) → chuỗi thời gian `sentiment.csv` + `foreignflow.csv` ≥2 năm.
  - AC2: README nguồn/license/ngày lấy; không credential; trừ nguồn API trả phí.
  - AC3: test xanh; output kèm trích nguồn từng mẫu tin (giữ tinh thần "quan sát được").
- **Non-goals**: không chấm điểm GRI trong WP này (chỉ thu + scoring); không làm UI.
- **Giả định & câu hỏi mở**: LLM scoring cần prompt chuẩn hoá + test chéo; chi phí LLM tính vào chi phí vận hành (CẦN SẾP nếu vượt ngưỡng). Phase 0 không làm — xếp Phase 1.
- **Ưu tiên**: P2 (Phase 1) — **Trạng thái**: NHÁP (BA soạn, chờ đủ	data giá + R14 xong rồi duyệt)
