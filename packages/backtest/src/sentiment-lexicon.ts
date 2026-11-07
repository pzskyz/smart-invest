/**
 * B3-N20 — R17b: Sentiment chấm-in-session FREE (lexicon + rule-based VN).
 *
 * Lexicon tiếng Việt tài chính ~160 từ/phrase (tăng-giờ vs giảm-giờ) +
 * negation (không/chưa/... trước ≤3 từ đảo dấu) + intensifier (rất/cực/quá
 * ×1.3). scoreHeadline: đếm có trọng số → điểm −1..+1 → normalize 0–1.
 * KHÔNG gọi LLM API — chạy in-session, KHÔNG chi tiền.
 *
 * HẠN CHẾ (ghi rõ README): rule-based — độ chính xác chỉ mức tham khảo,
 * KHÔNG thay LLM; dùng cho trụ Tâm lý GRI thô; nâng cấp LLM khi sếp duyệt
 * chi phí (backlog R17b-LLM).
 */

// ── Lexicon ──────────────────────────────────────────────────

/** Nhóm tăng-giờ (báo hiệu tích cực / thị trường đi lên) */
export const POSITIVE_WORDS: string[] = [
  "tăng", "tăng điểm", "tăng mạnh", "bứt phá", "phục hồi", "trở lại tăng",
  "lãi", "lợi nhuận", "lợi nhuận tăng", "dư địa", "kỷ lục", "đỉnh mới",
  "đỉnh lịch sử", "đầu tư", "khớp lệnh mạnh", "dòng tiền", "dòng tiền vào",
  "khối ngoại mua", "ngoại mua", "giải ngân", "thanh khoản tăng", "nâng giá mục tiêu",
  "khuyến nghị mua", "khuyến khích mua", "hồi phục", "tích cực",
  "tăng trưởng", "vượt kỳ vọng", "vượt dự báo", "hưởng lợi", "cơ hội", "tiềm năng",
  "chiến lược tăng trưởng", "động lực", "lần đầu", "phê duyệt", "đồng thuận", "ký kết", "hợp tác", "sáp nhập thành công", "IPO thành công",
  "cổ tức", "cổ tức cao", "chia cổ tức", "trả cổ tức", "cổ phiếu lên", "sàn tăng",
  "nhà đầu tư quan tâm", "hấp dẫn", "hiệu quả", "bền vững", "phá vỡ", "vượt ngưỡng",
  "mở rộng", "phát triển", "khởi sắc", "tăng giá", "nâng hạng", "bảng tăng giá",
  "hạ lãi suất", "giảm lãi suất", "nới lỏng", "kích thích", "hỗ trợ thị trường",
  "cứu trợ", "gói hỗ trợ", "cải thiện", "thích nghi", "biến hóa", "sáng tạo",
  "tiến bộ", "thành công", "đạt mục tiêu", "hoàn thành sớm", "khủng long",
  "kênh đầu tư", "chấm điểm tích cực",
];

/** Nhóm giảm-giờ (báo hiệu tiêu cực / thị trường đi xuống) */
export const NEGATIVE_WORDS: string[] = [
  "giảm", "giảm mạnh", "sụt", "sụt giảm", "rơi", "rơi tự do", "lao xuống",
  "chôn chân", "chốt lời", "bán ròng", "ngoại bán", "khối ngoại bán",
  "thanh khoản", "thanh khoản sụt", "khan hiếm", "phá sản", "vỡ nợ", "vỡ",
  "kiện tụng", "kiện", "cảnh báo", "cảnh báo rủi ro", "rủi ro", "khủng hoảng",
  "sự cố", "lỗ", "lỗ lũy kế", "thua lỗ", "nợ xấu", "nợ", "dư nợ", "mất giá",
  "hạ giá mục tiêu", "khuyến nghị bán", "khuyến khích bán", "hạ hạng",
  "bảng giảm giá", "trục trặc", "ngừng", "dừng", "hoãn", "tạm dừng", "rút lui",
  "rút vốn", "thu hồi", "trích lập", "trích lập dự phòng", "dự phòng",
  "lạm phát", "lạm phát tăng", "thắt chặt", "tăng lãi suất", "siết", "siết chặt",
  "trừng phạt", "cấm", "cấm vận", "chiến tranh", "xung đột", "đình công",
  "nhiễm bệnh", "dịch bệnh", "bùng phát", "hô biến", "sụp đổ", "sụp",
  "chết", "mất", "bị mất", "bị lừa", "lừa đảo", "gian lận", "bị khiếu nại",
  "khiếu nại", "vi phạm", "xử phạt", "phạt", "truy tố", "bị bắt", "bắt giữ",
  "từ chức", "bị sa thải", "sa thải", "cắt giảm", "giảm nhân sự", "thanh lý",
  "thất vọng", "lo ngại", "lo lắng", "đổ vỡ", "áp lực", "áp lực bán",
  "khó khăn", "khó", "gian khó", "suy thoái", "kéo dài", "tụt", "tụt giảm",
  "mất niềm tin", "niềm tin giảm", "hoang mang", "hốt giỏi", "hốt",
];

