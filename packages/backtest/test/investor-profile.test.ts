// Test investor-profile (B3-N48 — J1): bảng hỏi → hồ sơ 5 bậc, PURE.
import { describe, expect, it } from "vitest";
import {
  INVESTOR_QUESTIONS,
  INVESTOR_PROFILE_BANDS,
  INVESTOR_PROFILE_DISCLAIMER,
  scoreProfile,
  type InvestorBandId,
} from "../src/investor-profile.js";

/** Map câu hỏi → option có score mong muốn (build answers đạt tổng chỉ định) */
function answersWithScores(
  scores: Array<[string, number]>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [qid, score] of scores) {
    const q = INVESTOR_QUESTIONS.find((x) => x.id === qid)!;
    // câu ràng_buoc mọi option đều score 3 (trung tính) — chọn option đầu
    const opt =
      q.options.find((o) => o.score === score) ?? q.options[0]!;
    out[qid] = opt.id;
  }
  return out;
}

/** Answers "an toàn tuyệt đối" (9 câu rủi ro score 1 + ràng buộc neutral 3) */
const ALL_1 = () => answersWithScores(INVESTOR_QUESTIONS.map((q) => [q.id, q.id === "rang_buoc" ? 3 : 1] as [string, number]));
/** Answers "chủ động tuyệt đối" (9 câu rủi ro score 5 + ràng buộc neutral 3) */
const ALL_5 = () => answersWithScores(INVESTOR_QUESTIONS.map((q) => [q.id, q.id === "rang_buoc" ? 3 : 5] as [string, number]));

