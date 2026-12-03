/**
 * B3-N48 — Bộ J J1: Bảng hỏi → hồ sơ nhà đầu tư 5 bậc (engine PURE).
 *
 * 10 câu hỏi tiếng Việt (mục tiêu, thời hạn, mức sụt hỏi bằng VND thật,
 * thanh khoản, thu nhập, kinh nghiệm, phản ứng thị trường, ràng buộc) —
 * mỗi lựa chọn có ĐIỂM MINH BẠCH (1–5) → tổng → 1 trong 5 bậc:
 *   Bảo thủ / Thận trọng / Cân bằng / Tăng trưởng / Chủ động.
 *
 * Result: per-question scores + tổng + bậc + lý do "vì sao bạn là X" +
 * disclaimer; người dùng được tự chọn bậc khác → ghi nhận LỆCH (override);
 * ràng buộc (vd "không crypto") ghi nhận cho J2 lọc lớp tài sản.
 *
 * PURE: không DB, không I/O — điểm + biên bậc là hằng export (J2/J3 dùng lại).
 * KHÔNG khuyến nghị sản phẩm đầu tư — chỉ LOẠI tài sản/hành vi; disclaimers
 * bắt buộc. KHÔNG hiển thị user (UI là J5 — chờ sếp + Q03(14)).
 */

export interface InvestorQuestionOption {
  id: string;
  label: string;
  /** Điểm minh bạch 1–5 (1 = thận trọng nhất) */
  score: number;
}

export interface InvestorQuestion {
  id: string;
  /** Câu hỏi tiếng Việt nguyên văn hiển thị user (J5 dùng lại) */
  question: string;
  /** Nhãn ngắn để build lý do "vì sao bạn là X" */
  short: string;
  options: InvestorQuestionOption[];
  /** Ràng buộc gắn với lựa chọn (vd "không crypto") — ghi nhận cho J2 */
  optionConstraints?: Record<string, string[]>;
}

export const INVESTOR_PROFILE_DISCLAIMER =
  "Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư.";

