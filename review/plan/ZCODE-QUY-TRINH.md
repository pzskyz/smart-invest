# ZCODE-QUY-TRINH — luật cứng và đặc tả WP (smart-invest)

Quy tắc đọc/ghi:

- Mục 0 là **luật cứng**; chỉ sếp mới được cho sửa.
- Mỗi WP có một mục `### <ID>` (N01, N02…). Ghi chú/nhật ký mới luôn **nối vào cuối file**, không sửa hay xen giữa phần cũ — nhờ vậy lệnh `sed -n '/^### <ID>/,$p'` nào cũng thấy đặc tả + toàn bộ ghi chú sau nó.
- Worker chỉ sửa dòng của mình trong `QUEUE.md`/`MACHINE-SLOTS.md`/`TEAM-BOARD-2026-10.md`; file này chỉ được nối cuối.

## 0. Luật cứng

- **0.6 — Worktree riêng:** chỉ làm trong worktree riêng. Không làm trong thư mục chính, không checkout nhánh khác ở thư mục chính.
- **0.7 — Commit trước khi hỏi:** công việc dở cũng phải commit; cấm `stash`.
- **0.8 — Không che kết quả:** không skip test, không thêm `allow`/disable/suppress chỉ để tắt cảnh báo.
- **0.9 — Báo thật:** chỉ được báo CHỜ VERIFY/CHỜ REVIEW khi đã chạy thật và dán output thật.
- **0.10 — Postgres:** code đụng Postgres thì bắt buộc test Postgres trên DB test riêng; xóa DB sau khi xong.
- **0.11 — Gate xanh:** gate phải xanh trên nhánh đã gộp develop; dán đúng dòng kết quả thật.
- **0.12 — Không `SELECT *` ra ngoài.**
- **0.13 — Slot:** build nặng/harness/chaos/soak/đo chỉ dựng khi có dòng ĐƯỢC trong `MACHINE-SLOTS.md`.
- **0.14 — File lớn:** không nhồi file lớn; worker không commit `file-size-baseline.json`; file mới dưới ngưỡng 800 dòng.
- **0.15 — Tự chạy gate:** người làm tự chạy gate (xin slot nếu cần); Manager không chạy lại trừ khi nghi ngờ.
- **0.16 — Review:** giao worker đang rảnh, không phải tác giả; chỉ gộp develop khi có `REVIEW <tên>: ĐẠT`.
- **0.17 — Tự nhận việc:** worker rảnh tự nhận mục trong `QUEUE.md` hoặc VIỆC MỞ dưới đây (ghi tên, commit develop), hoặc ghi "XIN VIỆC".
- **0.18 — Không kill:** không ai được dừng/kill ứng dụng, phiên hay tiến trình của worker khác; job sai slot thì ghi nhận (lệnh, PID, worktree, trạng thái slot) và báo sếp.
- **0.19 — R trước WP:** WP chỉ được lập từ yêu cầu R ở trạng thái DUYỆT trong `YEU-CAU-NGHIEP-VU.md` (việc phụ kỹ thuật: Manager lập trực tiếp, ghi rõ "KHÔNG CẦN R — lý do").
- **0.20 — BA nghiệm thu:** WP có tác động nghiệp vụ/UI chỉ gọi là HOÀN THÀNH sau khi BA nghiệm thu theo từng AC và ghi `BA NGHIỆM THU (Nxx): ĐẠT`; WP thuần kỹ thuật ghi "KHÔNG CẦN BA" trong đặc tả.

## VIỆC MỞ

- (điền việc nhỏ đang chờ người nhận — ai nhận thì ghi tên cạnh mục rồi commit develop)
