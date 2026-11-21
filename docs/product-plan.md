# SMART INVEST — Kế hoạch Sản phẩm (Product Plan)

| | |
|---|---|
| Phiên bản | v0.7 — sếp duyệt đưa toàn bộ đề xuất (N1–N7 + Bộ F/G/H/I) vào plan: đăng ký đầy đủ ở mục 15, lộ trình bổ sung dưới mục 7; chuyển Cô cô đánh giá & xếp WP. Nhật ký ở mục 14 |
| Ngày | 2026-10-29 |
| Trạng thái | Baseline làm việc — duyệt theo ủy quyền Q01/Q03 (`review/plan/QUYET-DINH.md`); sếp giữ quyền phủ |
| Cơ chế cập nhật | Cron nghiên cứu hằng ngày nối đề xuất vào **mục 13**; nhật ký đầy đủ ở [research-log.md](research-log.md). Quy tắc: **chỉ nối, không sửa nội dung cũ** (giữ vết lịch sử như khung `review/plan/`). |

## 1. Tóm tắt

**Smart Invest** là nền tảng quản lý gia sản & trợ lý đầu tư cá nhân với 4 trụ cột:

1. **Quản lý tài sản toàn-dịa** — ghi nhận, nhóm, theo dõi MỌI loại tài sản (ngân hàng, chứng khoán, quỹ, crypto, vàng, bất động sản, xe, bảo hiểm, nợ…) trong một nguồn sự thật duy nhất, có định giá tự động và lịch sử tài sản ròng.
2. **Điểm rủi ro toàn cầu quan sát được (GRI — Global Risk Index)** — hợp nhất tin tức thị trường, vĩ mô và địa chính trị thành thang điểm 0–100, trong đó **mỗi điểm số đều giải thích được**: bấm vào là thấy yếu tố đầu vào, trọng số, xu hướng và nguồn.
3. **Đề xuất cá nhân hoá** — dựa trên kỳ vọng riêng của từng người (lợi suất mục tiêu, mức sụt giảm chấp nhận, thời hạn, thanh khoản, ràng buộc) kết hợp GRI hiện tại → gợi ý phân bổ và hành động cụ thể.
4. **Khám phá & phân tích sâu** — tìm kiếm kênh đầu tư phù hợp, screener và báo cáo deep-dive từng sản phẩm/mã cổ phiếu.

**Điểm khác biệt:** đối thủ hiện có hoặc chỉ theo dõi tài sản (Kubera, Monarch), hoặc chỉ phân tích chứng khoán (FireAnt, SSI iBoard), hoặc chỉ gợi ý phân bổ. Theo khảo sát công khai ngày 2026-10-29 trên 6 sản phẩm VN phổ biến (kiểm chứng B3-N03 — `research-log.md`), **chưa thấy sản phẩm nào kết hợp cả 4 trụ**, đặc biệt không ai có điểm rủi ro toàn cầu "quan sát được" (B: 0/6) gắn với danh mục của chính người dùng.

## 2. Vấn đề & cơ hội

Vấn đề của người dùng:

- Tài sản nằm rải rác: nhiều ngân hàng, nhiều app chứng khoán, vàng/bất động sản/crypto không có nơi nào gộp lại → không biết **tổng tài sản ròng** và nó biến động thế nào theo thời gian.
- Tin tức thị trường và địa chính trị quá nhiều, nhưng không ai chuyển hoá thành câu hỏi "điều này ảnh hưởng thế nào đến **túi tiền của tôi**, và tôi nên làm gì bây giờ?"
- Người mới không biết bắt đầu đầu tư vào đâu với mức chấp nhận rủi ro của mình; người có kinh nghiệm thiếu công cụ đối chiếu danh mục thực tế với mục tiêu ban đầu.

Cơ hội:

- Wealthtech AI đang lên xu hướng; ETF/quỹ mở và đầu tư ra nước ngoài của người Việt tăng trưởng.
- GRI là tính năng "dễ kể chuyện" (dễ marketing) nhưng khó copy (cần pipeline dữ liệu + mô hình chấm điểm) → hào phòng cạnh tranh.

## 3. Người dùng mục tiêu (Personas)

| Persona | Chân dung | Nỗi đau chính | Tính năng đón đầu |
|---|---|---|---|
| P1 — Đầu tư bán chuyên | 28–45, có danh mục CK/crypto/vàng, soi số liệu hằng tuần | Không có nơi gộp; cảnh báo rủi ro phân tán | A (tracking tự động), B (GRI + alert), D (deep-dive, screener) |
| P2 — Quản gia sản gia đình | 35–55, tài sản đa dạng gồm BĐS, cho vay, bảo hiểm | Không thấy bức tranh tổng; chia sẻ thông tin cho người thân khó | A (hộ gia đình, tài sản phi thanh khoản), C (kế hoạch dài hạn) |
| P3 — Người mới | 22–30, ít vốn, sợ mất tiền | Không biết bắt đầu từ đâu, sợ chọn sai | C (questionnaire + template an toàn), D (kênh phù hợp với tôi) |

## 4. Phạm vi tính năng

### 4.1 Module A — Quản lý tài sản (Asset Registry & Tracking)

Mục tiêu: **một nguồn sự thật** cho toàn bộ tài sản và nợ của cá nhân/hộ gia đình.

- **A1 — Cấu trúc phân cấp:** Loại tài sản (asset class chuẩn) → Nhóm (group, người dùng tự tạo, ví dụ "Đất nền Long An") → Khoản mục (item). Class chuẩn: Tiền mặt/tiết kiệm · Chứng khoán (cổ phiếu, trái phiếu, chứng chỉ quỹ/ETF) · Crypto · Vàng/kim khí quý · Bất động sản · Phương tiện · Bảo hiểm · Khoản cho vay/phải thu · Nợ phải trả (thẻ, vay) · Khác.
- **A2 — Nhập liệu:** form nhanh + template + import CSV/Excel. Sau MVP: OCR sao kê/hoá đơn, kết nối nguồn dữ liệu bên thứ ba.
- **A3 — Định giá:** tự động hằng ngày cho tài sản thanh khoản (giá cổ phiếu VN, NAV quỹ, giá vàng SJC/nhẫn trơn, giá crypto, tỷ giá); thủ công cho BĐS/tài sản khác kèm **nhắc định giá lại định kỳ**. Mọi snapshot ghi rõ nguồn.
- **A4 — Giao dịch & dòng tiền:** mua/bán/nạp/rút/lãi/cổ tức/thu nhập cho thuê → cost basis, lãi/lỗ thực hiện & chưa thực hiện, tỷ suất sinh lời (TWR/MWR).
- **A5 — Dashboard:** tài sản ròng theo thời gian, phân bổ theo class/nhóm/tiền tệ (sunburst), so với mục tiêu.
- **A6 — Đa tiền tệ, đa tài khoản, hộ gia đình** (phân quyền xem/sửa từng nhóm).
- **A7 — Xuất dữ liệu + audit log** mọi thao tác ghi.

### 4.2 Module B — Điểm rủi ro toàn cầu quan sát được (GRI)

Nguyên tắc thiết kế số 1: **không có hộp đen.** Mỗi điểm số lưu đầy đủ các yếu tố thành phần để UI drill-down từng lớp.

Thang **0–100** (0 = rất an toàn → 100 = khủng hoảng), 5 trụ cột:

| Trụ cột | Trọng số | Chỉ báo ví dụ | Nguồn dữ liệu | Tần suất |
|---|---|---|---|---|
| Thị trường | 35% | VIX; độ sâu drawdown VN-Index/S&P 500; spread trái phiếu DN; percentile định giá P/E; funding rate crypto | API thị trường (VN: FireAnt/SSI/CafeF; Global: Yahoo/Polygon; Crypto: CoinGecko) | Hằng ngày sau đóng cửa + intraday khi biến động lớn |
| Vĩ mô | 25% | CPI Mỹ/VN, lãi suất điều hành Fed/SBV, DXY, dầu thô, đường cong lợi suất | FRED, IMF, SBV, GSO | Hằng ngày |
| Địa chính trị | 20% | Sự kiện xung đột/bầu cử/áp thuế/cấm vận, chấm severity theo trọng số | GDELT/ACLED, RSS báo lớn, nguồn sự kiện có cấu trúc | Hằng ngày + **event-driven tức thời** khi sự kiện lớn |
| Tâm lý/tin tức | 10% | News sentiment tổng hợp (LLM scoring), Fear & Greed, dòng khối ngoại VN | RSS + LLM | Hằng ngày |
| Tín dụng/thanh khoản | 10% | SOFR–OIS spread, margin balance, thanh khoản HOSE | FRED, HOSE | Hằng ngày/tuần |