describe("scoreProfile (B3-N48 — J1)", () => {
  it("AC1: pure deterministic — cùng answers 2 lần gọi deep-equal; per-question minh bạch", () => {
    const a = ALL_1();
    const r1 = scoreProfile(a);
    const r2 = scoreProfile(a);
    expect(r1).toEqual(r2);
    expect(r1.perQuestion).toHaveLength(10);
    for (const pq of r1.perQuestion) {
      const q = INVESTOR_QUESTIONS.find((x) => x.id === pq.questionId)!;
      const opt = q.options.find((o) => o.id === pq.optionId)!;
      expect(pq.score).toBe(opt.score);
      expect(pq.optionLabel).toBe(opt.label);
    }
    expect(r1.totalScore).toBe(12); // 9×1 + ràng buộc neutral 3
  });

  it("AC2: biên 5 bậc đúng — 18 Bảo thủ / 19 Thận trọng / 26-27 / 34-35 / 42-43 / 48 Chủ động", () => {
    // chấm biên: 10 câu — điều chỉnh để tổng đúng biên (câu 1-9 score 1, câu
    // rang_buoc luôn 3 → tổng = 9×1 + 3 = 12 nền; tăng từng câu để đạt biên)
    const at = (target: number): Record<string, string> => {
      // nền: mọi câu 1 trừ rang_buoc (score 3) = 12
      const scores: Array<[string, number]> = INVESTOR_QUESTIONS.map((q) => [
        q.id,
        q.id === "rang_buoc" ? 3 : 1,
      ] as [string, number]);
      let total = 12; // 9×1 + neutral 3
      // tăng dần từ câu đầu (max 5) tới khi đạt target
      for (const s of scores) {
        if (total >= target) break;
        const qid = s[0];
        if (qid === "rang_buoc") continue; // cố định 3 (biên bậc không đổi)
        const need = target - total;
        const cap = 5 - s[1];
        const up = Math.min(need, cap);
        s[1] = s[1] + up;
        total += up;
      }
      return answersWithScores(scores);
    };

    const expectBand = (t: number, id: InvestorBandId, label: string) => {
      const r = scoreProfile(at(t));
      expect(r.totalScore).toBe(t);
      expect(r.scoredBand.id).toBe(id);
      expect(r.scoredBand.label).toBe(label);
    };

    expectBand(18, "bao_thu", "Bảo thủ");
    expectBand(19, "than_trong", "Thận trọng");
    expectBand(26, "than_trong", "Thận trọng");
    expectBand(27, "can_bang", "Cân bằng");
    expectBand(34, "can_bang", "Cân bằng");
    expectBand(35, "tang_truong", "Tăng trưởng");
    expectBand(42, "tang_truong", "Tăng trưởng");
    expectBand(43, "chu_dong", "Chủ động");
    expectBand(48, "chu_dong", "Chủ động");
    // hai đầu
    expect(scoreProfile(ALL_1()).scoredBand.id).toBe("bao_thu");
    expect(scoreProfile(ALL_5()).scoredBand.id).toBe("chu_dong");
    expect(scoreProfile(ALL_1()).totalScore).toBe(12);
    expect(scoreProfile(ALL_5()).totalScore).toBe(48);
    // biên hằng khớp bảng
    expect(INVESTOR_PROFILE_BANDS.map((b) => [b.min, b.max])).toEqual([
      [12, 18],
      [19, 26],
      [27, 34],
      [35, 42],
      [43, 48],
    ]);
  });

  it("AC3: override — user tự chọn bậc khác → ghi nhận lệch + band = chosen", () => {
    const r = scoreProfile(ALL_1(), "chu_dong");
    expect(r.scoredBand.id).toBe("bao_thu");
    expect(r.band.id).toBe("chu_dong");
    expect(r.override).toEqual({ chosen: "chu_dong", scoredBand: "bao_thu" });
    expect(r.reasons.some((x) => x.includes("Bạn tự chọn bậc Chủ động"))).toBe(true);
    // chọn đúng bậc theo điểm → override ghi nhận nhưng KHÔNG phải lệch
    const r2 = scoreProfile(ALL_1(), "bao_thu");
    expect(r2.override).toEqual({ chosen: "bao_thu", scoredBand: "bao_thu" });
    expect(r2.reasons.some((x) => x.includes("Bạn tự chọn bậc"))).toBe(false);
  });

  it("AC4: ràng buộc ghi nhận — 'không crypto'/'không cổ phiếu đơn lẻ' vào constraints cho J2", () => {
    const a = ALL_1();
    a["rang_buoc"] = "khong_crypto";
    const r1 = scoreProfile(a);
    expect(r1.constraints).toContain("không crypto");
    expect(r1.constraints).not.toContain("không cổ phiếu đơn lẻ");

    const b = ALL_5();
    b["rang_buoc"] = "khong_co_phieu_don_le";
    expect(scoreProfile(b).constraints).toContain("không cổ phiếu đơn lẻ");

    const c = ALL_5();
    c["rang_buoc"] = "khong_han_che";
    expect(scoreProfile(c).constraints).toEqual([]);
  });

  it("AC5 deny-list: output KHÔNG chứa tên mã/quỹ/sản phẩm đầu tư cụ thể", () => {
    const r = scoreProfile(ALL_5(), "chu_dong");
    const all = JSON.stringify(r).toLowerCase();
    for (const w of [
      "vcb",
      "fpt",
      "ssi",
      "vndirect",
      "fireant",
      "quỹ mở",
      "etf",
      "bảo hiểm nhân thọ",
      "fmarket",
      "coin căm",
    ]) {
      expect(all).not.toContain(w);
    }
    expect(r.disclaimer).toBe(
      "Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư.",
    );
    expect(INVESTOR_PROFILE_DISCLAIMER).toContain("KHÔNG phải tư vấn đầu tư");
  });

  it("validate: thiếu câu trả lời → throw liệt kê câu; option lạ → throw rõ ràng", () => {
    const a = ALL_1();
    delete a["thoi_han"];
    expect(() => scoreProfile(a)).toThrow("Thiếu câu trả lời: thoi_han");

    const bad = ALL_1();
    bad["muc_tieu"] = "co-phieu-vcb";
    expect(() => scoreProfile(bad)).toThrow("Lựa chọn không hợp lệ");

    expect(() => scoreProfile({ ...ALL_1(), khong_ton_tai: "x" })).not.toThrow();
  });

  it("10 câu hỏi tiếng Việt đủ điều kiện spec: mục tiêu/thời hạn/mức sụt VND/thanh khoản/thu nhập/kinh nghiệm/ràng buộc", () => {
    expect(INVESTOR_QUESTIONS).toHaveLength(10);
    const ids = INVESTOR_QUESTIONS.map((q) => q.id);
    for (const id of [
      "muc_tieu",
      "thoi_han",
      "sut_gia_vnd",
      "bien_do_nam",
      "thanh_khoan",
      "thu_nhap",
      "kinh_nghiem",
      "kien_thuc",
      "phan_ung_giam",
      "rang_buoc",
    ]) {
      expect(ids).toContain(id);
    }
    // mức sụt hỏi bằng VND thật trên số dư 100 triệu
    const sut = INVESTOR_QUESTIONS.find((q) => q.id === "sut_gia_vnd")!;
    expect(sut.question).toContain("100 triệu");
    expect(sut.question).toContain("80 triệu");
    // mỗi option score 1-5, biên bậc phủ kín 10-50 liền kề
    for (const q of INVESTOR_QUESTIONS) {
      for (const o of q.options) {
        expect(o.score).toBeGreaterThanOrEqual(1);
        expect(o.score).toBeLessThanOrEqual(5);
      }
    }
  });

  it("reasons 'vì sao bạn là X' — 1 dòng mỗi câu, kèm điểm; 5 bậc đều chạm được", () => {
    const r = scoreProfile(ALL_3());
    expect(r.reasons).toHaveLength(10);
    expect(r.reasons[0]).toContain("Mục tiêu: ");
    expect(r.reasons[0]).toMatch(/\(\+3\)$/);
    // cả 5 band id đều xuất hiện được qua các bộ answers khác nhau
    const bandsHit = new Set<InvestorBandId>();
    for (const mid of [14, 22, 30, 38, 44]) {
      bandsHit.add(scoreProfile(atTotal(mid)).scoredBand.id);
    }
    expect(bandsHit.size).toBe(5);
  });
});