/** 10 câu hỏi — mỗi câu 4–5 lựa chọn, score 1–5 */
export const INVESTOR_QUESTIONS: InvestorQuestion[] = [
  {
    id: "muc_tieu",
    question: "Mục tiêu chính của bạn khi đầu tư là gì?",
    short: "Mục tiêu",
    options: [
      { id: "giu_gia_tri", label: "Giữ giá trị tiền, ưu tiên an toàn", score: 1 },
      { id: "vuot_lam_phat", label: "Vượt lạm phát, tăng đều", score: 2 },
      { id: "sinh_loi_co_dinh", label: "Sinh lời ổn định hàng năm", score: 3 },
      { id: "tang_truong", label: "Tăng trưởng tốt trong 5–10 năm", score: 4 },
      { id: "tang_truong_max", label: "Tối đa hóa lợi nhuận dài hạn", score: 5 },
    ],
  },
  {
    id: "thoi_han",
    question: "Bạn dự định giữ tiền đầu tư trong bao lâu?",
    short: "Thời hạn",
    options: [
      { id: "duoi_1_nam", label: "Dưới 1 năm", score: 1 },
      { id: "1_2_nam", label: "1–2 năm", score: 2 },
      { id: "3_5_nam", label: "3–5 năm", score: 3 },
      { id: "5_10_nam", label: "5–10 năm", score: 4 },
      { id: "tren_10_nam", label: "Trên 10 năm", score: 5 },
    ],
  },
  {
    id: "sut_gia_vnd",
    question:
      "Bạn đầu tư 100 triệu; sau 3 tháng danh mục còn 80 triệu (giảm 20 triệu). Bạn làm gì?",
    short: "Mức sụt chịu được (100 triệu còn 80 triệu)",
    options: [
      { id: "rut_het", label: "Rút hết ra — không chịu được", score: 1 },
      { id: "rut_mot_phan", label: "Rút một phần để an tâm", score: 2 },
      { id: "giu_nguyen", label: "Giữ nguyên chờ phục hồi", score: 3 },
      { id: "giu_va_dinh_gia_lai", label: "Giữ và định giá lại danh mục", score: 4 },
      { id: "them_tien", label: "Mua thêm vì rẻ hơn", score: 5 },
    ],
  },
  {
    id: "bien_do_nam",
    question: "Biến động giá trị danh mục trong 1 năm bạn chấp nhận tối đa?",
    short: "Biến động chấp nhận/năm",
    options: [
      { id: "5_phan_tram", label: "≈5% (gần như không đổi)", score: 1 },
      { id: "10_phan_tram", label: "≈10%", score: 2 },
      { id: "20_phan_tram", label: "≈20%", score: 3 },
      { id: "30_phan_tram", label: "≈30%", score: 4 },
      { id: "tren_30", label: "Trên 30% — chấp nhận lên xuống mạnh", score: 5 },
    ],
  },
  {
    id: "thanh_khoan",
    question: "Bạn có cần rút tiền từ danh mục trong 2 năm tới không?",
    short: "Nhu cầu thanh khoản",
    options: [
      { id: "thuong_xuyen", label: "Có — thường xuyên (chi tiêu sống)", score: 1 },
      { id: "nhieu_lan", label: "Vài lần mỗi năm", score: 2 },
      { id: "hiem", label: "Hiếm — chỉ khi cần gấp", score: 3 },
      { id: "rat_hiem", label: "Rất hiếm (1–2 lần trong 2 năm)", score: 4 },
      { id: "khong", label: "Không — tiền nhàn rỗi lâu dài", score: 5 },
    ],
  },
  {
    id: "thu_nhap",
    question: "Thu nhập hàng tháng của bạn ổn định thế nào?",
    short: "Ổn định thu nhập",
    options: [
      { id: "khong_on_dinh", label: "Không ổn định (lương theo dự án/hoa hồng)", score: 1 },
      { id: "tam_on_dinh", label: "Tạm ổn — có lúc thiếu", score: 2 },
      { id: "on_dinh", label: "Ổn định, đủ chi tiêu và dư chút", score: 3 },
      { id: "on_dinh_du", label: "Ổn định, dư đều hàng tháng", score: 4 },
      { id: "on_dinh_thua", label: "Ổn định và thặng dư đáng kể", score: 5 },
    ],
  },
  {
    id: "kinh_nghiem",
    question: "Bạn đã đầu tư bao lâu và từng qua giai đoạn thị trường giảm mạnh chưa?",
    short: "Kinh nghiệm",
    options: [
      { id: "chua_tung", label: "Chưa từng đầu tư qua sụt mạnh", score: 1 },
      { id: "duoi_1_nam", label: "Dưới 1 năm, chưa qua sụt mạnh", score: 2 },
      { id: "1_3_nam", label: "1–3 năm, đã thấy vài cú sụt", score: 3 },
      { id: "3_5_nam", label: "3–5 năm, đã qua ít nhất 1 đợt giảm sâu", score: 4 },
      { id: "tren_5_nam", label: "Trên 5 năm, đã qua khủng hoảng trọn vòng", score: 5 },
    ],
  },
  {
    id: "kien_thuc",
    question: "Bạn tự đánh giá hiểu biết về các lớp tài sản đầu tư?",
    short: "Kiến thức",
    options: [
      { id: "chua_hieu", label: "Chưa rõ sự khác biệt giữa các loại", score: 1 },
      { id: "co_ban", label: "Hiểu cơ bản về gửi tiết kiệm/vàng", score: 2 },
      { id: "trung_binh", label: "Hiểu trung bình, đã đọc tài liệu", score: 3 },
      { id: "kha", label: "Khá — hiểu rủi ro từng lớp chính", score: 4 },
      { id: "hieu_san", label: "Hiểu sâu, từng dùng công cụ phân tích", score: 5 },
    ],
  },
  {
    id: "phan_ung_giam",
    question: "Thị trường giảm mạnh 1 tuần liên tiếp — phản ứng tự nhiên của bạn?",
    short: "Phản ứng khi thị trường giảm",
    options: [
      { id: "lo_lang_ban", label: "Lo lắng, muốn bán hết", score: 1 },
      { id: "bat_on", label: "Bất an, theo dõi từng ngày", score: 2 },
      { id: "bo_qua", label: "Cố bỏ qua, ít nhìn bảng", score: 3 },
      { id: "on_dinh_tam_ly", label: "Ổn định — tin kế hoạch dài hạn", score: 4 },
      { id: "mua_them", label: "Bình tĩnh xem cơ hội mua thêm", score: 5 },
    ],
  },
  {
    id: "rang_buoc",
    question: "Bạn có loại tài sản nào KHÔNG muốn sở hữu không?",
    short: "Ràng buộc cá nhân",
    options: [
      { id: "khong_crypto", label: "Không muốn sở hữu crypto", score: 3,
      },
      { id: "khong_co_phieu_don_le", label: "Không muốn cổ phiếu đơn lẻ", score: 3 },
      { id: "khong_han_che", label: "Không có ràng buộc gì đặc biệt", score: 3 },
    ],
    optionConstraints: {
      khong_crypto: ["không crypto"],
      khong_co_phieu_don_le: ["không cổ phiếu đơn lẻ"],
      khong_han_che: [],
    },
  },
];