- **Overlay Việt Nam:** sub-score riêng cho VN (định giá VN-Index, khối ngoại, chính sách SBV, VND/USD) hiển thị song song GRI toàn cầu.
- **Quan sát được:** mỗi lần chấm lưu `RiskScoreSnapshot` gồm `factors[]` (tên, giá trị, z-score chuẩn hoá, trọng số, nguồn, timestamp) → UI hiển thị lớp từng trụ cột, sparkline 30/90/365 ngày, và log thay đổi tự sinh: *"GRI +6 hôm nay vì: xung đột Biển Đỏ (+4), VIX +3 điểm (+2)"*.
- **Thang mô tả người dùng:** 0–25 An toàn · 26–50 Cảnh giác · 51–75 Nguy cơ cao · 76–100 Khủng hoảng. Cảnh báo khi vượt ngưỡng **hoặc** bước nhảy Δ ≥ 10 điểm/24h, Δ ≥ 20 điểm/7 ngày *(ngưỡng khởi điểm, chờ hiệu chỉnh sau backtest — Q03)*.
- **Chuẩn hoá MVP 3 trụ (Q03):** trọng số 3 trụ còn lại chia lại lên đủ 100 (43,75/31,25/25); thang mô tả áp trên điểm đã chuẩn hoá; drill-down hiển thị cả điểm thô trên 80.
- **Nhãn bắt buộc:** mọi nơi hiển thị GRI ở MVP gắn "beta — mô hình tham khảo"; trọng số chốt từ backtest B2-N10 (`v0.5`) và **xác nhận lại sau B2-N15 (`v0.6`)**: **3-trụ MVP 43,75/31,25/25 ở ngưỡng 26** — khi bổ CPI VN/Mỹ vào pool trụ Vĩ mô (monthly, ffill về daily), f1 tăng **.600 → .750 (+.150)** trên cùng ground truth (VN-Index 5 năm, 5 đợt sụt giảm ≥10%/30 ngày thật) → **giữ nguyên bộ trọng số, pool Macro mở rộng**. Mệnh đề ngoại lệ: trụ Tâm lý/Địa chính trị/Tín dụng = 0 cho MVP, cập nhật khi R17 (sentiment) + R14-tích-hợp (địa chính trị) xong; VIX + CPI nằm trong pool Market/Macro. Cập nhật qua phiên bản plan mới (mục 12).
- **"Rủi ro của TÔI":** map GRI + sub-score lên danh mục thật (danh mục nhiều cổ phiếu → nhạy với trụ Thị trường; nhiều vàng → nhạy với DXY/lãi suất thật) — đây là câu trả lời cho "tin này ảnh hưởng gì đến túi tiền tôi?".

### 4.3 Module C — Đề xuất cá nhân hoá theo kỳ vọng

- **C1 — Hồ sơ nhà đầu tư (onboarding):** mục tiêu tài chính, thời hạn, lợi suất kỳ vọng, mức sụt giảm tối đa chấp nhận, nhu cầu thanh khoản, độ ổn định thu nhập, số tiền đầu tư định kỳ, kinh nghiệm, ràng buộc cá nhân (không crypto, không ngành X, ưu tiên ESG…).
- **C2 — Template phân bổ** theo 5 hồ sơ: Bảo thủ / Thận trọng / Cân bằng / Tăng trưởng / Chủ động — dải % cho từng asset class, **kèm kỳ vọng lợi suất và mức sụt giảm tối đa ước tính của chính template** (nhãn bắt buộc: "ước tính tham khảo, chưa backtest" — Q03).
- **C3 — Quy tắc điều chỉnh theo GRI** (mỗi quy tắc hiển thị lý do và tắt được): ví dụ GRI 51–75 → hạ dải cổ phiếu 5–10 điểm %, tăng vàng/tiền mặt; GRI ≥ 76 → cảnh báo phòng thủ + gợi ý danh mục phòng vệ.
- **C4 — Gap analysis & hành động:** so danh mục thực tế vs mục tiêu → đề xuất bước cụ thể ("cần tăng 4% quỹ trái phiếu ≈ 40 triệu"); gợi ý tái cân bằng khi lệch quá ngưỡng.
- **C5 — Mô phỏng kịch bản:** what-if trên danh mục thật (crash −30%, lạm phát 8%, VND mất giá…); Monte Carlo đơn giản cho xác suất đạt mục tiêu.
- **C6 — Minh bạch & tuân thủ:** mỗi đề xuất kèm mục "Vì sao" + disclaimer *"tham khảo, không phải tư vấn đầu tư"*; người dùng tự quyết và tự thực hiện giao dịch ngoài app.

### 4.4 Module D — Khám phá & phân tích sâu

- **D1 — Vũ trụ sản phẩm:** cổ phiếu VN (HOSE/HNX/UPCOM, ưu tiên nhóm thanh khoản cao VN30/LVN30) trước; sau đó quỹ mở/ETF, tiền gửi ngân hàng (so sánh lãi suất), trái phiếu, crypto, cổ phiếu US.
- **D2 — Screener:** lọc theo định giá, tăng trưởng, cổ tức, ngành, vốn hoá, beta, và filter đặc trưng **"phù hợp với hồ sơ của tôi"** (nối C1).
- **D3 — Báo cáo deep-dive từng mã:** tổng quan DN · tài chính 5 năm (P/E, P/B, ROE, ROIC, tăng trưởng DT/LNST, cơ cấu nợ) · định giá nhanh (P/E so ngành, DCF đơn giản) · kỹ thuật (xu hướng, MA, RSI) · tin tức liên quan · **rủi ro gắn với GRI** · so sánh đồng hạng · checklist thuận lợi/nguy cơ. Báo cáo do pipeline tự động sinh (dữ liệu + LLM tổng hợp có trích nguồn), gắn nhãn ngày cập nhật.
- **D4 — Watchlist + cảnh báo** giá/sự kiện/tin tức.
- **D5 — "Kênh nào phù hợp với tôi":** đề xuất loại kênh (tiết kiệm vs quỹ vs cổ phiếu vs vàng) theo hồ sơ kỳ vọng + GRI hiện tại, thay vì chỉ đưa danh mã.

### 4.5 Module E — Model Lab: backtest & mô phỏng phân bổ (thêm v0.4 theo chỉ đạo sếp)

Mục tiêu: người dùng **kiểm tra lịch sử** các mô hình phân bổ tài sản, đo **% lợi nhuận / % risk**, so hiệu quả giữa các mô hình, và xem **điều kiện để đạt mục tiêu** — trước khi tin một đề xuất nào đó.

- **E1 — Backtest engine:** chạy mô hình phân bổ (theo asset class, chu kỳ rebalance, phí cấu hình được) trên dataset lịch sử nội bộ → chuỗi giá trị danh mục + **CAGR (% lợi nhuận/năm)**, volatility, **max drawdown (% risk)**, Sharpe; so benchmark (VN30 ETF proxy, 60/40…). Cấm lookahead; hỗ trợ walk-forward (hiệu chỉnh quá khứ — chấm tương lai gần) để chống overfit.
- **E2 — Điều kiện đạt mục tiêu (goal-based):** nhập mục tiêu (số tiền cuối hoặc % lợi suất + thời hạn + % risk tối đa + đóng góp định kỳ) → dải phân bổ đề xuất + xác suất đạt (Monte Carlo bootstrap ≥1.000 kịch bản từ dữ liệu lịch sử, P10/P50/P90) + điều kiện cần (mức đóng góp, thời gian).
- **E3 — So sánh mô hình:** bảng đối đầu N mô hình cạnh benchmark trên cùng giai đoạn; đánh giá hiệu quả ổn định qua nhiều cửa sổ thời gian (không chỉ 1 khoảng đẹp).
- **E4 — "Dự đoán" = mô phỏng xác suất tương lai:** KHÔNG dự đoán giá. Sinh ≥1.000 kịch bản bootstrap từ phân phối lịch sử, điều biến theo GRI hiện tại (rủi ro cao → dải kết quả dẹt xuống) → dải P10/P50/P90 + xác suất đạt mục tiêu; nhãn bắt buộc "mô phỏng tham khảo, không phải dự đoán/cam kết". Mô hình ML forecast (nếu có) phải qua review pháp lý trước (mục 8).
- Phases: E1/E2 engine chạy sớm (Phase 0.5 — song song MVP core, dataset đã sẵn); E3/E4 + UI (R12) vào Phase 1.