/** Answers đạt tổng chính xác (dùng helper của test biên) */
function ALL_3(): Record<string, string> {
  return answersWithScores(INVESTOR_QUESTIONS.map((q) => [q.id, 3] as [string, number]));
}
function atTotal(target: number): Record<string, string> {
  const scores: Array<[string, number]> = INVESTOR_QUESTIONS.map((q) => [
    q.id,
    q.id === "rang_buoc" ? 3 : 1,
  ] as [string, number]);
  let total = 12; // 9×1 + neutral 3
  for (const s of scores) {
    if (total >= target) break;
    if (s[0] === "rang_buoc") continue;
    const need = target - total;
    const cap = 5 - s[1];
    const up = Math.min(need, cap);
    s[1] = s[1] + up;
    total += up;
  }
  return answersWithScores(scores);
}

describe("trần bậc theo thời hạn (03/12)", () => {
  const all = (i: number) => Object.fromEntries(INVESTOR_QUESTIONS.map((q) => [q.id, q.options[Math.min(i, q.options.length - 1)]!.id]));
  it("điểm Chủ động + thời hạn dưới 1 năm → Thận trọng; 1–2 năm → Cân bằng; ≥ 3 năm không đổi", () => {
    const a = { ...all(4), thoi_han: "duoi_1_nam" };
    const r = scoreProfile(a);
    expect(r.band.id).toBe("than_trong");
    expect(r.horizonCap?.from).toBe(r.scoredBand.id);
    expect(r.reasons.join(" ")).toContain("Thời hạn dưới 1 năm");
    expect(scoreProfile({ ...all(4), thoi_han: "1_2_nam" }).band.id).toBe("can_bang");
    expect(scoreProfile(all(4)).horizonCap).toBeUndefined();
    expect(scoreProfile(a, "chu_dong").band.id).toBe("chu_dong"); // tự chọn bậc → tôn trọng lựa chọn
  });
});
