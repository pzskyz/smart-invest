# baby2-QUY-TRINH — đặc tả WP của baby2

Luật cứng áp dụng: mục 0 của `ZCODE-QUY-TRINH.md` (trên develop). Quy trình phối hợp: `QUY-TRINH-LAM-VIEC.md`.

Quy tắc: mỗi WP một mục `### <WP>` nối cuối file; ghi chú/nhật ký nối cuối, không sửa phần trên.

### B2-N01 — Nghiên cứu chuyên sâu Investify (nguồn R01)

- **Loại**: A (không cần slot).
- **Mục tiêu**: lấp khoảng trống nghiên cứu mà `docs/research-log.md` ngày 2026-10-28 đã ghi: "Cần một lượt nghiên cứu riêng cho Investify — đối thủ AI-research gần nhất với Module D".
- **Việc làm**:
  1. Dùng WebSearch/WebFetch tra Investify (investify.vn): tính năng stock research/portfolio tracking AI, giá/gói, điểm mạnh yếu theo review người dùng, cập nhật mới nhất 2026.
  2. Nối (append, KHÔNG sửa nội dung cũ) vào **cuối** `docs/research-log.md` một entry đúng template ở đầu file: tiêu đề `## 2026-10-29 — Investify (deep-dive)`, 5–10 bullet phát hiện chính, danh sách nguồn có link, mục "Hàm ý cho smart-invest" (đối chiếu Module D).
  3. Nếu môi trường ghi được git: commit lên nhánh riêng `fix/baby2-b2n01` rẽ từ develop mới nhất, chỉ `git add docs/research-log.md`, message `docs: nghiên cứu deep-dive Investify (B2-N01)` + Co-Authored-By. Nếu không ghi được git: ghi toàn bộ entry vào `.team/out/baby2-B2-N01.md` và post lên board cho Cô cô chép.
- **AC (BA nghiệm thu)**:
  - AC1: entry mới đúng template (Phát hiện chính 5–10 bullet có nguồn link; có "Hàm ý cho smart-invest" đối chiếu Module D).
  - AC2: `git diff` (nếu commit) chỉ có dòng thêm vào cuối `docs/research-log.md`, không dòng xóa/sửa nội dung cũ.
  - AC3: đã post `CHO-REVIEW B2-N01` kèm hash commit hoặc đường dẫn file out/.
- **Nghiệm thu**: review code = worker rảnh; BA nghiệm thu theo AC.

### NHẬT KÝ (nối tiếp dưới đây)

### B2-N02 — Khởi tạo monorepo + scaffold web/api (nguồn R03, stack theo Q02)

- **Loại**: A (không cần slot). *Nhận sau khi B2-N01 đã CHO-REVIEW.*
- **Mục tiêu**: khung code chạy được để mọi WP code sau chỉ nối vào.
- **Stack chốt (Q02)**: monorepo npm workspaces — `apps/web` (Vite + React + TypeScript + Tailwind), `apps/api` (Fastify + TypeScript), `packages/shared` (types + zod schemas dùng chung); test vitest; lint eslint; Postgres/Drizzle sẽ vào WP sau (R04), WP này KHÔNG dựng DB.
- **Việc làm**:
  1. Tạo worktree `.claude/worktrees/baby2-b2n02`, nhánh `fix/baby2-b2n02` rẽ từ `develop` mới nhất (`git merge --ff-only develop` trước).
  2. Dựng monorepo đúng stack trên: root `package.json` có workspaces + scripts `dev` (chạy song song web+api), `build`, `test`, `lint`; `apps/api` có `GET /health` trả `{ok:true}`; `apps/web` có 1 trang tối giản gọi `/health`; `packages/shared` có ≥1 type zoc dùng chung được import từ cả hai app.
  3. ≥1 test vitest mỗi app; eslint config chung; README mục "Chạy dự án" đúng lệnh.
  4. Commit nhỏ theo Conventional Commits tiếng Việt + Co-Authored-By; post `CHO-REVIEW B2-N02` kèm hash.
- **AC (BA nghiệm thu)**:
  - AC1: `npm install` một lệnh; `npm run dev` chạy cả web + api; `GET /health` trả JSON.
  - AC2: `tsc -b`, eslint, vitest xanh trên ≥1 test mỗi app.
  - AC3: cấu trúc `apps/web`, `apps/api`, `packages/shared` rõ ràng; file mới <800 dòng; không đụng `docs/`, `review/plan/` (trừ file của WP).
- **Nghiệm thu**: review code = worker rảnh; BA nghiệm thu theo AC.

### B2-N03 — Mô hình dữ liệu lõi Module A (nguồn R04; phụ thuộc B2-N02 đã gộp)

- **Loại**: B (dựng container dev `si-postgres` — **slot ĐƯỢC** đã cấp trong `MACHINE-SLOTS.md`).
- **Mục tiêu**: migrations + CRUD có test cho bảng lõi Module A, nền cho mọi tính năng định giá/dashboard.
- **Việc làm**:
  1. Worktree `.claude/worktrees/baby2-b2n03`, nhánh `fix/baby2-b2n03` rẽ từ develop mới nhất (`git merge --ff-only develop`).
  2. Sửa nhỏ từ B2-N02: đổi **default port API 3000 → 3001** (cổng 3000 bên IPv6 `::1` đã có dịch vụ khác trên máy) — `apps/api/src/server.ts` + `apps/web/vite.config.ts` (proxy) + README; thêm test nếu cần.
  3. Thêm `apps/api` Drizzle ORM + drizzle-kit; dựng container `si-postgres` đúng slot (Postgres 16-alpine, cổng 5533, volume riêng, password local không dùng mật khẩu thật; KHÔNG đụng container có sẵn).
  4. Migrations tạo bảng lõi đúng plan v0.2 mục 5: `AssetClass`, `AssetGroup`, `AssetItem`, `Transaction` (type gồm `revaluation`), `PriceSnapshot` (partition theo tháng nếu drizzle-kit hỗ trợ, không thì ghi chú); seed 10 asset class chuẩn (mục 4.1).
  5. CRUD repository + test trên DB test riêng `si_test` (tạo từ container, chạy test, **xóa DB test sau khi xong** — luật 0.10); toàn bộ vitest xanh.