## 5. Mô hình dữ liệu (phác thảo)

- `User`, `Household(members[])`
- `AssetClass`, `AssetGroup(user_id, name)`, `AssetItem(class, group_id, name, currency, valuation_mode[auto|manual], meta jsonb)`
- `Transaction(item_id, type, qty, price, fee, date, note)` — bao gồm loại `revaluation` cho định giá lại BĐS
- `PriceSnapshot(symbol, ts, price, source)` — partition theo tháng
- `Instrument(symbol, market, type, name, sector, meta)` và `InstrumentAnalysis(instrument_id, generated_at, fundamentals jsonb, technicals jsonb, summary, sources[])`
- `RiskFactorDefinition(key, pillar, weight, direction, source)`
- `RiskScoreSnapshot(scope[global|vn], score, pillars jsonb, factors jsonb, generated_at)` *(bỏ `asset_class` — chưa có tính năng dùng, Q03)*
- `InvestorProfile(user_id, horizon, target_return, max_drawdown, liquidity, income_stability, monthly_contribution, experience_level, constraints[], updated_at)` *(bổ sung 3 field để khớp C1 — Q03)*
- `AllocationTemplate(tier, bands jsonb, expected_return, est_max_drawdown)`
- `Recommendation(user_id, kind, payload jsonb, rationale, status[pending|accepted|dismissed], created_at)`
- `Alert(user_id, type, payload, read_at)`

## 6. Kiến trúc gợi ý

- **Client:** mobile-first (PWA hoặc Flutter/RN) + web dashboard.
- **Backend:** monolith modular (NestJS hoặc Go) + **worker tách riêng** cho job định giá, chấm điểm GRI, sinh báo cáo.
- **DB:** Postgres (bảng trên; `PriceSnapshot`/`RiskScoreSnapshot` partition theo tháng) + Redis cache giá.
- **Nguồn giá:** luôn có provider fallback; ghi nguồn vào từng snapshot ("quan sát được" áp dụng cả cho dữ liệu đầu vào).
- **AI/LLM:** tóm tắt tin tức, sentiment, sinh báo cáo deep-dive — mọi output bắt buộc kèm trích nguồn và validate theo schema.
- **Scheduler:** job hằng ngày (chấm điểm, cập nhật giá, sinh đề xuất) + listener event-driven cho GRI.

## 7. Lộ trình

| Phase | Thời gian | Phạm vi | Điều kiện hoàn thành |
|---|---|---|---|
| **0 — MVP** | 6–8 tuần | A1–A5 (nhập liệu + giá tự động cơ bản); B (GRI 3 trụ chính: Thị trường/Vĩ mô/Địa chính trị + drill-down); C1–C3 (questionnaire + template + quy tắc GRI); D3 tối giản (deep-dive cổ phiếu VN thanh khoản cao). **Tuần 1–2 bắt buộc: POC nguồn dữ liệu giá — exit: bảng nguồn (chi phí/license/độ ổn định) + ≥2 fallback; POC fail → chế độ nhập tay + nhắc định giá.** Phương án cắt khi trễ: cắt D3 tối giản → C3; giữ A1–A3 + GRI hiển thị + C1–C2 (Q03) | Người dùng mới thiết lập danh mục đầu tiên < 15 phút và nhìn thấy tổng tài sản + GRI + gợi ý phân bổ |
| **1** | Tháng 3–4 | D2 screener, D4 watchlist/alert, A6 hộ gia đình, import CSV, C5 mô phỏng kịch bản, đa tiền tệ đầy đủ, **"Rủi ro của TÔI" (stress test theo trụ cột), hạ tầng thanh toán + analytics nội bộ (event table — đo Retention W4 từ đây, Q03)**, **Model Lab: E3 so sánh mô hình + E4 mô phỏng xác suất + UI Lab (R12) — kéo sớm theo chỉ đạo sếp 2026-10-29 (v0.4)** | Retention 4 tuần ≥ 30% |
| **2** | Tháng 5–7 | Mở rộng D (quỹ/ETF/tiền gửi/US), GRI event-driven realtime, báo cáo PDF định kỳ | **Review pháp lý + NĐ 13/2023/NĐ-CP xong trước khi có user thật ngoài sếp**; Premium ra mắt |
| **3** | Tháng 8+ | AI copilot hội thoại ("tài sản của tôi có an toàn không?"), kết nối CTCK khi có API/licensed aggregator, kế hoạch kế thừa gia sản | — |

### Lộ trình bổ sung v0.7 (sếp duyệt 08/11 — đưa toàn bộ đề xuất vào plan; Cô cô đánh giá & xếp WP)

| Hạng | Nội dung | Phase |
|---|---|---|
| 1 | **F2 Telegram alert (N1)** — cron GRI đã sống, thêm check ngưỡng + webhook | Phase 0.5 — ngay |
| 2 | **F4 Notification center** + **G1 bảng mapping tài sản→factors** (BA soạn) | Phase 1 mở đầu |
| 3 | **G2 X-Ray chồng lấn + G3 stress test theo trụ** ("Rủi ro của TÔI" — hào phòng khó copy nhất) | Phase 1 |
| 4 | **I1–I3 Bộ I "Nhập liệu 1 ngày"** (mass-import CSV CTCK/Misa + template + wizard 3 bước — KPI thiết lập <15 phút) | Phase 1 |
| 5 | **H1 báo cáo thuế/cổ tức FIFO** — đón mùa khai thuế Q1 | Phase 1 (trước Q1) |
| 6 | **F3 weekly digest** (in-app trước; email → CẦN SẾP chi phí) | Phase 1 |
| 7 | **H2 so lãi suất sổ + H3 nhắc định giá lại** | Phase 2 |
| 8 | **N7 life-stage goals timeline** + community feed read-only (getquin-verified) | Phase 2 |
| Kèm | **Multi-currency normalize** (P0 độ tin — cộng ngang USD/VND hiện tại) + **fix seed-admin footgun** + **AUTH_DISABLED startup warning** — 3 WP nhỏ kỹ thuật | Phase 0.5 — ngay |

## 8. Bảo mật, riêng tư & tuân thủ

- Dữ liệu tài sản là dữ liệu nhạy cảm nhất của người dùng: mã hoá at rest (per-user key), TLS, 2FA, quản lý session thiết bị, audit log toàn bộ thao tác ghi.
- **Không lưu credential** ngân hàng/CTCK; kết nối chỉ qua aggregator được cấp phép hoặc do người dùng chủ động import.
- Pháp lý VN: định vị là **công cụ quản lý & tham khảo**, không thực hiện dịch vụ tư vấn đầu tư chứng khoán có thù lao → disclaimer bắt buộc ở mọi đề xuất; cần review pháp lý trước public launch; dữ liệu giá phải dùng nguồn có quyền sử dụng.
- Riêng tư: xuất/xoá dữ liệu mọi lúc, không bán dữ liệu người dùng, telemetry opt-in.

## 9. KPI & mô hình kinh doanh

- **North star:** số tài sản đang được định giá tự động mỗi người dùng hoạt động.
- KPI phụ: thời gian thiết lập danh mục đầu tiên, % user hoàn thành hồ sơ kỳ vọng (C1), CTR đề xuất, tỷ lệ mở alert.
- **Kinh doanh — freemium:** Free (nhập tay, 50 khoản mục, GRI hằng ngày, 1 hồ sơ) · Premium ~99–149k/tháng (không giới hạn, hộ gia đình, deep-dive & cảnh báo, mô phỏng) · dài hạn B2B2C qua CTCK/ngân hàng.

## 10. Đối thủ cần theo dõi (cron xoay vòng hằng ngày)

