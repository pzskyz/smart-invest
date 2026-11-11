// Test risk-mapping (B3-N24 — G1): mapping ≥7 class khớp CLASS_DEFAULTS,
// validate bắt đủ 3 loại lỗi, getRiskFactors throw class lạ.
import { describe, expect, it } from "vitest";
import {
  RISK_MAPPING,
  getRiskFactors,
  mappedAssetClasses,
  validateRiskMapping,
} from "../src/risk-mapping.js";

// CLASS_DEFAULTS Assets UI (apps/web/src/Assets.tsx) — đối chiếu thật
const CLASS_DEFAULTS_KEYS = [
  "securities",
  "crypto",
  "gold",
  "cash",
  "insurance",
  "debt",
  "real_estate",
  "loan_receivable",
  "vehicle",
  "other",
];

describe("RISK_MAPPING — G1 mapping (B3-N24)", () => {
  it("AC1: mapping đủ ≥7 class khớp CLASS_DEFAULTS thật (Assets UI)", () => {
    expect(mappedAssetClasses().length).toBeGreaterThanOrEqual(7);
    for (const cls of CLASS_DEFAULTS_KEYS) {
      expect(mappedAssetClasses()).toContain(cls);
    }
  });

  it("mapping hợp lệ — validateRiskMapping trả rỗng cho RISK_MAPPING chuẩn", () => {
    expect(validateRiskMapping()).toEqual([]);
  });

  it("mỗi class: tổng weight = 1, mỗi factor ∈ registry 5 trụ GRI", () => {
    const errors = validateRiskMapping();
    expect(errors).toEqual([]);
    // Khẳng định trực tiếp từng class
    for (const [assetClass, factors] of Object.entries(RISK_MAPPING)) {
      const total = factors.reduce((s, f) => s + f.weight, 0);
      expect(total).toBeCloseTo(1, 9);
      for (const f of factors) {
        expect(["market", "macro", "sentiment", "geopolitical", "credit"]).toContain(f.factor);
        expect(f.weight).toBeGreaterThan(0);
        expect(f.weight).toBeLessThanOrEqual(1);
      }
      void assetClass;
    }
  });

  it("getRiskFactors: trả factors đúng class; class lạ → throw unknownClass", () => {
    const sec = getRiskFactors("securities");
    expect(sec[0].factor).toBe("market");
    expect(sec[0].weight).toBe(0.6);

    expect(() => getRiskFactors("tien-ao")).toThrow();
    try {
      getRiskFactors("tien-ao");
      expect.unreachable("phải throw");
    } catch (e) {
      expect((e as { kind?: string }).kind).toBe("unknownClass");
    }
  });

  it("AC2: validate bắt đủ 3 loại lỗi (factor lạ / weight ngoài (0,1] / tổng ≠1)", () => {
    const bad: Record<string, Array<{ factor: string; weight: number }>> = {
      securities: [{ factor: "lunar", weight: 0.5 }, { factor: "market", weight: 0.5 }], // factor lạ
      crypto: [{ factor: "market", weight: 1.5 }], // weight >1
      gold: [{ factor: "macro", weight: -0.2 }], // weight ≤0
      cash: [{ factor: "macro", weight: 0.4 }, { factor: "credit", weight: 0.4 }], // tổng 0.8 ≠1
      empty: [], // rỗng → sum lỗi
    };
    const errors = validateRiskMapping(bad);
    const kinds = errors.map((e) => e.kind);
    expect(kinds).toContain("unknownFactor");
    expect(kinds).toContain("weightOutOfRange");
    expect(kinds).toContain("weightSumNotOne");
    // Kèm chi tiết assetClass để debug
    expect(errors.some((e) => "assetClass" in e && e.assetClass === "securities")).toBe(true);
  });

  it("crypto nghiêng sentiment (0.4 — tâm lý chi phối lớn), debt nghiêng credit (0.6)", () => {
    const crypto = RISK_MAPPING["crypto"];
    const cryptoSenti = crypto.find((f) => f.factor === "sentiment");
    expect(cryptoSenti?.weight).toBe(0.4);

    const debt = RISK_MAPPING["debt"];
    const debtCredit = debt.find((f) => f.factor === "credit");
    expect(debtCredit?.weight).toBe(0.6);
  });
});