- **AC (BA nghiệm thu)**:
  - AC1: migrations chạy sạch từ đầu trên DB trống; seed 10 asset class có mặt.
  - AC2: CRUD test xanh trên DB test riêng (không skip — "skip = chưa đạt"); DB test xóa sau khi xong.
  - AC3: API default port là 3001; `GET /health` vẫn trả JSON qua `127.0.0.1:3001`.
  - AC4: migration đã commit thì bất biến (không sửa file migration cũ); không đụng container/stack có sẵn của sếp.
- **Nghiệm thu**: review code = baby3 hoặc Cô cô; BA nghiệm thu theo AC.

### B2-N04 — CRUD REST API Module A (nguồn R03; phụ thuộc B2-N03 đã gộp `0efc664`)

- **Loại**: B (dùng container `si-postgres` đã dựng ở B2-N03 — **slot ĐƯỢC** đã cấp).
- **Mục tiêu**: dựng REST API exposing repo layer (đã có từ B2-N03) trên Fastify, có validation zod + test tích hợp. Nền cho UI nhập liệu Module A.
- **Việc làm**:
  1. Worktree `.claude/worktrees/baby2-b2n04`, nhánh `fix/baby2-b2n04` rẽ từ develop mới nhất (`git merge --ff-only develop`).
  2. Trong `apps/api/src` tạo routes Fastify (plugin hoặc module) cho các endpoint sau — mỗi route gọi hàm repo đã có, KHÔNG viết SQL trực tiếp trong route:
     - `GET    /api/asset-classes` — list tất cả asset class.
     - `POST   /api/asset-groups` `{ userId, name }` → tạo group.
     - `GET    /api/asset-groups?userId=...` — list group theo user.
     - `POST   /api/asset-items` `{ groupId, symbol, name, assetClassCode, ... }` → tạo item.
     - `GET    /api/asset-items?groupId=...` — list item theo group.
     - `GET    /api/asset-items/:id` — chi tiết 1 item.
     - `PATCH  /api/asset-items/:id` — update item.
     - `DELETE /api/asset-items/:id` — xóa item.
     - `POST   /api/asset-items/:id/transactions` `{ type, quantity, price, note? }` → ghi giao dịch.
     - `GET    /api/asset-items/:id/transactions` — list giao dịch theo item.
     - `POST   /api/price-snapshots` `{ symbol, price, source, capturedAt }` → ghi giá.
     - `GET    /api/price-snapshots?symbol=...` — list giá theo symbol.
  3. Validation: dùng zod schema cho body mỗi POST/PATCH (có thể đặt trong `packages/shared` nếu dùng chung, hoặc trong `apps/api/src/schemas/`). Trả `400` + `{ error }` khi invalid.
  4. Test tích hợp: vitest chạy trên DB `si_test` (tạo→migrate→test→**XÓA DB** — 0.10); mỗi route ≥1 test happy path + ≥1 test validation fail. Dùng `fastify.inject()` để test không cần mở port thật.
  5. KHÔNG đăng ký User/auth — `userId` tạm truyền qua body/query dạng UUID (ghi chú TODO auth ở Phase sau); KHÔNG sửa migration cũ; `GET /health` vẫn phải hoạt động.
- **AC (BA nghiệm thu)**:
  - AC1: tất cả 12 endpoint hoạt động, happy path test XANH trên `si_test` (tạo→migrate→test→DROP).
  - AC2: mỗi endpoint có validation zod; body sai trả `400` + `{ error }` — có test cho ≥1 route.
  - AC3: route gọi hàm repo, KHÔNG viết SQL trực tiếp; `GET /health` vẫn `{"ok":true}` qua `127.0.0.1:3001`.
  - AC4: full gate XANH — `tsc -b`, eslint, vitest toàn monorepo, vite build; không đụng migration cũ; không đụng container/stack sếp.
- **Nghiệm thu**: review code = baby3 hoặc Cô cô; BA nghiệm thu theo AC.

### B2-N05 — Module A UI nhập liệu (nguồn R03; phụ thuộc B2-N04 đã gộp `fcfd5d6`)

- **Loại**: A (không cần slot — UI thuần, API đã chạy trên si-postgres).
- **Mục tiêu**: giao diện nhập liệu tài sản cho Module A — dùng API từ B2-N04 (port 3001), người dùng tạo nhóm tài sản + thêm/sửa/xóa tài sản + ghi giao dịch.
- **Việc làm**:
  1. Worktree `.claude/worktrees/baby2-b2n05`, nhánh `fix/baby2-b2n05` rẽ từ develop mới nhất.
  2. Trong `apps/web/src` tạo trang `Assets` (React + Tailwind) với:
     - **Danh sách nhóm tài sản** (asset groups): hiển thị theo user (tạm dùng UUID cố định hoặc input đơn giản — chưa có auth); mỗi group hiển thị danh sách asset items bên trong.
     - **Form thêm nhóm** nhập tên group.
     - **Form thêm tài sản** trong group: chọn asset class (dropdown lấy từ `GET /api/asset-classes`), nhập symbol, name, và các field khác.
     - **Sửa/xóa tài sản**: nút edit (PATCH) + nút delete (DELETE) có xác nhận.
     - **Ghi giao dịch**: form trong từng tài sản: chọn type (buy/sell/revaluation), nhập quantity, price, note.
     - **Danh sách giao dịch**: hiển thị giao dịch của từng tài sản.
  3. Gọi API qua `fetch` hoặc wrapper đơn giản (KHÔNG thêm thư viện state management mới — useState/useEffect đủ cho MVP). Base URL `http://127.0.0.1:3001` từ env hoặc config.
  4. Test: vitest + @testing-library/react tối thiểu ≥2 test (render danh sách + form submit gọi API đúng). Dùng mock fetch.
  5. KHÔNG thêm auth, KHÔNG thêm router (chỉ 1 trang), KHÔNG thêm chart/dashboard (Phase sau); responsive cơ bản Tailwind.
- **AC (BA nghiệm thu)**:
  - AC1: UI render danh sách nhóm + tài sản; form thêm nhóm + tài sản + giao dịch hoạt động gọi đúng API endpoint.
  - AC2: test vitest ≥2 xanh (render + API call mock); tsc + eslint xanh.
  - AC3: vite build xanh; không đụng `apps/api`, `packages/`, `review/plan/`, `docs/`.
  - AC4: file <800 dòng; KHÔNG thêm dependency ngoài `apps/web` package.json hiện có.
