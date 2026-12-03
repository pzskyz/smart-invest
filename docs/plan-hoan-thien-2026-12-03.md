# Plan cải tiến & hoàn thiện smart-invest — 2026-12-03 (phil-si-leader, nháp chờ sếp duyệt)

## 1. Hiện trạng (đã xác minh)
- Monorepo npm: apps/web (React/Vite), apps/api (Fastify + drizzle/Postgres), packages/shared. ~450 commit, 77 WP đã gộp (Bộ F/G/H/I/L/N đóng; Bộ J engine J1–J3 + K0 đóng).
- Engine/backend khá đủ; phần **user-facing của Module C/D** (J4/J5, K1–K4) chưa có, đang chờ cổng pháp lý Q03(14).
- Tiến độ doc (progress-monitor) dừng ở 21/11; dataset được refresh 03/12 (GRI tới 01/12).
- Môi trường máy này: **chưa có node_modules** (tsc/vitest/eslint không chạy được), **si-postgres không chạy** (Docker có nhưng không có container si-*), đĩa 96%, **~/.config/smart-invest không tồn tại** (không FireAnt token / Telegram env) → VN-Index vẫn dừng 06/11 (gri_daily thiếu trụ VN).

## 2. Khoảng trống chính
1. Độ tin dữ liệu GRI: VN equity mù từ 06/11 (thiếu FireAnt token); cron chưa kích hoạt bền (launchd plist cho macOS, máy này là Linux); Telegram chưa có bot.
2. Hạ tầng vận hành: Docker/Postgres chết lặp lại, đĩa đầy, backup DB chưa lên lịch.
3. Module C chưa đến tay user: J4 (gap analysis), J5 (trang "Phân bổ của TÔI" + InvestorProfile lưu DB).
4. Module D chưa có: K1 kênh phù hợp, K2/K3/K4 (soi mã, lọc, watchlist).
5. Đủ điều kiện ra user thật: review pháp lý + NĐ 13/2023, 2FA/mã hoá at-rest, audit log (A7), xuất/xoá dữ liệu — chưa thấy trong schema (chỉ 6 bảng: class, group, item, transaction, price_snapshot, app_user).
6. Chất lượng code: file lớn (Assets.tsx 1063, Dashboard.tsx 776, gri.ts 453, moduleA.ts 425), web chưa có routing chuẩn (hash #/), chưa có CI, chưa có e2e.
7. Tài liệu: product-plan còn "v0.8" nói trong backlog, mục 1 ("chưa ai có 4 trụ") đã cần đính chính; phase thanh toán/analytics event table chưa làm.

## 3. Lộ trình đề xuất
**Giai đoạn 0 — Dựng lại nền (1–2 ngày, tôi + si-worker làm được ngay)**
- 0.1 npm ci; chạy typecheck/lint/test → baseline xanh/đỏ thật (báo cáo số).
- 0.2 Bật si-postgres + test:db; xác nhận migration 0000–0003.
- 0.3 CI (GitHub Actions: typecheck+lint+test+build) — repo đã có remote GitHub.
- 0.4 Cron GRI cho Linux (systemd timer/crontab thay launchd) + wrapper đã có; cần sếp: FIREANT_TOKEN, TELEGRAM_*.
- 0.5 Dọn đĩa/volume (cần sếp duyệt trước khi prune), kích hoạt backup-db.sh.

**Giai đoạn 1 — Hoàn thiện MVP lõi (1–2 tuần)**
- J4 gap analysis + J5 trang "Phân bổ của TÔI" + bảng investor_profile (migration 0004) — cần sếp duyệt pháp lý wording (deny-list đã có).
- Bảng audit_log + export/xoá dữ liệu (A7, mục 8 plan).
- Tách file lớn (Assets/Dashboard/gri.ts) + router web chuẩn; thêm smoke e2e (Playwright) cho luồng login → import → dashboard → GRI.
- Hiển thị GRI VN trụ đầy đủ khi có token; nhãn độ tươi đã có (L2).

**Giai đoạn 2 — Module D (2–3 tuần)**
- K1 "Kênh nào hợp với TÔI" (không tên sản phẩm) → K3 lọc VN30 theo hồ sơ → K2 soi mã (nguồn CafeF theo K0) → K4 watchlist + chuông.
- Giữ rào: cấm tín hiệu mua/bán, giá mục tiêu.

**Giai đoạn 3 — Sẵn sàng user thật**
- Review pháp lý Q03(14) + NĐ 13/2023; 2FA, quản lý session, mã hoá at-rest; privacy/telemetry opt-in.
- Event analytics (đo Retention W4), thanh toán Premium, email digest (cần sếp chi phí).
- Deploy staging (Docker compose api+web+postgres) + monitor/alert.

## 4. Việc cần sếp quyết
1. Cấp FIREANT_TOKEN + bot Telegram. 2. Duyệt prune volume Docker & bật AutoStart. 3. Duyệt J4/J5 + K1–K4 (pháp lý). 4. Chốt deploy target (self-host Linux? cloud?). 5. Cập nhật plan lên v0.9 (đính chính mục 1 & 4.2).

## Cập nhật 03/12 tối — tiến độ

| Việc | Trạng thái | Commit |
|---|---|---|
| K3 lọc VN30 theo hồ sơ (`#/stock-screen`) | Xong; trang đổi theo khẩu vị (Bảo thủ/Thận trọng/0 mã trong ngưỡng → thu gọn) | `0f9084d`, `8437527` |
| Nghiên cứu chỉ báo + danh mục theo khẩu vị | Xong — `docs/research-chi-bao-va-danh-muc-theo-khau-vi-2026-12-03.md` | `968dad8` |
| Sửa J3: nghiêng GRI kẹp vào dải bậc; hồ sơ mới mặc định TẮT nghiêng | Xong (13/20 tổ hợp từng ra ngoài dải) | `170467e` |
| 3 chỉ báo bối cảnh (VIX > 25, VN-Index < MA200, USD/VND +2%/6 tháng) | Hiển thị + xem trước trong `#/my-allocation`; **chưa áp** vào phân bổ | (commit này) |

**Còn lại (theo thứ tự):**
1. ~~Công tắc "áp chỉ báo bối cảnh"~~ — XONG 03/12 tối (cột `context_tilt_enabled`, migration 0006, mặc định tắt; bật → J4 so với `previewWeights`).
2. ~~Thời hạn làm trần bậc~~ — XONG 03/12 tối (`HORIZON_BAND_CAP` trong scoreProfile; hồ sơ cũ áp khi lưu lại).
3. ~~Nhắc cân bằng lại~~ — XONG 03/12 tối (chuông F4: lớp lệch dải > 5 điểm % + 14 ngày đầu mỗi quý).
4. ~~K2 xem chi tiết 1 mã~~ — XONG 03/12 tối (`#/stock/<MÃ>`: dữ kiện có nguồn + ngày, vị thế, diễn giải theo hồ sơ, tin có nhắc mã). Chưa: vị thế gián tiếp qua ETF, "nếu tỷ trọng lên X%". ~~K4 danh sách theo dõi + chuông~~ — XONG 03/12 tối (`#/watchlist`, bảng watchlist_item — migration 0007, tối đa 30 mã, nhật ký luận điểm, chuông khi giá 1 phiên ≥ ngưỡng hoặc tin có nhắc mã trong 3 ngày; có trong export + audit).
5. Thu hẹp dải Bảo thủ (góc rủi ro cao sụt 5,3% > ngưỡng 5%).

**Nợ kiểm thử (dồn sang 04/12 theo chỉ đạo build/test tối thiểu):** commit chỉ báo bối cảnh mới chạy tsc (backtest/api/web) + smoke API trên dev server; CHƯA có unit test cho `context-indicators.ts`, chưa chạy full gate + e2e. Migration 0006 viết tay (chưa có `drizzle/meta/0006_snapshot.json` — lần `drizzle-kit generate` sau cần kiểm diff). ~~Nợ test 03/12~~ — TRẢ 04/12: full gate xanh (build, typecheck, lint, test 253+8+201+160, e2e 1); thêm test chỉ báo bối cảnh, K2/K4 (API + trang), cờ context; snapshot drizzle 0007 sinh lại (generate báo không còn khác). Còn lại (cũ): (API giữ cờ khi PUT không gửi, J4 dùng previewWeights).
