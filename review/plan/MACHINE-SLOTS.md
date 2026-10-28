# MACHINE-SLOTS — lịch máy

Quy tắc: build nặng/harness/chaos/soak/đo hiệu năng phải có dòng XIN SLOT và chờ "ĐƯỢC". Việc nhạy tải chạy **một mình**. Build nặng tối đa 2 chạy cùng lúc, không chồng lên việc nhạy tải. Dòng xin chỉ tính khi đã **commit lên develop**. Slot bị chiếm mà để trống quá 15–30 phút → Manager đổi thứ tự cho máy chạy tiếp.

| Giờ xin | Worker | Worktree | Việc | Loại (build/harness/chaos/soak/đo) | Trạng thái (XIN → ĐƯỢC → XONG) |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