| Sản phẩm | Thị trường | Định vị | Điểm cần học |
|---|---|---|---|
| Kubera | Global | Theo dõi mọi loại tài sản kể cả crypto/BĐS | Trải nghiệm ghi nhận tài sản đa dạng (A) |
| Monarch Money | Global (Mỹ) | Budget + net worth, kết nối ngân hàng | Onboarding & đồng bộ tài khoản |
| Empower | Global (Mỹ) | Dashboard đầu tư miễn phí | Dashboard tài sản ròng & kế hoạch hưu trí |
| Quicken Simplifi, TrackWorth, Origin Financial | Global | Budget/net-worth, privacy-first | Định vị free tier, riêng tư |
| Portfolio Performance, Sharesight, getquin | Global | Portfolio tracking/analytics cho nhà đầu tư | Đo hiệu suất TWR/MWR, so benchmark |
| Delta, CoinStats | Global | Crypto portfolio | Theo dõi crypto & alert |
| Finhay | VN | Tài chính số cá nhân (tiết kiệm, quỹ) | Đơn giản hoá cho người mới (P3) |
| FireAnt | VN | Phân tích CK + cộng đồng | Deep-dive mã, community (D) |
| SSI iBoard | VN | Giao dịch + tài sản & hiệu suất | Quản lý tài sản trong app CTCK |
| TCBS, Investify, Finstock | VN | Phân tích/AI research/tín hiệu | AI research, tín hiệu |
| MISA MoneyKeeper *(v0.2 ghi nhầm thành 2 đối thủ "Misa" + "MoneyKeeper" — thực tế là 1 sản phẩm, B3-N03)* | VN | Quản lý thu chi cá nhân | Nhập liệu nhanh, phân loại chi tiêu (benchmark A2 cho P3) |

## 11. Rủi ro sản phẩm & câu hỏi mở

- **Nguồn giá VN** có phí/bị chặn → cần POC nguồn dữ liệu sớm nhất có thể (license FireAnt vs nguồn thay thế).
- **Độ chính xác GRI** → phải backtest trên 2–3 năm dữ liệu lịch sử để hiệu chỉnh trọng số trước khi tin dùng; luôn hiển thị "đây là mô hình tham khảo".
- **Rủi ro pháp lý** khi tính năng "đề xuất" bị coi là tư vấn đầu tư → chốt wording với pháp chế trước public launch.
- Câu hỏi mở: web-first hay app-native? Ngưỡng free 50 khoản mục hợp lý chưa? Tên thương hiệu và hệ màu?

## 12. Quy tắc bảo trì tài liệu này

- Cron nghiên cứu hằng ngày **chỉ nối vào cuối mục 13** và cuối `research-log.md`; không sửa các mục 1–12 (chỉ sếp/BA sửa khi ra phiên bản mới v0.x).
- Mỗi 2–4 tuần, BA/PM rà backlog mục 13, thăng hạng các đề xuất P0 vào lộ trình mục 7 và tăng phiên bản tài liệu.
- BA có quyền phát hành v0.x mỗi lần rà backlog hoặc khi backtest/GRI thay đổi kết luận; mỗi thay đổi ghi vào mục 14 (Q03).

## 13. Backlog động — cập nhật từ nghiên cứu

> Cron nối đề xuất mới vào **cuối mục này**, mỗi dòng một đề xuất: `- [YYYY-MM-DD] (P0|P1|P2) <đề xuất> — <nguồn/lý do>`. Không sửa/xoá dòng cũ.

- [2026-10-28] (P0) Ưu tiên GRI "quan sát được" làm tính năng flagship của MVP — khảo sát ban đầu xác nhận không đối thủ nào ở VN có điểm rủi ro địa chính trị/thế giới giải thích được — `research-log.md` 2026-10-28
- [2026-10-28] (P1) Học mô hình "theo dõi mọi thứ bạn sở hữu" của Kubera cho Module A (đang thiếu chuẩn tham chiếu cho tài sản phi truyền thống) — kubera.com
- [2026-10-28] (P2) Theo dõi Investify (AI research VN) — đối thủ trực tiếp gần nhất cho Module D, cần so sánh chi tiết trong 1–2 lượt nghiên cứu tới — investify.vn

## 14. Nhật ký phiên bản (append-only)

- **v0.6 (2026-11-04)** — sau rerun backtest B2-N15 (baby3 thay baby2 treo, gộp `21334ae`): bổ **CPI VN/Mỹ vào pool trụ Vĩ mô** (monthly ffill về daily, z-score không lookahead) → **f1 .600→.750 (+.150)** trên cùng ground truth; **giữ nguyên bộ trọng số 43,75/31,25/25 ngưỡng 26** (vẫn tối ưu). Kèm theo: B3-N13 (trang GRI drill-down `#/gri` + `/api/gri/history`) gộp `d5bf59e` — Module B UI flagship hoàn chỉnh trên develop. Sự cố điều phối: baby2 treo heartbeat 25h+ lần 2 (ghi sổ VI-PHAM 03/11), không kill (0.18); Coordinator nghi lỗi clock worker — kiểm tra trước khi đánh giá thêm.
- **v0.7 (2026-11-08)** — **sếp duyệt đưa toàn bộ đề xuất vào plan** ("đưa hết đề xuất lên và đề nghị cô cô manager đánh giá và đưa vào plan"): thêm **mục 15 — Đăng ký đề xuất tính năng** (tổng hợp N1–N7 + Bộ F/G/H/I + 3 fix nhỏ, trạng thái từng đề xuất); **lộ trình bổ sung dưới mục 7** (F2 ngay → G1-G3 → Bộ I → H1 đón Q1 → N7 Phase 2); chuyển **Cô cô đánh giá khả năng đáp ứng + xếp WP** theo đăng ký. Cron GRI F1 đã vận hành thật 07/11 (OK=3/4 nguồn, chờ FIREANT_TOKEN).