export type InvestorBandId =
  | "bao_thu"
  | "than_trong"
  | "can_bang"
  | "tang_truong"
  | "chu_dong";

export interface InvestorBand {
  id: InvestorBandId;
  label: string;
  /** Khoảng tổng điểm (min gồm, max gồm) */
  min: number;
  max: number;
}

/**
 * Biên 5 bậc — HẰNG EXPORT cho J2/J3 dùng lại.
 * 9 câu rủi ro score 1–5 (=9..45) + câu RÀNG BUỘC giữ điểm trung tính 3 mọi
 * lựa chọn (sở thích KHÔNG phải rủi ro — không thiên hướng bậc) → tổng 12–48.
 */
export const INVESTOR_PROFILE_BANDS: InvestorBand[] = [
  { id: "bao_thu", label: "Bảo thủ", min: 12, max: 18 },
  { id: "than_trong", label: "Thận trọng", min: 19, max: 26 },
  { id: "can_bang", label: "Cân bằng", min: 27, max: 34 },
  { id: "tang_truong", label: "Tăng trưởng", min: 35, max: 42 },
  { id: "chu_dong", label: "Chủ động", min: 43, max: 48 },
];

export interface InvestorProfileResult {
  answers: Record<string, string>;
  /** Điểm từng câu — minh bạch (câu id + lựa chọn + score) */
  perQuestion: Array<{ questionId: string; optionId: string; optionLabel: string; score: number }>;
  totalScore: number;
  /** Bậc theo điểm tự đánh giá */
  scoredBand: InvestorBand;
  /** Bậc cuối = override nếu có, else scoredBand */
  band: InvestorBand;
  /** "vì sao bạn là X" — 1 dòng mỗi câu trả lời */
  reasons: string[];
  /** Thời hạn ngắn giới hạn bậc (nghiên cứu 03/12) — có khi bậc theo điểm bị hạ */
  horizonCap?: { from: InvestorBandId; to: InvestorBandId; reason: string };
  /** Người dùng tự chọn bậc khác điểm tự đánh giá → ghi nhận LỆCH */
  override?: { chosen: InvestorBandId; scoredBand: InvestorBandId };
  /** Ràng buộc ghi nhận cho J2 (vd "không crypto") */
  constraints: string[];
  disclaimer: string;
}

function findOption(q: InvestorQuestion, optionId: string): InvestorQuestionOption {
  const o = q.options.find((x) => x.id === optionId);
  if (!o) {
    throw new Error(`Lựa chọn không hợp lệ cho "${q.id}": ${optionId}`);
  }
  return o;
}

function bandById(id: InvestorBandId): InvestorBand {
  const b = INVESTOR_PROFILE_BANDS.find((x) => x.id === id);
  if (!b) throw new Error(`Bậc không tồn tại: ${id}`);
  return b;
}

