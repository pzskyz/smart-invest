# si-P0-gri-data-integrity (2026-12-03)

Nhánh fix/gri-data-integrity từ develop a2a84b7 · chưa push · người làm: si-worker@smart-invest
Không đụng `research/data/*` (thay đổi do cron trong working tree giữ nguyên, không commit).

## Nguyên nhân gốc
- **A.** `stress-test.test.ts` backup rồi GHI ĐÈ `research/data/gri_daily.csv` thật bằng fixture, khôi phục từ `.bak` ở afterAll. Hai lượt chạy song song: lượt sau backup chính fixture của lượt trước → file thật thành fixture.
- **B.** `readGriRows` đọc theo vị trí cột: không đọc `sentiment_component`, chỉ nhận `inputs_*` dạng ngày (CPI lưu 'YYYY' bị bỏ); `runGriDaily` ghi lại file từ các dòng đã parse nên làm RƠI `sentiment_component` và `inputs_macro` của mọi dòng cũ, kéo theo `readGriSnapshot` không thấy `inputs_macro` năm nên logic stale CPI (L2b) không chạy trên dữ liệu thật.

## Sửa
| # | Thay đổi |
|---|---|
| 1 | `registerStressTestRoutes(app, db, {dataDir})`, `registerPortfolioSummaryRoutes(..., {dataDir})`, `registerGriRoutes` (đã có `dataDir`; `/api/gri/history` giờ cũng dùng nó), investor-profile (`deps.dataDir` cho giá + GRI). `buildApp(db, {dataDir})` truyền xuống tất cả. Route chỉ ĐỌC dataDir. |
| 1 | `stress-test.test.ts`: dùng `mkdtemp` + fixture `gri_daily.csv` + bản SAO `vnindex.csv` (đọc nguồn thật), `buildApp(db,{dataDir: tmp})`, xoá thư mục tạm ở afterAll. Hết backup/restore. |
| 1 | Hàng rào `apps/api/src/no-real-data-writes.test.ts`: quét mọi `*.test.ts(x)` trong apps/packages/scripts; file nào có thao tác ghi/xoá/đổi tên thì phải dùng `mkdtemp/tmpdir` và không được nhắm `research/data` làm đích ghi. |
| 2 | `readGriTable`/`readGriRows` (export) parse THEO HEADER: `sentiment_component` số (rỗng → undefined), `inputs_*` nhận 'YYYY-MM-DD' hoặc 'YYYY', chịu thứ tự cột đảo và cột lạ. |
| 2 | `runGriDaily` ghi lại dòng cũ bằng **ô nguyên văn theo tên cột** (không parse rồi in lại): header = cột file cũ (đúng thứ tự, kể cả cột lạ) + cột chuẩn còn thiếu mà dòng mới có giá trị; không bao giờ bỏ cột. Dòng cùng date vẫn được thay (idempotent). |
| 3 | `writeFileAtomic` (file tạm cùng thư mục + `rename`, lỗi thì dọn tạm rồi ném); `runGriDaily` dùng nó. |

## Rà toàn repo: test có thao tác ghi file
Quét `grep -lE "writeFile|writeFileSync|rmSync|copyFileSync|fs.rm\(|renameSync|unlink"` trên mọi `*.test.ts(x)` đang track:
| File | Ghi vào đâu | Trạng thái |
|---|---|---|
| `apps/api/src/routes/stress-test.test.ts` | **research/data thật** (gri_daily.csv + .bak) | **ĐÃ SỬA** → thư mục tạm |
| `gri-stale.test.ts` | `mkdtempSync` | an toàn |
| `gri-sentiment.test.ts` | tmp (mkdtemp) | an toàn |
| `gri-parity.test.ts` | `mkdtempSync` (daily/bt) | an toàn |
| `gri.test.ts` | `emptyDir` tạm; `runGriDaily(undefined, tmp/gri_daily.csv)` chỉ ĐỌC dữ liệu thật, GHI vào tmp | an toàn |
| `gri-integrity.test.ts` (mới) | tmp | an toàn |
Không có test nào ở packages/, web, scripts ghi file. Hàng rào tĩnh ở trên bắt lại cả loại lỗi này về sau.

## Kiểm chứng "test thật sự bắt được lỗi" (mutation)
- Đặt bản `stress-test.test.ts` CŨ (từ develop) vào cây → hàng rào **FAIL** đúng file đó (chỉ đọc nguồn, không chạy bản cũ nên không đụng dữ liệu thật). Đã xoá.
- Chạy bộ test round-trip/stale với `gri.ts` CŨ (từ develop) → 3 test **FAIL**: mất dòng `2024-01-02,40.100,10.50,12.250,0.50,2023-12-29,2022,2023-12-30`, cột lạ bị rơi, `stalePillars` rỗng thay vì có "macro". Đã xoá tệp tạm.

## Bằng chứng yêu cầu (4)
**Hai lượt `npm test -w apps/api` SONG SONG** (lệch 0,3 s):
| | sha1 `research/data/gri_daily.csv` |
|---|---|
| trước | 5191c69e45d525f1056ace74a588905e983c5700 |
| sau 2 lượt song song | 5191c69e45d525f1056ace74a588905e983c5700 (**giống hệt**) |
Cả hai lượt exit 0, mỗi lượt 22 file / 138 test pass; không có `.bak`/file tạm trong research/data; không còn DB `si_test%`.

**Round-trip trên BẢN SAO file thật** (file thật 8 cột, 9 dòng; `runGriDaily(dataDirThật→đọc, bảnSao→ghi)`):
| Kiểm | Kết quả |
|---|---|
| header | giữ nguyên, 8 cột |
| số dòng | 9 → 9 (dòng date 2026-12-03 được thay, không nhân đôi) |
| dòng cũ khác date không giữ nguyên byte | **0 dòng** |
| dòng 2026-12-01 | `2026-12-01,36.72506332543101,15.58,8.64,0.5232,2026-11-06,2024,2026-12-02` — còn `0.5232` và `2024` (đúng 2 giá trị bị rơi hôm nay) |
| sha1 file thật sau thử | không đổi (chỉ ghi vào bản sao tạm) |

## Gate (toàn repo)
typecheck / lint / build exit 0 · backtest 154 · shared 8 · api 138 (126 + 12 mới) · web 99 = **399/399**.
Test mới: `gri-integrity.test.ts` (10: header 8 cột/đảo cột/4 cột, stale CPI năm, round-trip 8 cột byte-identical, idempotent, 4 cột + cột lạ, atomic ×3) và `no-real-data-writes.test.ts` (2).

## Chưa làm / lưu ý
- `GET /api/gri/current` có cache module 5 phút không phân theo dataDir (chỉ ảnh hưởng test dùng nhiều dataDir trong 1 tiến trình; chưa gặp, không sửa).
- `stress-test.ts` vẫn đọc `gri_daily.csv` theo vị trí cột 2–3 (market/macro, 4 cột đầu luôn cố định) — không bị lỗi B; chưa đổi sang header.
- Chưa động tới cron/wrapper và dữ liệu thật; việc kiểm lại số liệu Telegram đã gửi sai là của leader.