- **v0.5 (2026-10-29)** — sau backtest B2-N10 (R16, BA nghiệm thu ĐẠT `fe9fa40`): mục 4.2 chốt trọng số GRI chính thức **3-trụ MVP 43,75/31,25/25 ngưỡng 26** (f1=.600 cao nhất trong 4 bộ ứng viên × 3 ngưỡng trên VN-Index 5 năm FireAnt, 5 đợt sụt giảm ≥10%/30 ngày thật); đổi nhãn từ "chưa backtest" → "đã backtest, mô hình tham khảo"; mệnh đề ngoại lệ: trụ Tâm lý/Địa chính trị/Tín dụng = 0 cho MVP, cập nhật khi R17 + R14-tích-hợp-engine xong; VIX vào pool Market/Macro. R14-WP (timeline 38 sự kiện) đã gộp `9896f48` → trụ Địa chính trị giờ **có dữ liệu** nhưng chưa tích hợp engine (việc B3-N09/B2-N11 kế). Trụ Tâm lý cần R17.
- **v0.4 (2026-10-29)** — chỉ đạo trực tiếp của sếp ("nhiều tính năng dự đoán và kiểm tra lịch sử... các mô hình phân bố tài sản... % lợi nhuận, % risk... điều kiện đạt mục tiêu"): thêm **Module E — Model Lab** (mục 4.5: E1 backtest engine, E2 goal-based điều kiện đạt mục tiêu, E3 so sánh mô hình walk-forward, E4 mô phỏng xác suất — khung pháp lý "không dự đoán giá"); lộ trình Phase 1 thêm E3/E4/UI, engine E1/E2 chạy sớm Phase 0.5; tách yêu cầu R10–R13 (`YEU-CAU-NGHIEP-VU.md`).
- **v0.3 (2026-10-29)** — sau kiểm chứng B3-N03 (khảo sát 6 sản phẩm VN, evidence `research-log.md`): mục 1 đổi wording thành "theo khảo sát công khai 2026-10-29 trên 6 sản phẩm VN" (không khẳng định tuyệt đối); mục 10 gộp "Misa, MoneyKeeper" thành MISA MoneyKeeper (1 sản phẩm). Kết luận: 0/6 có đủ 4 trụ; trụ B = 0/6 — differentiator giữ nguyên.
- **v0.2 (2026-10-29)** — sau lượt soát QA B3-N01 (evidence `review/plan/evidence/`) và phản hồi 15 câu hỏi trong Q03 `review/plan/QUYET-DINH.md`: sửa wording khảo sát (mục 1, 13); gắn nhãn beta + quy tắc chuẩn hoá 3 trụ GRI (mục 4.2); nhãn "ước tính tham khảo" cho template (C2); bỏ `asset_class` và bổ 3 field `InvestorProfile` (mục 5); POC nguồn giá tuần 1–2 + phương án cắt trễ (mục 7); "Rủi ro của TÔI" + thanh toán + analytics nội bộ vào Phase 1; mốc review pháp lý/NĐ 13/2023 trước user thật (mục 7); sửa lỗi đánh máy (mục 10); BA có quyền phát hành v0.x (mục 12).
- **v0.1 (2026-10-28)** — bản đầu do BA soạn.
- [2026-10-30] (P1) Học Sharesight "automatic dividends & adjustments ở mọi gói + benchmarking ở Free tier" cho Module A4 (TWR/MWR) và Module D — sharesight.com/pricing 2026-10-30
- [2026-10-30] (P0) Đánh dấu TrackWorth "ngừng hoạt động 2026" (redirect sang andrewmelcher.com) + tách khỏi nhóm "Quicken Simplifi, TrackWorth, Origin Financial" ở mục 10 đợt rà kế — trackworth.com 2026-10-30
- [2026-10-30] (P2) Cân nhắc mức Premium tăng nhẹ 150-200k VND/tháng (~$6-8) nếu target người Việt đầu tư quốc tế (Sharesight Premium $31/tháng ~780k VND) — sharesight.com/pricing 2026-10-30
- [2026-10-30] (P1) Rà lại xu hướng wealthtech AI 2026 lượt nghiên cứu kế (Forbes/BI/Wealthfront bị chặn lượt này) — đặc biệt Monte Carlo portfolio + AI copilot hỏi tài sản; nếu đối thủ lớn đã có → chốt khác biệt GRI "quan sát được" mạnh hơn — research-log.md 2026-10-30
- [2026-10-31] (P1) Bổ sung TTWROR + IRR làm metric hiển thị Module A4 (chuẩn tên gọi ngành theo Portfolio Performance; engine B3-N07 đã có nền TWR/MWR) — portfolio-performance.info 2026-10-31
- [2026-10-31] (P2) Cân nhắc chế độ "local-only/privacy-first" sau MVP (Portfolio Performance chạy local XML thu hút người dùng chuyên nghiệp; khớp mục 8 đã cam kết xuất/xoá mọi lúc) — portfolio-performance.info 2026-10-31
- [2026-10-31] (P1) Phase 3 AI copilot phải gắn GRI "quan sát được" làm khác biệt (Schwab đã ra gen-AI generic 5/2026 — copilot generic không còn là khác biệt; SEC đang hình thành framework AI advice → giữ mốc review pháp lý Q03(14) trước khi bật AI advice) — tìm kiếm web 2026-10-31
- [2026-10-31] (P2) Crypto giữ nguyên phạm vi "1 asset class + giá tự động" (CoinStats/Delta thắng bằng 400 integrations — hào phòng tốn bảo trì, không cần chạy theo cho thị trường VN) — tìm kiếm web 2026-10-31
- [2026-11-01] (P0) D3 tối giản MVP phải nhấn 3 khác biệt trước AI-generic của FireAnt Answer AI: trích nguồn + ngày cập nhật, rủi ro gắn GRI, lọc theo hồ sơ C1 — fireant.vn 2026-11-01
- [2026-11-01] (P1) Xác nhận mức giá Premium 99–149k VND hợp lý (Kubera ~375k VND/tháng cho cùng phạm vi đa tài sản) — kubera.com 2026-11-01
- [2026-11-01] (P2) Giữ "kế hoạch kế thừa gia sản" Phase 3 — Kubera chứng minh estate planning có đối tượng trả tiền (safe transfer to loved ones) — kubera.com 2026-11-01
- [2026-11-01] (P1) D4 watchlist + alert giữ Phase 1 — FireAnt cảnh báo tự động là tính năng retention đã được thị trường chứng nhận — fireant.vn 2026-11-01
- [2026-11-02] (P1) Định giá Premium tham chiếu mới: Monarch Plus 199,99 USD/năm (~417k VND/tháng) là mốc trần cho gói có estate planning sau này; dải 99–149k VND hiện tại hợp lý — monarch.com 2026-11-02
- [2026-11-02] (P1) Khi làm AI features (R17c/Phase 3) theo pattern Monarch: "giải thích + gợi ý trong phạm vi dữ liệu có" — không "tự điều chỉnh portfolio" — khớp tư thế pháp lý mục 8 — monarch.com 2026-11-02
- [2026-11-02] (P2) Estate planning (Phase 3) tăng độ tin: 2 đối thủ lớn monetize cùng tính năng — giữ roadmap, không cắt — monarch.com + kubera.com 2026-11-01/02
- [2026-11-04] (P1) Marketing freemium nhấn khác biệt với Empower "free with a catch": "dashboard thật sự của bạn — không bán dữ liệu, không gọi điện chào hàng" (đã cam kết mục 8) — getfinny.app/kubera.com 2026-11-04
- [2026-11-04] (P0) Rào cấm sản phẩm: KHÔNG làm tính năng "tín hiệu mua/bán" hoặc bất kỳ form cam kết lợi nhuận nào (Finstock-style) — vùng pháp lý đỏ SSC; giữ tư thế mô phỏng tham khảo — play.google.com Finstock + cảnh báo SSC 2026-11-04
- [2026-11-04] (P2) Tham số phí rebalance 0,15%/lượt của R10 hợp lý so phí thật VN (0,5% trần + thuế 0,1%) — giữ nguyên — upstock.com.vn 2026-11-04
- [2026-11-05] (P0) N1 — GRI Alert qua Telegram: sau cron 16:30 check ngưỡng 51/76 + Δ≥10/24h → gửi Telegram opt-in (free, token env); wording chỉ thông tin, không khuyến nghị — `proposal-tinh-nang-moi-2026-11-05.md`
- [2026-11-05] (P1) N2 — "Rủi ro của TÔI" + X-Ray chồng lấn rủi ro: map AssetItem → risk factors, phát hiện trùng lấn (VD: ETF VN30 + 3 CP ngân hàng = 61% cùng nhạy lãi suất), stress test theo trụ GRI — hào phòng khó copy nhất (cần cả A lẫn B) — `proposal-tinh-nang-moi-2026-11-05.md`
- [2026-11-05] (P1) N3 — Quỹ dự phòng 6 tháng: ring Dashboard từ chi tiêu TB 3 tháng vs số dư thanh khoản — lấp đoạn "chi tiêu → sẵn sàng đầu tư" mà MISA MoneyKeeper bỏ trống — `proposal-tinh-nang-moi-2026-11-05.md`
- [2026-11-05] (P2) N4 — Báo cáo thuế bán 0,1% + cổ tức + lãi/lỗ FIFO theo năm từ Transaction (đón mùa khai thuế Q1); N5 — so lãi suất sổ tiết kiệm bảng tham chiếu tự upkeep; N6 — weekly digest; N7 — life-stage goals timeline Phase 2 — `proposal-tinh-nang-moi-2026-11-05.md`
- [2026-11-05] (P0) **Bộ F — "Cảnh báo sống"**: F1 refresh dataset giá trong cron GRI (sửa P0 GRI stale phát hiện 05/11 — dataset dừng 10-28); F2 Telegram alert (N1); F3 weekly digest; F4 notification center. Khả năng đáp ứng CAO (~2 tuần, free) — `bo-tinh-nang-moi-va-danh-gia-nang-luc-2026-11-05.md`
- [2026-11-05] (P1) **Bộ G — "Rủi ro cá nhân" (A×B)**: G1 mapping tài sản→factors; G2 X-Ray chồng lấn ("ETF VN30 + 3 CP ngân hàng = 61% cùng nhạy lãi suất"); G3 stress test theo trụ GRI (neo f1=.75); G4 quỹ dự phòng 6 tháng. Hào phòng khó copy nhất — cần cả A lẫn B (0/8 đối thủ) — `bo-tinh-nang-moi-va-danh-gia-nang-luc-2026-11-05.md`
- [2026-11-05] (P2) **Bộ H — "Gia sản VN thực dụng"**: H1 báo cáo thuế/cổ tức FIFO (đón Q1); H2 so lãi suất sổ tiết kiệm (bảng upkeep); H3 nhắc định giá lại BĐS. CAO (~2-3 tuần, thuần tổng hợp dữ liệu user) — `bo-tinh-nang-moi-va-danh-gia-nang-luc-2026-11-05.md`
- [2026-11-05] (P0) Điều kiện MVP cut: multi-currency normalize (Dashboard đang cộng ngang USD/VND — tổng sai ngữ nghĩa) + review pháp lý Q03(14) + backup DB — phát hiện từ browser nghiệm thu 05/11
- [2026-11-07] (P2) Học tactic Origin "$1 năm đầu" cho launch acquisition; xác nhận định giá flat 99 USD/năm cùng dải với ta — useorigin.com 2026-11-07
- [2026-11-07] (P2) Cân nhắc "community feed chia sẻ portfolio read-only" Phase 2 (mở rộng tự nhiên của A6; getquin chứng minh retention; opt-in + ẩn số liệu nhạy) — getquin.com 2026-11-07
- [2026-11-07] (P1) Onboarding nhấn "import đa nguồn" (getquin/Origin đều dẫn đầu bằng import brokers/ngân hàng/nợ/bảo hiểm — class chuẩn A của ta đã cover, cần mass-import để cạnh tranh) — getquin.com 2026-11-07
- [2026-11-08] (P1) **Bộ I — "Nhập liệu 1 ngày" (Onboarding & Import)**: I1 mass-import CSV chuẩn xuất từ CTCK VN (SSI/TCBS/VNDirect) + Misa; I2 template điền tay thông minh (dán bảng → parse); I3 wizard "3 bước có Dashboard". Getquin/Origin/Simplifi đều thắng acquisition bằng import; KPI "thiết lập < 15 phút" phụ thuộc — `research-log.md` 2026-11-08
- [2026-11-08] (P1) Sweep đối thủ ĐÓNG: 12/12 nhóm mục 10 đã deep-dive. Net-worth là mặt bằng chung — khác biệt chỉ còn độ sâu (đa tài sản VN + GRI + Model Lab); học tactic giảm giá launch 40–50% của Simplifi — research-log 2026-11-08
- [2026-11-08] (P2) Hardening AUTH_DISABLED: log cảnh báo khi khởi động nếu bật (tránh quên unset lên prod) — phát hiện khi nghiệm thu B3-N16