- **Nghiệm thu**: review code = baby3 hoặc Cô cô; BA nghiệm thu theo AC.

### B2-N06 — Tổng quan tài sản dashboard (Module A; phụ thuộc B2-N05 đã gộp)

- **Loại**: A (UI thuần, không cần slot).
- **Mục tiêu**: trang Dashboard hiển thị tổng tài sản + phân bổ theo asset class — người dùng nhìn nhanh "tôi có bao nhiêu, phân bổ thế nào". Nền cho GRI display (Phase sau).
- **Việc làm**:
  1. Worktree `.claude/worktrees/baby2-b2n06`, nhánh `fix/baby2-b2n06` rẽ từ develop mới nhất.
  2. Trong `apps/web/src` tạo trang `Dashboard` (React + Tailwind) hiển thị:
     - **Tổng giá trị tài sản** (tổng tất cả asset items theo user — tính từ transactions hoặc giá hiện tại nếu có snapshot). Nếu chưa có giá snapshot → hiển thị giá trị từ transactions (buy+sell); ghi nhãn "chưa định giá tự động".
     - **Bảng phân bổ theo asset class**: mỗi asset class 1 dòng với tổng giá trị + % (ví dụ: Tiền mặt 50M 25%, Chứng khoán 100M 50%, Vàng 50M 25%).
     - **Danh sách tài sản** gọn: tên + symbol + asset class + giá trị ước tính + thay đổi gần nhất (nếu có transaction gần).
  3. Thêm **điều hướng đơn giản** giữa Dashboard và Assets (2 trang, dùng state hoặc hash route — KHÔNG thêm react-router).
  4. Gọi API qua `api.ts` đã có (B2-N05). Tính tổng/phan bổ ở client từ dữ liệu API trả về (KHÔNG thêm API endpoint mới — nếu cần thêm endpoint thì ghi note cho Cô cô).
  5. Test: vitest ≥2 (render dashboard với mock data + kiểm tra tính tổng đúng).
- **AC (BA nghiệm thu)**:
  - AC1: dashboard render tổng giá trị + bảng phân bổ asset class; điều hướng Dashboard↔Assets hoạt động.
  - AC2: test vitest ≥2 xanh; tsc + eslint xanh; vite build xanh.
  - AC3: không đụng `apps/api`, `packages/`, `review/plan/`, `docs/`; không thêm dependency.
  - AC4: file <800 dòng.
- **Nghiệm thu**: review code = baby3 hoặc Cô cô; BA nghiệm thu theo AC.

### B2-N07 — Bổ sung API endpoint cho Dashboard (phụ thuộc B2-N06 đã gộp)

- **Loại**: B (dùng container `si-postgres` đã dựng — **slot ĐƯỢC** đã cấp).
- **Mục tiêu**: bổ sung 2 endpoint mà B2-N06 đề xuất để Dashboard không phải gọi nhiều round-trip: (1) GET tất cả asset items theo user (kèm group + asset class), (2) gắn price snapshot gần nhất vào mỗi item.
- **Việc làm**:
  1. Worktree `.claude/worktrees/baby2-b2n07`, nhánh `fix/baby2-b2n07` rẽ từ develop mới nhất.
  2. Thêm endpoint `GET /api/asset-items?userId=<uuid>` — trả tất cả asset items thuộc tất cả group của user đó, kèm `groupName` + `assetClassCode` + `assetClassName` (join trong repo function, KHÔNG viết SQL trực tiếp trong route).
  3. Thêm field `latestPrice?` (giá đóng cửa gần nhất) vào response mỗi item — repo function查询 `price_snapshot` theo `symbol` lấy row mới nhất (ORDER BY captured_at DESC LIMIT 1), trả `null` nếu chưa có snapshot.
  4. KHÔNG phá endpoint cũ `GET /api/asset-items?groupId=...` — cả 2 query param hoạt động song song: nếu có `userId` → trả theo user; nếu có `groupId` → trả theo group.
  5. Test tích hợp trên `si_test` (tạo→migrate→test→DROP 0.10): ≥1 test GET theo userId trả đúng items + ≥1 test có latestPrice + ≥1 test không snapshot → latestPrice=null. Dùng `fastify.inject()`.
  6. KHÔNG sửa migration cũ; KHÔNG đổi endpoint cũ (break); `GET /health` vẫn hoạt động.
- **AC (BA nghiệm thu)**:
  - AC1: `GET /api/asset-items?userId=...` trả items kèm group name + asset class name + latestPrice.
  - AC2: `GET /api/asset-items?groupId=...` vẫn hoạt động (không break backward compat); có test cho cả 2.
  - AC3: latestPrice=null khi chưa có snapshot; route gọi repo function, không SQL trực tiếp.
  - AC4: full gate XANH — tsc -b, eslint, vitest toàn monorepo, vite build; không sửa migration cũ.
- **Nghiệm thu**: review code = baby3 hoặc Cô cô; BA nghiệm thu theo AC.
### B2-N08 — Dashboard dùng endpoint userId + latestPrice (phụ thuộc B2-N07 đã gộp)