/** Negation — đứng ngay trước (≤3 từ) 1 từ tăng/giảm → đảo dấu từ đó */
export const NEGATION_WORDS: string[] = [
  "không", "chưa", "chẳng", "chửa", "đừng", "mất khả năng", "giảm khả năng",
  "dự báo không", "khả năng không", "khả năng chưa", "không còn", "không có",
];

/** Intensifier — ×1.3 trọng số từ kế tiếp (≤2 từ) */
export const INTENSIFIER_WORDS: string[] = [
  "rất", "cực", "quá", "siêu", "khá", "hơn cả", "đỉnh cao", "tột cùng",
];

// ── Scoring ──────────────────────────────────────────────────

/** Tìm vị trí từ khóa trong headline (lowercase, chuỗi con từ nguyên vẹn) */
interface WordHit {
  idx: number;
  polarity: 1 | -1;
}

const VI_LETTER = /[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/;

/**
 * Word-boundary tiếng Việt: ký tự ngay trước/sau needle KHÔNG phải chữ cái
 * (tránh "khó" khớp trong "khóa", "nợ" trong "não"...).
 */
function isWordMatch(lower: string, idx: number, needle: string): boolean {
  const end = idx + needle.length;
  const before = idx > 0 ? lower[idx - 1] : " ";
  const after = end < lower.length ? lower[end] : " ";
  return !VI_LETTER.test(before) && !VI_LETTER.test(after);
}

function findHits(
  lower: string,
  words: string[],
  polarity: 1 | -1,
): WordHit[] {
  const hits: WordHit[] = [];
  for (const w of words) {
    const needle = w.toLowerCase();
    let idx = lower.indexOf(needle);
    while (idx !== -1) {
      if (isWordMatch(lower, idx, needle)) {
        hits.push({ idx, polarity });
      }
      idx = lower.indexOf(needle, idx + needle.length);
    }
  }
  return hits;
}

/** Kiểm tra negation: có từ phủ định trong cửa sổ [idx - 30, idx] không */
function hasNegationBefore(lower: string, idx: number): boolean {
  const windowStart = Math.max(0, idx - 30);
  const window = lower.slice(windowStart, idx);
  return NEGATION_WORDS.some((n) => window.includes(n.toLowerCase()));
}

/** Kiểm tra intensifier: có từ intensifier ngay trước (≤10 ký tự + space)? */
function hasIntensifierBefore(lower: string, idx: number): boolean {
  const windowStart = Math.max(0, idx - 12);
  const window = lower.slice(windowStart, idx);
  return INTENSIFIER_WORDS.some((n) => window.includes(n.toLowerCase()));
}

/**
 * scoreHeadline — chấm 1 headline → điểm 0–1 (0.5 trung tính).
 *
 * Đếm từ tăng vs giảm (cộng trọng số intensifier ×1.3) → score −1..+1 →
 * normalize (score + 1) / 2. Negation đảo dấu từ tăng→giảm và ngược lại.
 * Không khớp từ nào → 0.5.
 */
export function scoreHeadline(headline: string): number {
  const lower = headline.toLowerCase();

  // Hits cho mỗi nhóm — từ dài hơn ưu tiên (tránh "tăng" khớp "tăng trưởng" lặp)
  const positiveHits = findHits(lower, POSITIVE_WORDS, 1).sort(
    (a, b) => b.idx - a.idx,
  );
  const negativeHits = findHits(lower, NEGATIVE_WORDS, -1).sort(
    (a, b) => b.idx - a.idx,
  );

  // Dedup: hits trùng khoảng (từ lồng nhau) — giữ hit dài nhất (xuất hiện trước)
  function dedup(hits: WordHit[]): WordHit[] {
    const result: WordHit[] = [];
    const covered = new Set<number>();
    // Sort theo idx tăng dần + độ dài giảm dần đã ở trên (idx DESC) — đảo lại
    const sorted = [...hits].sort((a, b) => a.idx - b.idx);
    for (const h of sorted) {
      // Bỏ qua hit trùng vị trí đã covered
      if (covered.has(h.idx)) continue;
      result.push(h);
      covered.add(h.idx);
    }
    return result;
  }

  const pos = dedup(positiveHits);
  const neg = dedup(negativeHits);

  let posWeight = 0;
  let negWeight = 0;
  for (const h of pos) {
    let weight = 1;
    if (hasIntensifierBefore(lower, h.idx)) weight = 1.3;
    if (hasNegationBefore(lower, h.idx)) weight = -weight; // đảo dấu
    if (weight > 0) posWeight += weight;
    else negWeight += -weight;
  }
  for (const h of neg) {
    let weight = 1;
    if (hasIntensifierBefore(lower, h.idx)) weight = 1.3;
    if (hasNegationBefore(lower, h.idx)) weight = -weight; // đảo dấu
    if (weight > 0) negWeight += weight;
    else posWeight += -weight;
  }

  // Tanh phân tách pos/neg riêng — 1 hit lệch ~0.46 khỏi 0.5; intensifier
  // ×1.3 lệch ~0.66 (lệch hơn ✓); nhiều hit cộng dồn bão hòa <1 (không cắt).
  const raw = Math.tanh(posWeight * 0.6) - Math.tanh(negWeight * 0.6);
  // Normalize −1..+1 → 0..1
  const normalized = (raw + 1) / 2;
  return Math.max(0, Math.min(1, normalized));
}
