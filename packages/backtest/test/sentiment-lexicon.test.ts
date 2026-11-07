// Test sentiment-lexicon (B3-N20 — R17b): ≥6 test theo spec.
import { describe, expect, it } from "vitest";
import {
  scoreHeadline,
  POSITIVE_WORDS,
  NEGATIVE_WORDS,
  NEGATION_WORDS,
  INTENSIFIER_WORDS,
} from "../src/index.js";

describe("sentiment-lexicon — scoreHeadline (B3-N20)", () => {
  it("AC1: lexicon đủ ≥160 từ (tăng + giảm) + negation + intensifier", () => {
    expect(POSITIVE_WORDS.length + NEGATIVE_WORDS.length).toBeGreaterThanOrEqual(160);
    expect(NEGATION_WORDS.length).toBeGreaterThanOrEqual(4);
    expect(INTENSIFIER_WORDS.length).toBeGreaterThanOrEqual(4);
  });

  it("(a) headline rõ tăng → điểm >0.6", () => {
    expect(scoreHeadline("VN-Index bứt phá, dòng tiền khớp lệnh mạnh, khối ngoại mua ròng")).toBeGreaterThan(0.6);
    expect(scoreHeadline("Công ty báo lãi, lợi nhuận tăng vượt kỳ vọng, chia cổ tức cao")).toBeGreaterThan(0.6);
  });

  it("(b) headline rõ giảm → điểm <0.4", () => {
    expect(scoreHeadline("Thị trường sụt giảm mạnh, khối ngoại bán ròng, nhà đầu tư chôn chân")).toBeLessThan(0.4);
    expect(scoreHeadline("Công ty bị kiện tụng, nợ xấu tăng, phá sản rình rập")).toBeLessThan(0.4);
  });

  it("(c) negation: 'không tăng' đảo dấu so với 'tăng'", () => {
    const positive = scoreHeadline("Cổ phiếu tăng điểm");
    const negated = scoreHeadline("Cổ phiếu không tăng điểm");
    expect(negated).toBeLessThan(positive);
    // 'không tăng' → đảo dấu thành giảm → điểm <0.5
    expect(negated).toBeLessThan(0.5);
  });

  it("(d) không từ khóa nào → 0.5 trung tính", () => {
    expect(scoreHeadline("Đây là một câu bình thường không có từ khóa tài chính nào")).toBeCloseTo(0.5);
  });

  it("score luôn nằm trong [0, 1]", () => {
    for (const h of [
      "cực kỳ bứt phá và rất tăng mạnh",
      "không lỗ, không rơi, không giảm",
      "",
      "kiện tụng kiện tụng kiện tụng",
    ]) {
      const s = scoreHeadline(h);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(1);
    }
  });

  it("intensifier tăng độ mạnh: 'rất bứt phá' lệch xa 0.5 hơn 'bứt phá'", () => {
    const plain = Math.abs(scoreHeadline("bứt phá") - 0.5);
    const intensified = Math.abs(scoreHeadline("rất bứt phá") - 0.5);
    expect(intensified).toBeGreaterThan(plain);
  });
});