- **Loại**: A (UI thuần, không cần slot).
- **Mục tiêu**: Dashboard hiện gọi `listAssetItems(groupId)` theo từng group (nhiều round-trip). B2-N07 đã thêm `GET /api/asset-items?userId=` trả tất cả items 1 lần + `latestPrice`. B2-N08 refactor Dashboard để dùng endpoint mới — giảm round-trip + hiển thị `latestPrice`.
- **Việc làm**:
  1. Worktree `.claude/worktrees/baby2-b2n08`, nhánh `fix/baby2-b2n08` rẽ từ develop mới nhất.
  2. Trong `apps/web/src/api.ts`: thêm hàm `listAssetItemsByUser(userId: string)` gọi `GET /api/asset-items?userId=${userId}`, trả type mới `AssetItemWithPrice` (item + `groupName` + `assetClassCode` + `assetClassName` + `latestPrice: number | null`). THÊM type, KHÔNG xóa type cũ `AssetItem`.
  3. Trong `apps/web/src/Dashboard.tsx`: thay vòng lặp theo group bằng `listAssetItemsByUser` 1 lần. Dùng `latestPrice` để hiển thị giá định giá khi có (thay vì chỉ tính từ transactions). Vẫn giữ logic `itemValueFromTx` làm fallback khi `latestPrice=null`.
  4. KHÔNG đổi Assets.tsx (trang Assets vẫn dùng `listAssetItems(groupId)` — không phá).
  5. Test vitest ≥2: (a) mock `listAssetItemsByUser` trả items có latestPrice → Dashboard render tổng đúng dùng latestPrice, (b) latestPrice=null → fallback giá từ transactions. KHÔNG phá test Dashboard cũ (nếu break thì cập nhật để khớp logic mới).
  6. KHÔNG thêm dependency; KHÔNG đụng `apps/api`, `packages/`, `review/plan/`, `docs/`.
- **AC (BA nghiệm thu)**:
  - AC1: Dashboard gọi 1 round-trip `?userId=` thay vì lặp theo group; hiển thị latestPrice khi có.
  - AC2: vitest ≥2 mới xanh + test cũ không break; tsc + eslint + vite build xanh.
  - AC3: chỉ đụng `apps/web/src/api.ts` + `Dashboard.tsx` + `Dashboard.test.tsx`; không thêm dependency.
  - AC4: file <800 dòng.
- **Nghiệm thu**: review code = baby3 (khi rảnh) hoặc Cô cô; BA nghiệm thu theo AC.

### B2-N09 — Thu 8 chỉ số Mỹ + kim loại + crypto 5 năm (R15 DUYỆT; sếp chỉ đạo)

- **Loại**: A (không cần slot — chỉ curl Yahoo + ghi CSV + README).
- **Mục tiêu**: bổ sung 8 chỉ số cho correlation matrix đa chiều (sếp: "bộ chỉ số càng đa dạng → mô hình chuẩn xác"). Hiện có 8 chỉ số VN + vĩ mô; thêm 8 chỉ số Mỹ/kim loại/crypto → tổng 16.
- **Việc làm**:
  1. Worktree `fix/baby2-b2n09`, nhánh `fix/baby2-b2n09` rẽ từ develop mới nhất.
  2. Thu 8 chuỗi daily 5 năm (2020-01-01→2025-10-29) từ Yahoo Finance (cùng phương pháp B3-N04: `curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/<TICKER>?range=5y&interval=1d"`):
     | File | Ticker | Tên |
     | --- | --- | --- |
     | sp500.csv | ^GSPC | S&P 500 |
     | dow_jones.csv | ^DJI | Dow Jones |
     | nasdaq.csv | ^IXIC | Nasdaq Composite |
     | treasury_10y.csv | ^TNX | US Treasury 10Y yield |
     | t_bill_13w.csv | ^IRX | US T-bill 13-week yield |
     | copper_hg.csv | HG=F | Copper futures |
     | btc_usd.csv | BTC-USD | Bitcoin |
     | cpi_us.csv | (FRED) | CPI Mỹ tháng — nếu FRED blocked thì ghi bảng thử + đề xuất |
  3. Mỗi file CSV chuẩn `date,ticker,close[,open,high,low,volume]` (khớp B3-N04 format). Lưu vào `research/data/`.
  4. Cập nhật `research/data/README.md`: nguồn Yahoo (ticker + URL + lệnh curl) + ngày lấy + license (Yahoo ToS — dùng nội bộ); CPI Mỹ nếu lấy được thì ghi FRED nguồn. Tên file ghi rõ chỉ số.
  5. **KHÔNG commit credential**; không đụng `apps/`, `packages/`, `docs/` (ngoài `research/data/`); mỗi file < 1MB, tổng < 5MB.
  6. Nếu CPI Mỹ FRED bị block (như B3-N06 before) → nộp 7/8 + bảng thử + đề xuất (mệnh đề ngoại lệ).
  7. Commit `research/data/*.csv` + README. Post `CHO-REVIEW B2-N09` kèm số dòng + range mỗi file.
- **AC (BA nghiệm thu)**:
  - AC1: ≥7/8 chỉ số 5 năm daily (≥1000 phiên mỗi chuỗi); cột chuẩn `date,ticker,close,...`; nếu 1 nguồn blocked → ghi bảng thử + đề xuất.
  - AC2: README đầy đủ nguồn/ticker/ngày/license; tổng < 5MB; mỗi file < 1MB.
  - AC3: không credential; không API trả phí; không đụng code engine/packages/apps.
- **Nghiệm thu**: BA trực tiếp; review code = baby3 hoặc Cô cô.

### B2-N10 — Backtest trọng số GRI khớp sụt giảm thật (nguồn R16; phụ thuộc B3-N08b + B2-N09 đã gộp `3f52878`)