## 15. Đăng ký đề xuất tính năng — tổng hợp toàn bộ (v0.7, sếp duyệt 08/11)

> Nguồn tổng hợp: `proposal-tinh-nang-moi-2026-11-05.md` + `bo-tinh-nang-moi-va-danh-gia-nang-luc-2026-11-05.md` + `proposal-bo-tinh-nang-L-J-K-2026-11-17.md` + mục 13. Trạng thái cập nhật đến **17/11 20:35** (đối chiếu QUEUE + git develop). **Cô cô đánh giá khả năng đáp ứng + xếp WP từ đăng ký này** (kết quả đánh giá nối cuối mục).

### N — Tính năng đơn (trình 05/11)

| ID | Tính năng | Trạng thái | Nơi quy về |
|---|---|---|---|
| N1 | GRI Alert qua Telegram (opt-in, free) | ✅ **Gộp 08/11 (B3-N19 `8510534`)** — logic ĐẠT; "tin thật" chờ sếp tạo bot @BotFather | Bộ F / F2 |
| N2 | X-Ray chồng lấn rủi ro + stress test theo trụ | ✅ **Gộp 11-12/11 (B3-N25/N26/N27/N28)** — engine+UI+stress | Bộ G / G2+G3 |
| N3 | Quỹ dự phòng 6 tháng | ✅ **Gộp 07/11 (B3-N18)** — BA nghiệm thu ĐẠT | Bộ G / G4 |
| N4 | Báo cáo thuế bán 0,1% + cổ tức + FIFO theo năm | ✅ **Gộp 11/11 (B3-N21 engine + B3-N22 UI)** — đón Q1 | Bộ H / H1 |
| N5 | So lãi suất sổ tiết kiệm (bảng upkeep) | ✅ **Gộp 14/11 (B3-N37 `9c741aa`)** | Bộ H / H2 |
| N6 | Weekly digest (in-app trước; email → CẦN SẾP) | ✅ **Gộp 17/11 (B3-N41 `cbee61e`)** — in-app; email vẫn CẦN SẾP chi phí | Bộ F / F3 |
| N7 | Life-stage goals timeline | ✅ **Gộp 17/11 (B3-N39 `37f8ddf` engine + B3-N40 `c7175e3` API/UI)** — **BỘ N TRỌN (N1–N7)** | — |

### Bộ F — "Cảnh báo sống" (Alert & Freshness)

| WP | Tính năng | Trạng thái |
|---|---|---|
| F1 | Refresh dataset giá trong cron GRI (4 nguồn fail-gracefully) | ✅ **Gộp 07/11 (B3-N17)** — P0 GRI stale đóng; GRI 60,49 RED phiên 11-06 |
| F2 | Telegram alert | ✅ **Gộp 08/11 (B3-N19)** — chờ bot token sếp để gửi tin thật |
| F3 | Weekly digest | ✅ = N6 — **Gộp 17/11 (B3-N41 `cbee61e`)** |
| F4 | Notification center in-app | ✅ **Gộp 17/11 23:13 (B3-N42 `704cfe1`)** — **BỘ F ĐÓNG TOÀN BỘ (F1–F4)**. BA soi diff: AC đạt; 2 vấn đề do đặc tả mơ hồ (chuông theo trạng thái; nhãn band lệch) → sửa ở Bộ L (L4/L5) |

### Bộ G — "Rủi ro cá nhân" (hợp A×B — hào phòng khó copy nhất)

| WP | Tính năng | Trạng thái |
|---|---|---|
| G4 | Quỹ dự phòng 6 tháng (ring Dashboard) | ✅ **Gộp 07/11 (B3-N18)** — ĐẠT |
| G1 | Bảng mapping tài sản → risk factors (BA soạn + upkeep) | ✅ **Gộp 11/11 (B3-N24 `6e9888e`)** — 10 class, registry 5 trụ |
| G2 | X-Ray chồng lấn | ✅ **Gộp (B3-N25/N26)** — `#/xray` |
| G3 | Stress test theo trụ GRI | ✅ **Gộp (B3-N27/N28)** — sensitivity empirical |

### Bộ H — "Gia sản VN thực dụng"

| WP | Tính năng | Trạng thái |
|---|---|---|
| H1 | Báo cáo thuế + cổ tức + FIFO (đón Q1) | ✅ **Gộp 11/11 (B3-N21/B3-N22)** |
| H2 | So lãi suất sổ tiết kiệm | ✅ **Gộp 14/11 (B3-N37 `9c741aa`)** — kéo sớm từ Phase 2 |
| H3 | Nhắc định giá lại tài sản manual + lịch sử | ✅ **Gộp 16/11 (B3-N38 `69a7db3`)** — **BỘ H ĐÓNG TOÀN BỘ** |

### Bộ I — "Nhập liệu 1 ngày" (đề xuất 08/11)

| WP | Tính năng | Trạng thái |
|---|---|---|
| I1 | Mass-import CSV chuẩn xuất CTCK VN (SSI/TCBS/VNDirect) + Misa | ✅ **Gộp 13–14/11 (B3-N29 `0bd50ff` parser + B3-N30 `fc2b1ec` API preview/commit)** |
| I2 | Template dán bảng → tự parse | ✅ **Gộp 14/11 (B3-N35 `1625a8d` + B3-N36 `2c915c4`)** |
| I3 | Wizard "3 bước có Dashboard" (KPI < 15 phút) | ✅ **Gộp 14/11 (B3-N31 `6b05350`)** — **BỘ I ĐÓNG TOÀN BỘ** |

### Bộ L — "GRI đáng tin" (đề xuất 17/11 — P0; chi tiết + bằng chứng E1–E6: `proposal-bo-tinh-nang-L-J-K-2026-11-17.md`)

