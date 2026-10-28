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
