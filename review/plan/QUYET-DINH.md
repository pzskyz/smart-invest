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
- **Quyết định**: ĐANG THẢO LUẬN
- **Ai quyết**: BA + Manager đồng thuận; nếu BA tán thành trong lượt tới → ĐÃ QUYẾT (BA+Manager).
- **Lý do & giả định**: giả định khách hàng dùng web-first, tiếng Việt; chưa xét mobile.
- **Ảnh hưởng**: WP code đầu tiên; gate trong cron prompt baby2/baby3 (đang là template Rust/Java — cần sửa khi chốt).