| WP | Tính năng | Trạng thái |
|---|---|---|
| L1 | Refresh đủ 12 ticker giá engine GRI dùng (+ USDVND cho totalVND, CPI khi L3) + ngày kết thúc động (sửa `fetch-yahoo-extra.ts:23` hardcode `P2=2026-11-01`) + WARN khi file không tiến *(đính chính 23:15: bản đầu ghi sai "15 series")* | ✅ **Cô cô duyệt (Q08) 23:15 17/11 → B3-N43 (L1+L2) ĐANG LÀM** (baby3, `ab076e1`); đặc tả còn ghi "15 series" — BA đã đính chính trên board 23:15:43 |
| L2 | Nhãn độ tươi: `inputs_asof` theo trụ + `stale/staleDays` ở `/api/gri/current` + UI "dữ liệu cũ N ngày" | ✅ **Duyệt → B3-N43** (cùng L1) |
| L3 | Parity production ↔ backtest: `buildGriFactors()` chung (gồm CPI) + test parity + nhãn f1 lấy từ cấu hình đang chạy | ✅ **Duyệt → B3-N44** — giao khi B3-N43 gộp |
| L4 | Một thang — một nguồn: `griBand()` duy nhất theo plan 4.2 (An toàn/Cảnh giác/Nguy cơ cao/Khủng hoảng) cho Dashboard/GRI page/chuông/digest/Telegram | ✅ **Duyệt → B3-N45** (cùng L5) — giao khi B3-N44 gộp |
| L5 | Chuông theo sự kiện (vượt lên band / Δ≥10 / Δ≥20 trong 7 phiên) thay vì mỗi phiên GRI ≥26 | ✅ **Duyệt → B3-N45** — gom 2 vấn đề đặc tả của B3-N42 |

### Bộ J — "Hồ sơ kỳ vọng → Phân bổ của TÔI" (đề xuất 17/11 — P1; Module C lõi — yêu cầu gốc C; chi tiết: `proposal-bo-tinh-nang-L-J-K-2026-11-17.md`)

> Trạng thái 18/11 00:27: Cô cô xếp Bộ J/K **"CHỜ SẾP"** (QUEUE `ab076e1` — lo pháp lý Q03(14)). BA đề nghị tách (board 00:27): **J1/J2/J3 + K0 duyệt Q08 ngay** (engine PURE / nghiên cứu — không hiển thị cho user, không nêu mã, không cần DB); **J4/J5 + K1–K4 chờ sếp + Q03(14)**.

| WP | Tính năng | Trạng thái |
|---|---|---|
| J1 | Bảng hỏi 8–10 câu → hồ sơ 5 bậc (C1) — engine PURE, bảng điểm minh bạch | **CHỜ ĐÁNH GIÁ CÔ CÔ** (board 17/11) |
| J2 | 5 template phân bổ theo LOẠI tài sản ĐÃ BACKTEST 2020–2025 (C2) — hiện giả định + giới hạn | **CHỜ ĐÁNH GIÁ CÔ CÔ** |
| J3 | Nghiêng theo GRI có lý do + công tắc tắt (C3) — dùng L2/L4 | **CHỜ ĐÁNH GIÁ CÔ CÔ** |
| J4 | Gap analysis trên TOÀN gia sản: lệch theo loại tài sản (điểm % + VND) (C4) | **CHỜ ĐÁNH GIÁ CÔ CÔ** — cần Postgres |
| J5 | Trang "Phân bổ của TÔI" + lưu `InvestorProfile` sửa/xoá được + "Vì sao" + deny-list (C6) | **CHỜ ĐÁNH GIÁ CÔ CÔ** — cần Postgres |

### Bộ K — "Kênh phù hợp & Soi mã" (đề xuất 17/11 — P1 K0–K1 / P2 K2–K4; Module D — yêu cầu gốc D; chi tiết: `proposal-bo-tinh-nang-L-J-K-2026-11-17.md`)

| WP | Tính năng | Trạng thái |
|---|---|---|
| K0 | POC nguồn dữ liệu cơ bản doanh nghiệp (≥4 nguồn, ≥2 fallback) — gate cho K2/K3 | **CHỜ ĐÁNH GIÁ CÔ CÔ** (board 17/11) |
| K1 | "Kênh nào hợp với TÔI" (D5): 6 loại kênh × đặc tính đo từ dataset × hồ sơ J1 × band GRI — không tên sản phẩm | **CHỜ ĐÁNH GIÁ CÔ CÔ** |
| K2 | "Mã này trong tài sản của TÔI" — soi mã VN30 có nguồn + vị thế + đóng góp rủi ro (D3-lite) | **CHỜ ĐÁNH GIÁ CÔ CÔ** — sau K0 + Postgres |
| K3 | Lọc VN30 theo hồ sơ (D2-lite) — "trong/vượt ngưỡng hồ sơ" + lý do, không xếp hạng | **CHỜ ĐÁNH GIÁ CÔ CÔ** — sau K0 |
| K4 | Watchlist + cảnh báo sự kiện có nguồn vào chuông F4 (D4) | **CHỜ ĐÁNH GIÁ CÔ CÔ** |

### Fix nhỏ kỹ thuật (kèm lộ trình bổ sung mục 7)

| Việc | Ưu tiên | Trạng thái |
|---|---|---|
| Multi-currency normalize (Dashboard cộng ngang USD/VND — sai ngữ nghĩa tổng) | P0 độ tin | ✅ **Gộp 14/11 (B3-N32 `e62df98`)** — MVP cut 1/3 |
| Backup DB (điều kiện MVP cut) | P0 | ✅ **Gộp 14/11 (B3-N33 `dcab37b`)** — script sẵn, CHƯA kích hoạt cron — MVP cut 2/3 |
| Fix seed-admin footgun (admin sau lấy nhóm của admin trước — gặp thật 05/11) | P2 | ✅ **Gộp 14/11 (B3-N34 `fbeff49`)** |
| AUTH_DISABLED startup warning | P3 | ✅ **Gộp 14/11 (B3-N34 `fbeff49`)** — MVP cut 3/3 |
| R17b LLM sentiment | P3 — sếp chỉ "dùng free" | Lexicon free gộp (B3-N20 `1191f9f`); G1-lite (B3-N23 `64ed64a`) **GIỮ weight 0** có bằng chứng (tin phủ 128 ngày/5 năm) — rerun khi data đủ sâu |

### Việc sếp riêng (không thuộc WP)

