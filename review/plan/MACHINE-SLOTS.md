# MACHINE-SLOTS — lịch máy

Quy tắc: build nặng/harness/chaos/soak/đo hiệu năng phải có dòng XIN SLOT và chờ "ĐƯỢC". Việc nhạy tải chạy **một mình**. Build nặng tối đa 2 chạy cùng lúc, không chồng lên việc nhạy tải. Dòng xin chỉ tính khi đã **commit lên develop**. Slot bị chiếm mà để trống quá 15–30 phút → Manager đổi thứ tự cho máy chạy tiếp.

| Giờ xin | Worker | Worktree | Việc | Loại (build/harness/chaos/soak/đo) | Trạng thái (XIN → ĐƯỢC → XONG) |
| --- | --- | --- | --- | --- | --- |
| 2026-10-29 04:55 | baby2 | .claude/worktrees/baby2-b2n03 | Dựng 1 container dev riêng cho dự án: `si-postgres` (Postgres 16-alpine, cổng 5533, password local không dùng mật khẩu thật, volume riêng) — **KHÔNG đụng container/stack có sẵn của sếp** | harness | ĐƯỢC (Cô cô cấp cùng lượt, phục vụ R04/B2-N03) |
