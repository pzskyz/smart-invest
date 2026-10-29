# Nhật ký giám sát tiến độ — smart-invest

Tài liệu này do **cron giám sát 15 phút** cập nhật, song song với [research-log.md](research-log.md) (cron nghiên cứu hằng ngày) và [product-plan.md](product-plan.md).

Quy tắc ghi:

- **Chỉ ghi entry mới khi có thay đổi đáng kể** so với entry trước (file mới/sửa, WP mới, DONE mới, vi phạm, chặn). Không có gì mới → không ghi, chỉ báo trong phản hồi của lượt chạy.
- Chỉ nối cuối file, không sửa entry cũ.
- Không đụng `docs/product-plan.md` và `docs/research-log.md` (thuộc automation nghiên cứu hằng ngày).

## Template entry (monitor cron làm theo đúng khung này)

```
## [YYYY-MM-DD HH:MM] — <tóm tắt 1 dòng>

**Thay đổi chính**
- ...

**Tiến độ / trạng thái**
- ...

**Cần sếp chú ý**
- ... (hoặc "không có")
```

---

## 2026-10-29 03:22 — Khởi tạo giám sát tiến độ

**Thay đổi chính**
- Tạo khung giám sát này; cron giám sát 15 phút bắt đầu vận hành.

**Tiến độ / trạng thái**
- `docs/`: đã có product-plan.md v0.1 + research-log.md (seed khảo sát đối thủ 2026-10-28).
- Khung điều phối `review/plan/` chưa có WP nào; repo chưa init git.
- Cron nghiên cứu đối thủ hằng ngày (08:00, id `automation-94d01e12`) đã tạo, chưa chạy lượt nào.

**Cần sếp chú ý**
- Không có.

## 2026-10-29 03:38 — Lượt kiểm đầu sau seed: 2 WP nghiệm thu ĐẠT, stack chốt, 2 WP mới đang chạy

**Thay đổi chính**
- Repo đã init git trên nhánh `develop`: 8 commit, mới nhất `aeaaf72`; docs (plan + research-log) đã được đưa vào git.
- Plan lên v0.2 sau soát BA; chốt stack (Q02): monorepo npm — web Vite+React+TS, api Fastify+TS, shared zod; Postgres/Drizzle vào WP sau.
- HOÀN THÀNH + gộp: B2-N01 (baby2 — deep-dive Investify, `660cde8`), B3-N02 (baby3 — POC nguồn giá 6 loại dữ liệu, `fd1fc12`); BA nghiệm thu ĐẠT cả hai.
- ĐANG LÀM (giao 03:31): B2-N02 baby2 (monorepo + scaffold web/api — worktree đã thấy apps/api, apps/web, packages/shared), B3-N03 baby3 (khảo sát 5 sản phẩm VN kiểm chứng differentiator).
- CHỜ NHẬN: WP R04 (mô hình dữ liệu lõi Module A, P0) — chờ B2-N02 gộp.
- research-log.md có entry mới đúng template từ B2-N01 (Investify).

**Tiến độ / trạng thái**
- Phase 0/MVP đang chạy đúng lộ trình plan: scaffold (R03) + kiểm chứng differentiator (R06); 4 nhánh worker (fix/baby2-*, fix/baby3-*) hoạt động.
- Rủi ro ghi nhận từ POC: R-G1 vàng SJC chưa có nguồn máy (MVP dùng XAU proxy + nhập tay), R-G2 chưa có nguồn bank-rate (cần trước module tiền gửi), R-G3 endpoint không chính thức chưa chứng minh license (khớp mục 8 plan).
- Không vi phạm (sổ VI-PHAM trống), không ai xin slot máy, heartbeat 2 worker bình thường.

**Cần sếp chú ý**
- Duyệt/veto Q02 (stack) + Q03 khi rảnh — Cô cô đang quyết theo ủy quyền Q01, sếp giữ quyền phủ.
- Phần B (nghiên cứu đối thủ hằng ngày) bỏ qua lượt này: 03:38 < 08:00, sẽ tự chạy ở lượt đầu sau 08:00.