| Việc | Ghi chú |
|---|---|
| `FIREANT_TOKEN` vào plist env | Đã trình ≥4 lần — **ĐÃ THÀNH HIỆN THỰC 17/11: `~/.config/smart-invest/` trống → VN-Index dừng 06/11 → GRI đứng 11 ngày**. Một lệnh: `echo '<JWT>' > ~/.config/smart-invest/fireant-token` |
| Duyệt cơ chế "BA duyệt-tạm WP nhỏ/free" | Giải quyết gián tiếp — Q08 (08/11) sếp trao Cô cô quyền tự quyết; pipeline đã thông |
| Bot @BotFather + `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` vào env | F2 logic đã gộp (B3-N19) — tin thật chờ sếp |
| Mở lại Docker Desktop sau reboot 17/11 20:23 | si-postgres chết từ 01:02 17/11 (disk 99%); disk nay 94% (trống 30GB) — chỉ cần mở Docker |
| Review pháp lý Q03(14) | Điều kiện trước user thật ngoài sếp — càng cấp thiết khi Bộ J/K chạm "gợi ý phân bổ"/"soi mã" |
- [2026-11-10] (P1) Ưu tiên Bộ G sớm hơn kế hoạch (TCBS 1,3 triệu tài khoản +14% YoY đang tăng tốc — cửa sổ khác biệt hẹp dần; G1 mapping là WP nhỏ) — tcbs.com.vn 2026-11-10
- [2026-11-10] (P2) Xác nhận thị trường P2: UHNW VN +59% đến 2031 + chuyển giao gia sản thành bài toán hiện hữu (Knight Frank) — giữ Phase 3 kế thừa, cân nhắc "báo cáo gia sản cho người thân read-only" nối Bộ H — lsvn.vn 2026-11-10
- [2026-11-10] (P2) Phase 3 AI copilot định vị "AI agent gia sản" theo dự báo Fintech Global 2030 (mỗi người có agent biết tài sản/nghĩa vụ/thanh khoản) — Fintech Global 2026-11-10
- [2026-11-11] (P1) Khoảng cách D hẹp nhanh — FireAnt có Copilot (screener + đánh giá rủi ro) + AI Answer; D3 tối giản của ta phải nhấn 3 khác biệt (trích nguồn + GRI + lọc theo hồ sơ) và làm sớm hơn kế hoạch — fireant.vn 2026-11-11
- [2026-11-11] (P2) Theo dõi pháp lý aiprediction.fireant.vn (đối thủ vào lãnh địa "dự đoán") — nếu regulator phản ứng thì tư thế "mô phỏng tham khảo" của ta thành lợi thế — fireant.vn 2026-11-11
- [2026-11-11] (P2) Thêm fireant.vn/tinh-nang-moi vào rà hằng tháng (changelog chính thức đối thủ trực tiếp nhất) — fireant.vn 2026-11-11
- [2026-11-12] (P1) Định vị marketing G2: "X-Ray kiểu Morningstar cho TOÀN BỘ gia sản Việt (vàng/BĐS/sổ tiết kiệm/crypto) — nối điểm rủi ro backtested" — category chứng minh nhu cầu (6+ tool retail) nhưng không ai làm factor-based đa lớp VN — guardfolio.ai/parqet.com/mezzi.com 2026-11-12
- [2026-11-12] (P2) UI G2 thêm mục giáo dục "bẫy đa dạng hóa" (pattern Morningstar 11/2026 — khớp tinh thần không hộp đen) — morningstar.com 2026-11-12
- [2026-11-12] (P2) Synergy Phase 2: gắn tax H1 vào UI X-Ray (pattern Mezzi: exposure + costs + tax constraints chung 1 màn) — mezzi.com 2026-11-12
- [2026-11-16] (P1) Regulatory-watch mới: Bộ Tài chính đề xuất sandbox AI tư vấn đầu tư (1.000 NĐT chuyên nghiệp) — theo dõi tiến độ; nếu mở rộng phổ thông = con đường hợp pháp cho AI advice Phase 3; đưa vào checklist pháp lý Q03(14) — znews.vn 2026-11-16
- [2026-11-16] (P2) Định vị Phase 3 "AI agent đồng hành gia sản" có dữ liệu vĩ mô ủng hộ (NAV quỹ 5% GDP 2030; xu hướng "từ tự lái sang đồng hành"; World Bank nâng hạng VN) — thoibaotaichinhvietnam.vn/tinnhanhchungkhoan.vn 2026-11-16
- [2026-11-17] (P0) Bộ L "GRI đáng tin": refresh đủ 15 series + ngày kết thúc động (`fetch-yahoo-extra.ts:23` hardcode P2=01/11), nhãn độ tươi, parity production↔backtest (chấm hằng ngày thiếu CPI dù nhãn ghi "f1=.75 — CPI Macro"), 1 thang band theo mục 4.2, chuông theo sự kiện — progress-monitor 2026-11-17 20:35 (GRI cũ 11 ngày) + SEC FY2027 exam priorities (mô tả mô hình phải khớp thật) — research-log 2026-11-17
- [2026-11-17] (P1) Bộ J "Hồ sơ kỳ vọng → Phân bổ của TÔI" (C1–C4 + C6: bảng hỏi 5 bậc, template ĐÃ backtest, nghiêng theo GRI có lý do, gap trên toàn gia sản, hồ sơ sửa/xoá được) — yêu cầu gốc C chưa có lõi trên develop; trang chủ Finhay không có hồ sơ/mục tiêu; pattern M1 Advisor (06/10) + FINRA 2210 (giả định/phương pháp/giới hạn) — research-log 2026-11-17
- [2026-11-17] (P1) Bộ K "Kênh phù hợp & Soi mã" (K0 POC nguồn BCTC, K1 kênh hợp hồ sơ, K2 "mã này trong tài sản của TÔI", K3 lọc theo hồ sơ, K4 theo dõi sự kiện có nguồn) — SSI/VCBS/VNDIRECT mở MCP miễn phí nhưng không ai đọc danh mục người dùng; pattern Groww GR-1 (23/10) — research-log 2026-11-17
- [2026-11-17] (P1) Cập nhật nhận định khác biệt ở v0.8: Investify "Portfolio 360" đa tài sản + khẩu vị + backtest → câu "chưa sản phẩm nào kết hợp cả 4 trụ" (mục 1, khảo sát 29/10) không còn đúng; hào phòng = GRI giải thích được + X-Ray theo yếu tố + stress theo trụ — investify.vn 2026-11-17
- [2026-11-17] (P1) Deny-list pháp lý cho mọi WP Module D: cấm Mua/Bán/Nắm giữ, giá mục tiêu, "mua gì hôm nay", đề xuất lệnh; vùng vàng (điểm Tích cực/Tiêu cực, "đủ biên an toàn", fair value) chờ review Q03(14) — tiền lệ UBCKNN phạt ITP 225 triệu + đình chỉ 2 năm (từ 22/4/2026) — anninhthudo.vn 2026-11-17
- [2026-11-17] (P2) Đính chính mục 4.2 ở v0.8: "VIX nằm trong pool Market" sai so với code (backtest lẫn production không có VIX; f1=.750 đạt được không có VIX) — BA kiểm code 2026-11-17
- [2026-11-17] (P2) Rà lượt sau: Fmarket + Infina (kênh phân phối chứng chỉ quỹ — đầu vào K1) + quy định VN về đánh giá mức độ phù hợp cho nền tảng không phải CTCK (NĐ 306/2025) — chưa xác minh được 17/11 (fetch timeout)
- [2026-11-17] (P2) Định giá Premium: giữ khung 99–149k/tháng (Investify Professional 199k, Early Bird ~119k; Simplize 599k); gói AI chung với thuế/digest/X-Ray thay vì bán riêng (KPMG/SIFMA 19/10: AI riêng lẻ không giữ chân) — research-log 2026-11-17
- [2026-11-17] (P0) ĐÍNH CHÍNH dòng Bộ L cùng ngày: engine GRI dùng **12 ticker giá** (Market 5 + Macro 7; cấu hình backtest thêm 2 CPI = 14 series), không phải "15 series"; thực trạng **0/12 đang được làm mới thật** (9 không có script, 2 VN chờ FireAnt token, 1 vàng hỏng P2). Phạm vi L1 thêm **USDVND** — Dashboard totalVND (B3-N32) đang quy USD theo tỷ giá 30/10 — BA tự kiểm lại 2026-11-17 23:15
- [2026-11-19] (P1) J2/K1 chuẩn hoá theo ngôn ngữ FUND360 (Fmarket 11/03/2026): CAGR + Sharpe + maxDD + người dùng tự chọn trọng số — engine E1 chưa có Sharpe, bổ khi làm J2; khác biệt giữ ở đa lớp gia sản + GRI + X-Ray — fmarket.vn 2026-11-19
- [2026-11-19] (P1) K1 cấm nêu tên sản phẩm/app cụ thể — củng cố "chỉ LOẠI kênh"; danh sách app bị UBCKNN cảnh báo 2022 (Passion Invest/Finhay/Tikop/Infina/Savenow/BUFF) cần kiểm ngày trước khi dùng — ssc.gov.vn 2026-11-19
- [2026-11-19] (P2) Củng cố pháp lý Bộ J: suitability là nghĩa vụ của tổ chức CÓ GIẤY PHÉP tư vấn (Luật CK 2019/VASB) — phần mềm không tư vấn ở vùng XANH; tiền lệ ITP 225 triệu (17/04/2026) là ranh giới — baochinhphu.vn 2026-11-19
- [2026-11-21] (P0) FireAnt token tăng cấp từ "đề nghị" thành "khoảng mù đúng lúc rủi ro cao nhất": thị trường Mỹ vào correction 19–20/11 (S&P −3,7%, Nasdaq −5,28%, VIX đỉnh năm), GRI 72,28 thiếu input VN equity (vnindex dừng 06/11) — baochinhphu/Reuters 2026-11-21 (research-log)
- [2026-11-21] (P1) F2 Telegram: điều kiện alert Δ≥10 THỎA lần đầu trong lịch sử nhưng không env → user không nhận được; soạn sẵn copy cho kịch bản band ≥76 (còn 3,7 điểm) theo R13 — research-log 2026-11-21
- [2026-11-21] (P2) GRI 72,28 xác nhận pipeline thật (cron 16:30 20/11) — dùng làm case credibility khi giới thiệu sản phẩm; giữ nhãn "beta — mô hình tham khảo" — research-log 2026-11-21
