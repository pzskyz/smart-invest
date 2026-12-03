# si-J5a — Hồ sơ nhà đầu tư + API "Phân bổ của TÔI" (2026-12-03)

Nhánh feat/j5a-investor-profile, rebase trên develop 4e9ccc1 (drizzle-orm 0.45.4) · chưa push · người làm: si-worker@smart-invest

## Thay đổi
| Phần | Nội dung |
|---|---|
| Migration | `apps/api/drizzle/0004_investor_profile.sql` + `meta/0004_snapshot.json` + journal. Sinh bằng drizzle-kit 0.31.11 từ schema.ts. Chỉ thêm file mới; 0000–0003 không đổi. |
| Schema | `investor_profile` (user_id PK/FK app_user ON DELETE CASCADE, answers jsonb, band_id, score, constraints text[], gri_tilt_enabled default true, created_at, updated_at) và `investor_profile_history` (id, user_id, answers jsonb NULL, band_id NULL, changed_at, action CHECK 'upsert'/'delete'). |
| Repo | `getInvestorProfile`, `upsertInvestorProfile` (upsert + history cùng transaction), `deleteInvestorProfile` (xoá thật + history 'delete' với answers = NULL và band_id = NULL cùng transaction). |
| Routes | `apps/api/src/routes/investor-profile.ts`: GET /api/investor-profile/questions, GET/PUT/DELETE /api/investor-profile, GET /api/my-allocation. Scope theo `authUserId` từ token, không nhận userId từ query/body; thiếu token → 401. |
| Shared | `InvestorProfileUpsertSchema` (strict), `InvestorProfileResponseSchema`, `MyAllocationResponseSchema` trong packages/shared. |
| Engine | Dùng lại `scoreProfile`/`INVESTOR_QUESTIONS` (J1), `runTemplateBacktests`/`ALLOCATION_TEMPLATES`/`J2_*` (J2), `runGriTilt`/`GRI_TILT_RULES` (J3), `readGriSnapshot` + `griBand` (L4). Không viết lại logic. |
| buildApp | Thêm tham số tuỳ chọn `deps.investorProfile` (tiêm GRI/giá khi test); gọi không tham số vẫn như cũ. |

## Hai điểm cần reviewer lưu ý
1. **Journal `when` của 0004 = 1798233600002** (> 0003 = 1798233600001), KHÔNG dùng timestamp thật do drizzle-kit sinh (1796289380397). Lý do: migrator của drizzle chỉ áp migration có `when` lớn hơn migration đã áp gần nhất; 0003 đang mang mốc năm 2027 nên mốc thật sẽ khiến **0004 bị BỎ QUA im lặng trên mọi DB đã có 0003 (kể cả si_dev)**. Đã kiểm: migrate DB trống áp đủ 0000–0004, 2 bảng mới có mặt.
2. drizzle-kit sinh kèm 1 câu `ALTER TABLE asset_item ALTER COLUMN unit DROP DEFAULT` (lệch snapshot cũ, không liên quan J5a, no-op trên DB hiện tại). Mình đã **bỏ câu này** khỏi 0004 và ghi chú đầu file.

## Hành vi API
- PUT: answers phải đủ 10 câu, không câu lạ, mỗi option phải có thật; constraints bổ sung phải thuộc tập ràng buộc của bảng hỏi; body `.strict()` (field thừa → 400). Ràng buộc lưu = hợp(ràng buộc suy ra từ đáp án, ràng buộc bổ sung). Chấm bằng `scoreProfile`.
- DELETE: xoá thật dòng; history 'delete' không có answers lẫn band; xoá lần 2 → 404.
- my-allocation: chưa có hồ sơ → 404 kèm `hint`. Có: profile, template J2 (dải %, trọng số, metrics CAGR/biến động/sụt giảm tối đa/Sharpe/recoveryDays, perClass, giai đoạn, `assumptions`/`limitations`/`pastLabel` từ J2_GIA_DINH/J2_GIOI_HAN/J2_PAST_LABEL), tilt J3 (enabled/applied, GRI value/date/stale/band, trọng số trước-sau, `adjustments` mỗi dòng có lý do, backtest có/không nghiêng), lớp bị loại, `why` (12 dòng giải thích từng nhóm con số), disclaimer.
- GRI stale hoặc không có dữ liệu → KHÔNG nghiêng (đúng guard L2/J3); công tắc `griTiltEnabled=false` → không nghiêng.
- Dữ liệu giá nạp CHỈ 5 file J2 (vnindex, sp500, gold_gc, usdvnd, btc_usd). Nạp cả thư mục bằng `loadCsvDir(dir)` sẽ để `crypto_btc.csv` (cùng ticker BTC, chỉ vài phiên cuối) đè `btc_usd.csv` → backtest 2020 lỗi "Không có giá hợp lệ cho crypto" (mình dính đúng lỗi này lần đầu, đã sửa).