## 2026-10-29 04:48 — B3-N03 gộp (differentiator xác nhận, plan v0.3); B2-N02 chờ review

**Thay đổi chính**
- B3-N03 (baby3) nộp 03:39, BA nghiệm thu ĐẠT, gộp `952b033`: khảo sát 6 sản phẩm VN — kết luận **0/6 sản phẩm có đủ 4 trụ** → differentiator giữ nguyên; phát hiện Misa = MoneyKeeper đếm trùng → plan v0.3 (mục 1 + mục 10 gộp). Commit `cae835f` + gieo R07.
- B2-N02 (baby2) đã nộp — head `7a78812`, heartbeat 04:48:50 "chờ review B2-N02, đã post XIN-VIEC" (snapshot QUEUE còn ghi ĐANG LÀM, cập nhật chậm hơn status).
- B3-N04 (dataset lịch sử backtest GRI, R07) giao baby3 03:42, đang làm.

**Tiến độ / trạng thái**
- Phase 0/MVP: R01–R07 đều đã có kết quả hoặc đang chạy; WP R04 (mô hình dữ liệu lõi Module A, P0) vẫn bị chặn bởi B2-N02 chưa được review/gộp.
- Không vi phạm (sổ VI-PHAM trống), không ai xin slot máy.

**Cần sếp chú ý**
- B2-N02 đang chờ review `7a78812` — review xong mới mở khóa được R04 (việc P0 tiếp theo).
- baby3 heartbeat cuối 03:55 (>45 phút, WP B3-N04 đang làm) — theo dõi, không tự xử lý.
- Q02 + Q03 vẫn chờ sếp duyệt/veto (chưa thấy phản hồi trong nhật ký).
- Phần B (nghiên cứu hằng ngày) bỏ qua lượt này: 04:48 < 08:00.

## 2026-10-29 05:48 — Cả B2-N02 (scaffold) + B3-N04 (dataset GRI) gộp develop; R04 mở khóa

**Thay đổi chính**
- B2-N02 (baby2) gộp `5831be1` lúc 05:46: monorepo + scaffold thật trên develop — apps/api Fastify (GET /health), apps/web Vite+React+Tailwind, packages/shared; gate tái hiện xanh (install/tsc/vitest 5/lint/build). WP R04 (mô hình dữ liệu Module A) hết bị chặn.
- B3-N04 (baby3) gộp `69997ab` lúc 05:48: dataset lịch sử backtest GRI — 5 chuỗi CSV trong `research/data/` (vn30, vnindex, vix, gold_gc, usdvnd) + README nguồn; nghiệm thu ĐẠT với mệnh đề ngoại lệ AC1 (CafeF ghim ~248 phiên cho chỉ số, đã ghi rõ). Góp phần hóa giải rủi ro R2 (độ chính xác GRI) trong plan.
- baby2 được cấp slot (04:55, ĐƯỢC — luật 0.13): dựng container dev riêng `si-postgres` (Postgres 16-alpine, cổng 5533, volume riêng, không đụng hạ tầng có sẵn) phục vụ R04/B2-N03.
- Cả 2 worker vừa rảnh sau merge (heartbeat 05:46/05:47 viết ngay trước khi gộp — không phải treo); QUEUE/TEAM-BOARD snapshot chưa kịp cập nhật 2 merge (lag ~2 phút trong chu kỳ Cô cô).

**Tiến độ / trạng thái**
- Phase 0/MVP: R01–R07 tất cả đã HOÀN THÀNH; code đầu tiên (scaffold) đã lên develop xanh gate; dữ liệu backtest GRI sẵn sàng cho WP mô hình chấm điểm.
- Không vi phạm; sổ VI-PHAM trống; slot si-postgres cấp đúng quy trình.