- **Loại**: A (không cần slot — thuần script TypeScript chạy trên dataset sẵn có).
- **Mục tiêu**: kiểm chứng trọng số GRI (35/25/20/10/10 khởi điểm + 3-trụ MVP 43,75/31,25/25) bằng dữ liệu lịch sử — đo precision/recall của cảnh báo GRI so với sụt giảm thật. Đưa ra bộ trọng số tối ưu dựa trên bằng chứng thay vì cảm tính nghiệp vụ. Kết quả → BA phát hành plan v0.x (mục 12).
- **Việc làm**:
  1. Worktree `fix/baby2-b2n10`, nhánh `fix/baby2-b2n10` rẽ từ develop mới nhất.
  2. Tạo `packages/backtest/src/gri-backtest.ts` (thuần TypeScript, không đụng DB):
     - Input: bộ trọng số ứng viên (mảng các `{market, macro, geopolitical, sentiment, credit}` — thêm bộ 3-trụ MVP 43,75/31,25/25,0,0); dataset `research/data/` (để chấm GRI hằng ngày) ; ground truth = sụt giảm thật.
     - Chấm GRI mỗi phiên: lấy factor z-score chuẩn hoá từ dataset (VIX, DXY, gold, oil, VN-Index/VN30, USD/VND — dùng 16+ chỉ số đã có; trụ Tâm lý/Địa chính trị chưa data → 0 theo mệnh đề R16), nhân trọng số → điểm GRI 0–100.
     - Ground truth (Q03(4)): đánh dấu "sụt giảm ≥10%/30 ngày" trên VN-Index (dataset `vnindex.csv` 5 năm FireAnt) + S&P 500 (`sp500.csv`).
     - Metric: precision + recall của cảnh báo (GRI vượt ngưỡng 26/51/76) trong cửa sổ 90 ngày cuộn trước mỗi lần sụt giảm.
     - Output: bảng `{weights, threshold, precision, recall, f1}` cho ≥3 bộ trọng số ứng viên → chốt bộ tốt nhất.
  3. Tạo `packages/backtest/src/gri-backtest.test.ts`:
     - test tái lập (snapshot input → output cố định);
     - test không lookahead (GRI tại t chỉ dùng data ≤ t);
     - test ≥3 bộ trọng số có output bảng.
  4. `packages/backtest/src/index.ts` export hàm `runGriBacktest` (KHÔNG xóa export cũ).
  5. Output chạy thật (CLI print bảng) dán vào `CHO-REVIEW` post. README ngắn trong `packages/backtest/README.md` ghi: dataset dùng, ground truth, mệnh đề ngoại lệ (trụ Tâm lý/Địa chính trị = 0, ghi "chưa data — sẽ cập nhật khi R14/R17 xong"), nhãn "backtest 2020-2025, không đảm bảo tương lai".
  6. KHÔNG đụng `apps/`, `docs/`, `review/plan/`; không thêm dependency; không commit credential. File <800 dòng.
  7. Commit + post `CHO-REVIEW B2-N10` kèm bảng output thật (precision/recall/f1 ≥3 bộ trọng số).
- **AC (BA nghiệm thu)**:
  - AC1: pipeline TypeScript chạy trên dataset 5 năm (VN-Index 1454 phiên + S&P 500), chấm GRI theo ≥3 bộ trọng số ứng viên, tính precision + recall trong cửa sổ 90 ngày cuộn.
  - AC2: tái lập được (test snapshot); không lookahead (test chứng minh); test xanh (vitest).
  - AC3: output bảng thật (≥3 bộ trọng số × precision × recall × f1) dán vào CHO-REVIEW; nhãn "backtest 2020-2025, không đảm bảo tương lai" + mệnh đề ngoại lệ trụ Tâm lý/Địa chính trị = 0.
  - AC4: chỉ đụng `packages/backtest/src/gri-backtest.ts` + `gri-backtest.test.ts` + `index.ts` + `README.md`; không thêm dependency; file <800 dòng.
- **Nghiệm thu**: BA trực tiếp theo AC; review code = baby3 (khi rảnh) hoặc Cô cô.
- **Tiền đề**: B3-N08b (gộp `3f52878`) đã có VN-Index/VN30 thật 5 năm → đã đủ. R14 (timeline sự kiện) chưa cần cho WP này (trụ Địa chính trị = 0 trong mệnh đề ngoại lệ) — cập nhật khi R14 + R17 xong.

### R17a — Thu data trụ Tâm lý GRI (CafeF RSS + khối ngoại HOSE) — Phase 1 thuần thu, không LLM