## Test (vitest, DB test duy nhất qua `uniqueTestDbName`)
`apps/api/src/routes/investor-profile.test.ts` — 13 test: 401 không token cả 5 route · questions · 404 chưa có hồ sơ (+hint) · validate 7 trường hợp → 400 và không lưu gì · PUT chấm đúng (30 điểm → Cân bằng, khớp schema) · upsert lần 2 chỉ 1 hồ sơ + 2 dòng history + ràng buộc suy ra/bổ sung · scope user khác đọc/xoá → 404, hồ sơ A còn nguyên · DELETE xoá thật + history 'delete' answers NULL + xoá lần 2 → 404 · GRI cao (80) có nghiêng, mỗi điều chỉnh có lý do, tổng = 100, cổ phiếu VN giảm · tắt tilt thì không nghiêng · GRI thấp / stale / thiếu dữ liệu không nghiêng · "không crypto" loại lớp crypto · deny-list (tên mã/quỹ/sản phẩm như bộ test J1–J3 + không có từ mua/bán/khuyến nghị đứng riêng; chạy cho cả 3 bậc 1/3/5 khi GRI cao).
Deny-list áp cho response my-allocation. `/questions` trả nguyên văn bảng hỏi J1 nên vẫn có nhãn đáp án "Mua thêm vì rẻ hơn" (đó là mô tả hành vi người dùng, không phải khuyến nghị) và GET profile chỉ trả id đáp án.

## Gate (bản đã rebase lên 4e9ccc1, sau `npm ci`)
| Gate | Kết quả |
|---|---|
| typecheck / lint / build | exit 0 |
| backtest | 150/150 |
| shared | 8/8 |
| api | 126/126 (113 cũ + 13 mới) |
| web | 78/78 |
| Tổng | 362/362 |
| DB rác sau test (si_test%) | không còn |

## Smoke thật (không dùng app cổng 3001)
Cổng 3001 lúc chạy không có tiến trình trả lời, và leader yêu cầu không migrate si_dev trước review. Nên mình dựng **API riêng cổng 3002 trên DB tạm `si_smoke_j5a_*`** (tạo → drizzle migrate 0000–0004 → user tạm với mật khẩu ngẫu nhiên, không in ra → chạy server thật `tsx src/server.ts` → login → gọi API → tắt server → DROP DB). Không đọc/dùng `admin-credentials`, không đụng si_dev.
| Bước | Kết quả |
|---|---|
| GET my-allocation khi chưa hồ sơ | 404 |
| PUT hồ sơ mẫu (mọi câu chọn đáp án thứ 3) | 200, Cân bằng, 30 điểm |
| GET my-allocation | 200: template "Sinh lời ổn định"; trọng số tiền gửi 46,34 / vàng 14,63 / cổ phiếu VN 21,95 / cổ phiếu Mỹ 14,63 / crypto 2,44; CAGR 13,12%, biến động 5,61%, sụt giảm tối đa 12,47%, Sharpe 1,01, hồi phục 77 phiên; 12 dòng why |
| GRI thật lúc chạy | 60,49 (Nguy cơ cao) ngày 2026-11-06, **stale** → `applied=false`, lý do guard L2 (đúng thiết kế) |
| DELETE rồi GET | `{"deleted":true}` rồi 404 |
| Dọn | DB tạm đã DROP, cổng 3002 đã đóng |
Lần chạy đầu bị nhiễu do 1 server mồ côi của lần thử trước còn giữ cổng 3002 (trỏ DB đã xoá); mình đã tắt tiến trình đó (chỉ pid do mình khởi tạo, không đụng tsx watch cổng 3001) và sửa script dọn theo cổng.

## Chưa làm / ngoài phạm vi
- Chưa migrate si_dev (theo yêu cầu; leader migrate khi gộp). Chưa có UI (J5b), chưa có gap analysis (J4).
- Nghiêng GRI chưa được chạy thật trên dữ liệu GRI "tươi": GRI thật đang stale (mới nhất 06/11) nên nhánh áp tilt chỉ được kiểm bằng test có tiêm GRI giả lập, không phải bằng smoke thật.
- Quan sát ngoài phạm vi (chưa kiểm, không sửa): các route khác gọi `loadCsvDir(dir)` cả thư mục (vd goal-plan) có thể dính cùng kiểu đè ticker BTC.