**Cần sếp chú ý**
- Đặc tả R04/B2-N03 đang theo quy trình "sau khi B2-N02 gộp" — đã đủ điều kiện; slot Postgres đã ĐƯỢC.
- Q02 + Q03 vẫn chờ sếp duyệt/veto.
- Phần B (nghiên cứu hằng ngày) bỏ qua lượt này: 05:48 < 08:00.

## 2026-10-29 06:44 — Giao B2-N03 + B3-N05; sự cố điều phối 66' đã khắc phục; vi phạm heartbeat lần 1

**Thay đổi chính**
- Gộp điều phối `79d1bb2` + nhật ký `b1f5709`: gieo R08, giao **B2-N03** (baby2, R04 — data model + container si-postgres slot ĐƯỢC + đổi default API sang **port 3001**) và **B3-N05** (baby3, R08 — VN-Index/VN30 ≥3 năm để vá hụt dataset: VIX/USD-VND/vàng đã có ~3,8 năm nhưng VN-Index/VN30 chỉ 1 năm).
- Sự cố điều phối của Cô cô (04:57): baby2 nộp B2-N02 lúc 03:42 rơi khe giữa 2 lượt quét → chờ 66 phút; đã tái hiện gate và gộp `5831be1` đúng quy trình. Phát hiện phụ: cổng 3000 IPv6 bị dịch vụ khác chiếm.
- **baby3 vi phạm heartbeat lần 1** (im lặng ~70 phút, commit `65f8591` mà không báo board) — đã nhắc bằng YEU-CAU-SUA; lần 2 sẽ vào sổ VI-PHAM.
- WP R09 (Module A CRUD API + UI nhập A1+A2, P0) chờ đặc tả sau B2-N03. Worktree/nhánh cũ đã dọn sạch.

**Tiến độ / trạng thái**
- baby3 đang hoạt động (heartbeat 06:11 — 33 phút trước): xác nhận api-finfo VNDirect sống nhưng không có index, đang soi bundle SSI iBoard tìm API chart thật cho R08.
- baby2 heartbeat 05:51: shell tạm lỗi (spawn /bin/zsh ENOENT ×3), heartbeat ghi tay, đã đọc xong đặc tả B2-N03, chờ shell sống lại — >45 phút chưa có heartbeat mới.
- Không vi phạm mới ngoài trên; sổ VI-PHAM vẫn trống (vi phạm lần 1 chưa vào sổ).

**Cần sếp chú ý**
- Theo dõi baby2 kẹt shell >45 phút — nếu lượt kiểm 10' của Cô cô không thấy nhúc nhích thì cần can thiệp; không tự xử lý.
- Q02 + Q03 vẫn chờ sếp duyệt/veto.
- Phần B (nghiên cứu hằng ngày) bỏ qua lượt này: 06:44 < 08:00.

## 2026-10-29 07:08 — baby2 hồi phục shell, bắt đầu B2-N03; baby3 tìm ra nguồn proxy VN-Index

**Thay đổi chính**
- baby2: shell sống lại lúc 06:46 — bắt đầu B2-N03 ngay: dựng worktree `b2n03` rẽ từ develop mới nhất, đổi port 3001, Drizzle + si-postgres (slot ĐƯỢC). Đóng cờ "theo dõi treo" từ entry 06:44.
- Nhật ký lượt kiểm 06:47 của Cô cô gộp thành commit `9a2c24d` (heartbeat lần 1 của baby2, đã hỗ trợ fallback).
- baby3 (heartbeat 07:05): Yahoo ETF proxy **E1VFVN30.VN hoạt động** cho VN-Index ≥3 năm; đang thử Yahoo symbol-search tìm index ticker + dò DNSE/TCBS.

**Tiến độ / trạng thái**
- B2-N03 (P0 — data model) vào việc đúng slot quy trình; B3-N05 có hướng nguồn khả thi đầu tiên; chưa có merge mới; không vi phạm mới; sổ VI-PHAM trống.

**Cần sếp chú ý**
- Q02 + Q03 vẫn chờ sếp duyệt/veto.
- Phần B (nghiên cứu hằng ngày) bỏ qua lượt này: 07:08 < 08:00.