/** Trần bậc theo câu thoi_han */
export const HORIZON_BAND_CAP: Record<string, { max: InvestorBandId; reason: (from: string, to: string) => string }> = {
  duoi_1_nam: {
    max: "than_trong",
    reason: (from, to) =>
      `Thời hạn dưới 1 năm: bậc theo điểm là ${from} nhưng được giới hạn ở ${to} — giai đoạn 2020–2026, 12 tháng tệ nhất của bậc Thận trọng là −2,8%, của bậc Cân bằng là −8,8%.`,
  },
  "1_2_nam": {
    max: "can_bang",
    reason: (from, to) =>
      `Thời hạn 1–2 năm: bậc theo điểm là ${from} nhưng được giới hạn ở ${to} — giai đoạn 2020–2026, mọi cửa sổ 2 năm của bậc Cân bằng đều dương, bậc cao hơn thì không.`,
  },
};

/**
 * scoreProfile — chấm bảng hỏi → hồ sơ 5 bậc. PURE + deterministic.
 *
 * @param answers map questionId → optionId (phải đủ 10 câu, mỗi option hợp lệ)
 * @param overrideBandId? người dùng tự chọn bậc khác → ghi nhận lệch
 */
export function scoreProfile(
  answers: Record<string, string>,
  overrideBandId?: InvestorBandId,
): InvestorProfileResult {
  const perQuestion: InvestorProfileResult["perQuestion"] = [];
  const reasons: string[] = [];
  const constraints: string[] = [];

  let total = 0;
  for (const q of INVESTOR_QUESTIONS) {
    const optionId = answers[q.id];
    if (optionId === undefined) {
      throw new Error(`Thiếu câu trả lời: ${q.id}`);
    }
    const opt = findOption(q, optionId);
    total += opt.score;
    perQuestion.push({
      questionId: q.id,
      optionId: opt.id,
      optionLabel: opt.label,
      score: opt.score,
    });
    reasons.push(`${q.short}: ${opt.label} (+${opt.score})`);
    for (const c of q.optionConstraints?.[opt.id] ?? []) {
      constraints.push(c);
    }
  }

  const scored =
    INVESTOR_PROFILE_BANDS.find((b) => total >= b.min && total <= b.max) ??
    // biên an toàn (tổng hợp lệ luôn rơi vào 1 bậc)
    INVESTOR_PROFILE_BANDS[0]!;

  // Trần bậc theo thời hạn: < 1 năm → tối đa Thận trọng; 1–2 năm → tối đa Cân bằng.
  // Nghiên cứu 03/12 (2020–2026): 1 năm tệ nhất Thận trọng −2,8% / Cân bằng −8,8% / Tăng trưởng −17%;
  // mọi cửa sổ 2 năm dương tới bậc Cân bằng.
  let finalBand = scored;
  let horizonCap: InvestorProfileResult["horizonCap"];
  const cap = HORIZON_BAND_CAP[answers["thoi_han"] ?? ""];
  if (cap) {
    const order = INVESTOR_PROFILE_BANDS.map((b) => b.id);
    if (order.indexOf(scored.id) > order.indexOf(cap.max)) {
      finalBand = bandById(cap.max);
      horizonCap = { from: scored.id, to: cap.max, reason: cap.reason(scored.label, finalBand.label) };
      reasons.push(horizonCap.reason);
    }
  }

  const result: InvestorProfileResult = {
    answers: { ...answers },
    perQuestion,
    totalScore: total,
    scoredBand: scored,
    band: finalBand,
    ...(horizonCap ? { horizonCap } : {}),
    reasons,
    constraints,
    disclaimer: INVESTOR_PROFILE_DISCLAIMER,
  };

  if (overrideBandId !== undefined) {
    const chosen = bandById(overrideBandId);
    result.override = { chosen: chosen.id, scoredBand: scored.id };
    result.band = chosen;
    if (chosen.id !== scored.id) {
      reasons.push(
        `Bạn tự chọn bậc ${chosen.label} khác với bậc theo điểm tự đánh giá (${scored.label}) — hồ sơ ghi nhận lệch này.`,
      );
    }
  }

  return result;
}
