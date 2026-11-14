# B3-N36 — CHO-REVIEW — Option nguồn "Template điền tay" trong wizard (I2 phần 2)

Worker: baby3 · Ngày: 2026-11-14
Commit code: **ef36696** trên nhánh `fix/baby3-b3n36` (rẽ từ develop `26dfdc4`)
2 file apps/web: `ImportWizard.tsx` (402 dòng) + `ImportWizard.test.tsx` (292 dòng) — 183+/7−.

## Nội dung (đối chiếu đặc tả `review/plan/baby3-QUY-TRINH.md ### B3-N36`)

1. ImportWizard thêm option nguồn "Template điền tay" (`source='template'`) — khi chọn:
   hiển thị khối sample `TEMPLATE_SAMPLE` cho user copy điền + nút "Điền mẫu thử".
2. Flow preview/commit dùng nguyên — chỉ đổi giá trị `source` gửi API (`template`).

## AC

- **AC1** option template chọn được + sample hiển thị:
  `SOURCES` + `{ id: "template", label: "Template điền tay" }` → select 4 options.
  Khi chọn: khối `data-testid="template-sample"` hiển thị `TEMPLATE_SAMPLE` (header
  `Ngày,Loại,Mã,Số lượng,Giá,Phí` + 3 dòng ví dụ mua/bán/cổ tức) + hướng dẫn quy ước
  (Loại mua/bán/cổ tức/phí; ngày dd/mm/yyyy; cổ tức/phí điền giá vào cột Giá; TSV
  từ spreadsheet dán giữ nguyên cũng ăn) + nút `btn-fill-sample` đổ sample vào textarea.
  Label/placeholder textarea đổi theo nguồn.
- **AC2** flow preview/commit nguyên vẹn: toàn bộ bước 2 (bảng tx, errors, assumptions
  meta) và bước 3 (group + commit) dùng lại nguyên vẹn — fetch body gửi đúng
  `source='template'` (test khẳng định cả preview lẫn commit) + `groupId` từ API nhóm.
- **AC3** test: +3 test mới trong `ImportWizard.test.tsx` (describe "nguồn Template
  điền tay (B3-N36)") — (1) sample hiển thị khớp shape TEMPLATE_CSV + placeholder +
  điền mẫu thử; (2) preview body source='template' + assumptions "CẦN XÁC MINH" +
  bảng buy/sell/dividend; (3) flow nguyên vẹn preview→commit body source='template'
  + groupId=10. Cộng test `source-selection` cũ cập nhật 3→4 options. Helper
  `callBody` bóc request body từ `fetchFn.mock.calls` (runtime fetch(url, init) ghi
  đủ cặp args dù signature mock chỉ khai url).
- **AC4** gate XANH + scope apps/web (xem dưới).

## Nguồn sample — đối chiếu shape thật (đặc tả cho hardcode "khớp hằng số")

`TEMPLATE_SAMPLE` hardcode trong ImportWizard **khớp hằng số TEMPLATE_CSV** của
`packages/backtest/src/import-parser.ts` (B3-N35, hàm số dòng 223-229) — cùng header
và cùng 3 dòng ví dụ. apps/web KHÔNG thêm dep `@smart-invest/backtest` để tránh kéo
cả engine backtest vào bundle web (web deps hiện chỉ `@smart-invest/shared`). Test 1
khẳng định sample chứa đúng header + 3 dòng chuẩn của hằng số engine.

## Gate (loại A — test lọc module web; chạy trong worktree b3n36)

| Lệnh | Kết quả |
| --- | --- |
| `npm run build -w @smart-invest/shared` | tsc -b OK (dist mới cho worktree) |
| `npm test -w @smart-invest/web` | **58/58 XANH** (9 file; ImportWizard 8/8) |
| `npx tsc -b` (root worktree) | XANH, exit 0 |
| `npx eslint apps/web/src` | XANH, 0 problems |
| `npm run build -w @smart-invest/web` | vite build OK (397.84 kB JS) |
| `wc -l` | 402 + 292 < 800 dòng |
| scope | đúng apps/web (2 file) |

KHÔNG đụng apps/api / packages (engine template B3-N35 đã gộp — API import tự ăn
nguồn `template` qua SUPPORTED_SOURCES validate sẵn có).