- **Loại**: A (script TypeScript thuần). Không cần slot. Không cần LLM (chính sách sép Q04(3) ko chi tiền tự động).
- **Mục tiêu**: Xây dataset thô cho trụ Tâm lý GRI — 2 nguồn công khai, không credential, ≳2 năm (2024-01 → 2026-10):
  1. **Tin tức VN** từ CafeF RSS (https://cafef.vn/rss/thi-truong-chung-khoan.rss và 2-3 channel khác) — lấy tiêu đề + mô tả + ngày, không LLM scoring (chỉ thu raw).
  2. **Dòng khối ngoại HOSE** — CafeF bangGia JSON (đã biết endpoint `banggia.cafef.vn/stockhandler.ashx?center=1&index=false`) có field khối ngoại/nước ngoài? Nếu không có thì thử endpoint khác CafeF/VietStock công khai (giống B2-N09 đã làm). Ghi raw daily foreign buy/sell/net (VND).
- **Việc làm**:
  1. Worktree `fix/baby2-r17a` rẽ từ develop mới nhất (`c39a6d3` hoặc mới hơn). Chỉ đụng `scripts/fetch-sentiment.ts` (file mới) + `research/data/sentiment_headlines.csv` + `research/data/foreign_flow.csv` + `research/data/README.md` (cập nhật). KHÔNG đụng `packages/backtest/src/`, `apps/`, `docs/` (ngoài README), `review/plan/`.
  2. `scripts/fetch-sentiment.ts` (TS thuần, no DB):
     - Pull CafeF RSS headlines: parse XML, lọc channel "thị trường chứng khoán" + 2-3 channel liên quan (tổng kết ngày, doanh nghiệp, vĩ mô). Lấy tiêu đề + link + ngày + channel. CSV format: `date,channel,headline,link`.
     - Pull foreign flow HOSE: từ CafeF bangGia JSON (đã có center=1 list tickers), nếu JSON có field foreign buy/sell vs. — nếu không có, thử `https://finance.vietstock.vn/data/foreigntrade?...` hoặc `cafef.vn/bang-gia/khoi-ngoai` (table HTML parse) → daily aggregate `date,foreign_buy_vnd,foreign_sell_vnd,net_foreign_vnd`.
     - Thời gian: ≥2 năm daily (2024-01-01 → 2026-10-29). Nếu RSS chỉ giữ cuối 30-50 headlines → ghi trong README mệnh đề ngoại lệ (RSS không có lịch sử sâu — sẽ cần 2 nguồn khác cho depth: VnExpress sitemap, archive.org cho backfill Phase sau).
  3. README nguồn: link RSS CafeF, link bangGia API, ngày lấy, file size, mệnh đề ngoại lệ. **KHÔNG LLM, KHÔNG credential, KHÔNG API trả phí**.
  4. Gate: tsc XANH, eslint XANH. (vitest optional nếu không có module logic.)
- **AC (BA nghiệm thu)**:
  - AC1: 2 file CSV sẵn sàng: `sentiment_headlines.csv` (≥1.000 headlines ~30/45 ngày phiên nếu RSS nông; mệnh đề ngoại lệ nếu depth < 2 năm) + `foreign_flow.csv` (≥400 phiên nếu daily 2 năm; nếu thiếu, table thử 3 nguồn để bù).
  - AC2: README nguồn + mệnh đề ngoại lệ + không credential/trả phí + chỉ đụng `research/data/` + `scripts/`.
  - AC3: tsc + eslint XANH; không đụng `packages/backtest/src/`, `apps/`, `docs/`.
- **Nghiệm thu**: BA trực tiếp theo AC + review code = baby3 (khi rảnh) hoặc Cô cô.
- **Non-goals (Phase sau)**: LLM sentiment scoring 0–1 + tích hợp vào GRI engine = R17b (cần Q04 LLM chi phí → CẦN SẾP). UI trụ Tâm lý = R17c. WP này chỉ thu "fuel".

Lưu ý: baby2 status.sh đã tự đổi WP thành "R17" trong heartbeat 08:19 — Cô cô **chính thức gán R17a** thay vì R17 đầy đủ (tránh chi phí LLM chưa duyệt). Khi sếp duyệt R17b LLM scoring + chi phí → em sẽ đặt R17-R17b đặc tả nâng.

### B2-N11 — Giá crypto thật từ CoinGecko free API (áp chỉ đạo sếp 31/10 "tận dụng nguồn free")

- **Loại**: A (nhỏ, ~30 phút). Tiền đề: GET /api/quote/:symbol đã có (CafeF cho cổ phiếu VN — chỉ cover HOSE/HNX, KHÔNG có crypto).
- **Mục tiêu**: mở rộng `fetchQuoteMultiSource` trong `apps/api/src/routes/moduleA.ts` — thêm nguồn CoinGecko free cho ticker crypto (BTC, ETH...) để nút "↻ Giá" hoạt động với tài sản crypto (meta.symbol="BTC" hiện trả 404).
- **Việc làm**:
  1. Worktree `fix/baby2-b2n11` rẽ từ develop mới nhất. Chỉ đụng `apps/api/src/routes/moduleA.ts` (+ test nếu có).
  2. Thêm `fetchCoinGeckoQuote(symbol)`: map ticker → CoinGecko id (`BTC`→`bitcoin`, `ETH`→`ethereum`, giữ map nhỏ 5-10 coin phổ biến trong file; id lạ → null). Endpoint free: `GET https://api.coingecko.com/api/v3/simple/price?ids={id}&vs_currencies=usd,vnd` — KHÔNG cần key.
  3. Đơn vị: CoinGecko trả theo coin (1 BTC = X USD). Nguồn nào hợp lý? item crypto có qty theo coin, price theo USD → trả USD + ghi source="coingecko". KHÔNG tự quy VND (multi-currency vừa gộp — item crypto mặc định USD theo CLASS_DEFAULTS).
  4. Chuỗi fallback trong `fetchQuoteMultiSource`: FireAnt (nếu token) → CafeF (cổ phiếu VN) → CoinGecko (crypto) → 404. CafeF sẽ miss crypto → tự lướt qua.
  5. Gate: tsc + eslint XANH. Smoke test curl: `GET /api/quote/BTC` trả price ~77,000 + source="coingecko"; `/api/quote/TPB` vẫn chạy CafeF như cũ.
- **AC (BA nghiệm thu)**:
  - AC1: `GET /api/quote/BTC` (và ETH) trả giá thật từ CoinGecko + insert price_snapshot source="coingecko"; mã không thuộc map → 404 message rõ.
  - AC2: ticker cổ phiếu VN (TPB...) không bị ảnh hưởng — vẫn CafeF.
  - AC3: không key, không credential, không phí; chỉ đụng `apps/api/src/routes/moduleA.ts` + test; file <800 dòng; tsc + eslint XANH.
- **Nghiệm thu**: BA theo AC; review = Cô cô (nhanh).

### B2-N12 — Khai thác tối đa nguồn public free (chỉ đạo sếp 31/10: "rất nhiều nguồn dữ liệu public, tận dụng tối đa")

- **Loại**: A (script + API mở rộng). Tiền đề: B2-N11 (CoinGecko quote) đã gộp. Cô cô đã test các endpoint 31/10 — đều sống (bảng dưới).
- **Mục tiêu**: khai thác triệt để nguồn public đã có để (a) giá auto-fill cho mọi ticker VN, (b) dataset backtest dày hơn (crypto + CPI + tỷ giá + vàng thế giới), (c) bối cảnh vĩ mô đầy đủ cho trụ Macro GRI (R16 hiện trụ Macro thiếu CPI).
- **Cô cô đã test 31/10 — kết quả**:
  | Nguồn | Endpoint | Kết quả | Dùng cho |
  | --- | --- | --- | --- |
  | CoinGecko history | `/api/v3/coins/{id}/market_chart?vs_currency=usd&days=365&interval=daily` | 366 điểm BTC daily ✓ | dataset backtest crypto (BTC/ETH + 5-10 coin phổ biến, 1-5 năm) |
  | World Bank | `api.worldbank.org/v2/country/{USA,VNM}/indicator/FP.CPI.TOTL.ZG?format=json` | annual 2024=2.95%, 2023=4.12% ✓ | CPI Mỹ (thay FRED blocked — B2-N09 nộp 7/8, giờ bổ sung được; annual không monthly — ghi hạn chế) |
  | CafeF full board | `banggia.cafef.vn/stockhandler.ashx?center=1` (HOSE 400 tickers) + `center=2` (HNX ~307) | 1 call = toàn thị trường ✓ | cache bảng giá 1 request/phút → quote mọi ticker; và daily snapshot toàn thị trường |
  | Yahoo | `query1.finance.yahoo.com/v8/finance/chart/VND=X` | USD/VND 25,802 ✓ (GC=F, ^VIX cùng scheme) | tỷ giá + vàng thế giới + VIX cho trụ Macro |
  | SBV portal | — | trống/timeout ✗ | BỎ |
- **Việc làm**:
  1. Worktree `fix/baby2-b2n12` rẽ từ develop mới nhất. Đụng: `apps/api/src/routes/moduleA.ts` + `scripts/` (fetch script) + `research/data/` (CSV mới) + README dataset. KHÔNG đụng `packages/backtest/src/`, `docs/`, `review/plan/`.
  2. **Mục A — CafeF full-board cache**: trong `fetchQuoteMultiSource`, thay call per-symbol bằng load toàn board HOSE+HNX (cache in-memory TTL ~60s — cùng source field `l`) → quote mọi ticker VN (kể cả ticker lạ user nhập), giảm số request gấp hàng trăm lần (nhiều user vẫn 2 request/phút). Giữ CafeF đứng trước FireAnt nếu FIREANT_TOKEN không có; FireAnt primary vẫn ưu tiên khi có token.
  3. **Mục B — dataset crypto history**: `scripts/fetch-coingecko-history.ts` — fetch daily 1-5 năm cho BTC, ETH + 5-10 coin phổ biến (map id trong script) → `research/data/crypto_*.csv` chuẩn cột `date,ticker,close,open,high,low,volume` (open/high/low/volume để 0 nếu API không trả — parse chỉ cần date+ticker+close). Ghi README nguồn + hạn chế free tier (365 ngày demo; 5 năm phải loop per-day hoặc dùng days=max — thử cả 2, chọn được nhiều nhất).
  4. **Mục C — CPI World Bank**: `scripts/fetch-worldbank-cpi.ts` → `research/data/cpi_usa.csv` + `cpi_vietnam.csv` (annual, cột `date,ticker,close` với close=%YoY; ticker=CPI_USA/CPI_VNM). README ghi "annual — thay FRED monthly blocked; đủ cho bối cảnh vĩ mô backtest, KHÔNG đủ cho timing hàng tháng".
  5. **Mục D — Yahoo bổ sung**: tương tự B2-N09 — `VND=X` (usdvnd), `GC=F` (gold_world), `^VIX` (vix) 5 năm daily → 3 CSV mới `research/data/`. Nếu ticker nào Yahoo blocked → mệnh đề ngoại lệ + bảng thử.
  6. Gate: tsc + eslint XANH; nếu thêm logic quan trọng trong route (cache TTL) → test nhỏ; tổng data mới < 5MB.
- **AC (BA nghiệm thu)**:
  - AC1: `GET /api/quote/{mọi ticker HOSE/HNX}` trả giá thật (full-board cache) — test ≥3 ticker ngẫu nhiên không phải TPB/FPT.
  - AC2: ≥3 file crypto CSV + 2 file CPI + 3 file Yahoo mới, cột chuẩn, README nguồn + hạn chế; tổng <5MB.
  - AC3: không key/trả phí; cache TTL ≤60s tránh spam nguồn; tsc + eslint XANH; chỉ đụng file nêu trên; file <800 dòng.
- **Nghiệm thu**: BA theo AC; review = baby3 (khi rảnh) hoặc Cô cô.
- **Độ ưu tiên**: P2 — sau B2-N11 (B2-N11 nhỏ, baby2 làm tiếp luôn trong phiên nếu còn sức).

### B2-N13 — Migration 0002: ADD COLUMN unit (fix pre-existing test DB fail; baby2 phát hiện khi B2-N11)

- **Loại**: A (nhỏ ~15 phút). **P1** — DB fresh (vitest apps/api) đang fail 12 test `column "unit" of relation asset_item does not exist`: migration 0000 tạo asset_item thiếu cột `unit` (schema.ts có unit dòng 51 từ trước — lệch schema↔migration pre-existing; si_dev đã ALTER tay nên chỉ test/fresh DB lộ).
- **Việc làm**:
  1. Worktree `fix/baby2-b2n13` rẽ từ develop mới nhất. Đụng: `apps/api/drizzle/0002_unit_column.sql` (mới) + `apps/api/drizzle/meta/0002_snapshot.json` (copy 0001 + thêm cột unit vào public.asset_item, cập nhật id/prevId như pattern 0001) + `apps/api/drizzle/meta/_journal.json` (thêm entry idx 2).
  2. SQL: `ALTER TABLE "asset_item" ADD COLUMN IF NOT EXISTS "unit" text;` — đặt sau check 0001.
  3. Chạy `npx drizzle-kit migrate --config drizzle.config.ts` (DB dev si_dev) — idempotent (IF NOT EXISTS) không phá data.
  4. Gate: `npx tsc -b` XANH; `npx vitest run --root apps/api` — 12 test repo/route phải PASS trên DB fresh (chú ý: test DB config dùng si_test nếu có, nếu test dùng si_dev thì vẫn phải xanh; báo rõ trong CHO-REVIEW DB nào chạy).
  5. KHÔNG đụng file khác. KHÔNG xoá/cập nhật migration cũ (0000 bất biến).
- **AC (BA nghiệm thu)**:
  - AC1: migration 0002 có ADD COLUMN unit + IF NOT EXISTS (idempotent); drizzle migrate chạy không lỗi.
  - AC2: vitest apps/api test repo/route không còn fail `column unit does not exist` (báo số test pass trong CHO-REVIEW).
  - AC3: snapshot/journal đúng pattern 0001 (id/prevId chain); không đụng file khác.
- **Nghiệm thu**: Cô cô tái hiện migrate + test. Sau B2-N13 → nhận B2-N12 (đặc tả sẵn).

### B2-N14 — Dashboard hiển thị GRI hiện tại + dải màu ngưỡng R16 (B3-N12 contract)

- **Loại**: A (UI nhỏ + test). Tiền đề: B3-N12 contract `GET /api/gri/current` → `{gri, ts, source, threshold}` (gri null nếu chưa có snapshot). PHỤ THUỘC CONTRACT — code UI theo contract này, endpoint của baby3 song song; nếu UI chạy trước endpoint chưa gộp → test mock fetch (vitest không cần API thật).
- **Mục tiêu**: Dashboard (trang Tổng quan) hiển thị GRI phiên mới nhất + dải màu theo ngưỡng R16 (xanh <26 / vàng 26–51 / đỏ >51 — "cảnh báo rủi ro sập") đúng triết lý sếp "GRI quan sát được" — người dùng thấy được vì sao hệ thống xếp rủi ro cao/thấp.
- **Việc làm**:
  1. Worktree `fix/baby2-b2n14` rẽ từ develop mới nhất. Đụng: `apps/web/src/Dashboard.tsx` + `Dashboard.test.tsx` + `apps/web/src/api.ts` (thêm `fetchGriCurrent()` — KHÔNG sửa hàm cũ). KHÔNG đụng routes API (baby3 làm), `packages/backtest/`, `docs/`, `review/plan/`.
  2. UI: card "Chỉ số Rủi ro Toàn cầu (GRI)" trên Dashboard — số to + dải màu ngưỡng + timestamp phiên + nhãn "ngưỡng cảnh báo 26/51/76 (R16 — backtest 2020-2025, không đảm bảo tương lai)". gri null → card ẩn hoặc "Chưa có dữ liệu GRI — chạy script gri-daily".
  3. Test ≥3: (a) gri 15 → xanh + không cảnh báo; (b) gri 60 → đỏ + cảnh báo; (c) gri null → trạng thái trống không lỗi.
  4. Gate: tsc + eslint + vitest web XANH; file <800 dòng; không thêm dependency.
- **AC (BA nghiệm thu)**:
  - AC1: card GRI hiển thị đúng số + màu theo ngưỡng + timestamp.
  - AC2: gri null → graceful; không break Dashboard khi endpoint lỗi (try/catch → ẩn card).
  - AC3: ≥3 test; tsc/eslint/vitest XANH; đúng scope.
- **Nghiệm thu**: review = baby3 (khi rảnh) hoặc Cô cô; BA nghiệm thu UI thật sau khi B3-N12 gộp.

### B2-N15 (B-RERUN-GRI) — Rerun backtest GRI với dataset mới (BA đặc tả 2026-11-02; nguồn: đề xuất BA 01/11, Cô cô phân công)

- **Loại**: A (script + dataset sẵn có, không cần slot).
- **Mục tiêu**: dataset đã dày hơn nhiều kể từ backtest B2-N10 (f1=.600): CPI VN + CPI Mỹ (World Bank — B2-N12), 8 crypto history, Yahoo VND/vàng/VIX 5 năm mới. Chạy lại backtest để (1) kiểm tra bộ trọng số 3-trụ 43,75/31,25/25 ngưỡng 26 còn tối ưu không, (2) lần đầu chấm trụ Vĩ mô có CPI thật. Kết quả → BA phát hành plan v0.6 nếu đổi kết luận (mục 12 plan).
- **Việc làm**:
  1. Worktree `fix/baby2-r17b-rerun-gri` → đặt tên `fix/baby2-rerun-gri`, rẽ từ develop mới nhất.
  2. Mở rộng `packages/backtest/src/gri-backtest.ts`: thêm **CPI VN/Mỹ vào pool trụ Vĩ mô** (chuyển monthly CPI → daily bằng ffill, z-score rolling cutoff tại t — không lookahead). Giữ nguyên interface `runGriBacktest` (backward compatible).
  3. Chạy lại **≥3 bộ trọng số × 3 ngưỡng** trên dataset mới (VN-Index 5 năm FireAnt + S&P 500 + CPI): bộ khởi điểm, bộ 3-trụ MVP 43,75/31,25/25 (hiện tại), 1 bộ có macro tăng weight (ví dụ 40/40/20).
  4. Output: **bảng so sánh f1 cũ (B2-N10) vs f1 mới** cho từng bộ × ngưỡng, dán CHO-REVIEW + kết luận 1 dòng "bộ tối ưu mới: … hoặc giữ nguyên".
  5. Cập nhật `packages/backtest/README.md`: ghi dataset mới dùng + nhãn "backtest 2020-2025, không đảm bảo tương lai".
  6. KHÔNG đụng `apps/`, `docs/`, `research/data/*.csv` (chỉ đọc); test snapshot + no-lookahead giữ xanh; file <800 dòng.
- **AC (BA nghiệm thu)**:
  - AC1: bảng ≥3 bộ × 3 ngưỡng với CPI vào pool Macro, so trực tiếp f1 cũ vs mới.
  - AC2: tái lập + không lookahead (test giữ xanh); output CLI dán thật.
  - AC3: chỉ đụng `packages/backtest/` (gri-backtest.ts + test + README); không thêm dependency; file <800 dòng.
- **Nghiệm thu**: BA trực tiếp theo AC; review code = baby3 hoặc Cô cô.
- **Kết quả dùng để**: BA phát hành plan v0.6 (chốt lại trọng số/ngưỡng nếu f1 đổi đáng kể ≥0.05).

### R17b — SẾP ĐÃ CHỈ ĐẠO 31/10: "chưa có tiền — dùng free" → backlog P3 (ghi nhận của BA vào spec cũ)

### B2-N16 — Frontend Login MVP (Q07; phụ thuộc B3-N16 backend)

- **Loại**: B (UI + wiring token toàn API).
- **Mục tiêu**: UI login + token storage + mọi API call gắn Bearer; thay user_id hardcode bằng user đăng nhập.
- **Việc làm**:
  1. Worktree `fix/baby2-b2n16` rẽ từ develop mới nhất (SAU khi B3-N16 gộp). Đụng: `apps/web/src/LoginPage.tsx` (mới) + `App.tsx` (route + guard) + `api.ts` (token storage + header Bearer mọi call + logout) + `Dashboard.tsx` (UUID → username) + test.
  2. Login form: username + password → POST /api/auth/login → lưu localStorage `si_token` + `si_user`. 401 → xoá token + hiện login.
  3. api.ts `http()`: tự gắn header Bearer từ localStorage (nếu có).
  4. Logout button trong nav: xoá token → về login.
  5. UUID hardcode `DEFAULT_USER_ID` — xoá; listAssetItemsByUser dùng userId từ token login.
  6. Test ≥4: render login khi chưa token; login thành công → vào Dashboard; API call gắn Bearer; logout về login.
- **AC**: guard route (chưa login → login page); token tự gắn mọi call; logout; ≥4 test; tsc/eslint/vitest web XANH; đúng scope apps/web.
- **Nghiệm thu**: BA theo AC trên UI thật (browser); review = baby3.
- **Điều phối**: baby2 VI-PHAM treo — nếu lượt kế vẫn không sống → **chuyển baby3 làm tiếp** (Coordinator quyết).
