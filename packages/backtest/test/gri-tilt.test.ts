// Test B3-N50 — J3: quy tắc nghiêng theo GRI CÓ LÝ DO.
// Dataset thật research/data (2020–2025) — KHÔNG fetch mới, KHÔNG DB.
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GRI_TILT_RULES,
  applyGriTilt,
  clampToRanges,
  runGriTilt,
} from "../src/gri-tilt.js";
import { loadCsvDir } from "../src/csv-loader.js";
import { ALLOCATION_TEMPLATES } from "../src/allocation-templates.js";

const DATA_DIR = join(process.cwd(), "..", "..", "research", "data");
const PRICE_FILES = ["vnindex.csv", "sp500.csv", "gold_gc.csv", "usdvnd.csv", "btc_usd.csv"];
const serieses = await loadCsvDir(DATA_DIR, PRICE_FILES);

const CB_WEIGHTS = [
  { assetClass: "co_phieu_vn" as const, weight: 22.5 },
  { assetClass: "co_phieu_my" as const, weight: 15 },
  { assetClass: "tien_gui" as const, weight: 47.5 },
  { assetClass: "vang" as const, weight: 15 },
];

describe("GRI_TILT_RULES + applyGriTilt (B3-N50 J3 — AC1)", () => {
  it("AC1: quy tắc theo band — Nguy cơ cao/Khủng hoảng CÓ; An toàn/Cảnh giác KHÔNG; deltas đối xứng", () => {
    expect(GRI_TILT_RULES.filter((r) => r.bandId === "nguy_co_cao").length).toBeGreaterThan(0);
    expect(GRI_TILT_RULES.filter((r) => r.bandId === "khung_hoang").length).toBeGreaterThan(0);
    expect(GRI_TILT_RULES.filter((r) => r.bandId === "an_toan")).toEqual([]);
    expect(GRI_TILT_RULES.filter((r) => r.bandId === "canh_giac")).toEqual([]);
    for (const band of ["nguy_co_cao", "khung_hoang"] as const) {
      const sum = GRI_TILT_RULES.filter((r) => r.bandId === band).reduce((s, r) => s + r.delta, 0);
      expect(sum).toBe(0);
    }
    // Khủng hoảng phòng thủ MẠNH HƠN: tổng cổ phiếu −20 vs −10
    const cphiSum = (b: "nguy_co_cao" | "khung_hoang") =>
      GRI_TILT_RULES.filter((r) => r.bandId === b && r.assetClass.startsWith("co_phieu")).reduce(
        (s, r) => s + r.delta,
        0,
      );
    expect(Math.abs(cphiSum("khung_hoang"))).toBeGreaterThan(Math.abs(cphiSum("nguy_co_cao")));
  });

  it("applyGriTilt: delta đúng lớp (VN −10, TG +6, vàng +4; cổ phiếu Mỹ không còn trong phân bổ) + sum 100; band không quy tắc → nguyên vẹn", () => {
    const { weights: adj, rules } = applyGriTilt(CB_WEIGHTS, "nguy_co_cao");
    expect(rules).toHaveLength(3);
    const get = (ac: string) => adj.find((w) => w.assetClass === ac)!.weight;
    expect(get("co_phieu_vn")).toBeCloseTo(12.5, 4);
    expect(get("co_phieu_my")).toBeCloseTo(15, 4); // không bị tilt (04/12: bỏ cổ phiếu Mỹ khỏi quy tắc)
    expect(get("tien_gui")).toBeCloseTo(53.5, 4);
    expect(get("vang")).toBeCloseTo(19, 4);
    expect(Math.abs(adj.reduce((s, w) => s + w.weight, 0) - 100)).toBeLessThan(0.01);
    const noRule = applyGriTilt(CB_WEIGHTS, "an_toan");
    expect(noRule.rules).toEqual([]);
    expect(noRule.weights).toBe(CB_WEIGHTS);
  });

  it("biên clamp: weights cổ phiếu nhỏ tilt khung_hoang → clamp ≥0 + chuẩn hoá 100", () => {
    const small = [
      { assetClass: "co_phieu_vn" as const, weight: 4 },
      { assetClass: "co_phieu_my" as const, weight: 4 },
      { assetClass: "tien_gui" as const, weight: 70 },
      { assetClass: "vang" as const, weight: 22 },
    ];
    const { weights: adj } = applyGriTilt(small, "khung_hoang");
    for (const w of adj) {
      expect(w.weight).toBeGreaterThanOrEqual(0);
    }
    expect(Math.abs(adj.reduce((s, w) => s + w.weight, 0) - 100)).toBeLessThan(0.01);
    // cổ phiếu clamp về 0 (4-10 < 0)
    expect(adj.find((w) => w.assetClass === "co_phieu_vn")!.weight).toBe(0);
  });
});

describe("runGriTilt — guard + backtest có/không (dataset thật)", () => {
  it("AC2: GRI stale → KHÔNG nghiêng + reason 'dữ liệu cũ' + weights = template gốc", () => {
    const r = runGriTilt({
      bandId: "can_bang",
      griBandId: "khung_hoang",
      stale: true,
      priceData: serieses,
    });
    expect(r.applied).toBe(false);
    expect(r.reasons.join(" ")).toContain("dữ liệu cũ");
    expect(r.adjustedWeights).toEqual(r.originalWeights);
    expect(r.backtestWith).toEqual(r.backtestWithout);
  });

  it("AC5: công tắc enabled=false → không nghiêng + reason công tắc", () => {
    const r = runGriTilt({
      bandId: "can_bang",
      griBandId: "nguy_co_cao",
      enabled: false,
      priceData: serieses,
    });
    expect(r.applied).toBe(false);
    expect(r.reasons.join(" ")).toContain("TẮT");
    expect(r.adjustedWeights).toEqual(r.originalWeights);
  });

  it("AC1: band An toàn/Cảnh giác → không nghiêng + reason giữ template gốc", () => {
    for (const band of ["an_toan", "canh_giac"] as const) {
      const r = runGriTilt({ bandId: "can_bang", griBandId: band, priceData: serieses });
      expect(r.applied).toBe(false);
      expect(r.reasons.join(" ")).toContain("không quy tắc nghiêng");
      expect(r.adjustedWeights).toEqual(r.originalWeights);
    }
  });

  it("AC3/AC4: Nguy cơ cao → áp dụng — 3 reasons quy tắc (+ lý do kẹp dải nếu có); backtest có/không hữu hạn; sum 100", () => {
    const r = runGriTilt({ bandId: "can_bang", griBandId: "nguy_co_cao", priceData: serieses });
    expect(r.applied).toBe(true);
    const tiltReasons = r.reasons.filter((x) => !x.startsWith("Kẹp vào dải"));
    expect(tiltReasons).toHaveLength(3);
    for (const reason of tiltReasons) {
      expect(reason).toContain("Nguy cơ cao");
    }
    expect(r.adjustedWeights).not.toEqual(r.originalWeights);
    const sum = r.adjustedWeights.reduce((s, w) => s + w.weight, 0);
    expect(Math.abs(sum - 100)).toBeLessThan(0.01);
    expect(Number.isFinite(r.backtestWith.cagr)).toBe(true);
    expect(Number.isFinite(r.backtestWithout.cagr)).toBe(true);
    expect(r.backtestWith.maxDrawdown).toBeGreaterThanOrEqual(0);
    expect(r.pastLabel.toLowerCase()).toContain("kết quả quá khứ");
    expect(r.disclaimer).toContain("KHÔNG phải tư vấn đầu tư");
  });

  it("AC4: Khủng hoảng phòng thủ mạnh hơn — tổng cổ phiếu giảm (tối đa 20 điểm %, kẹp theo dải bậc) + tiền gửi/vàng tăng", () => {
    const r = runGriTilt({
      bandId: "tang_truong",
      griBandId: "khung_hoang",
      priceData: serieses,
    });
    expect(r.applied).toBe(true);
    const get = (ac: string) => r.adjustedWeights.find((w) => w.assetClass === ac)!.weight;
    const orig = (ac: string) => r.originalWeights.find((w) => w.assetClass === ac)!.weight;
    const drop = orig("co_phieu_vn") + orig("co_phieu_my") - (get("co_phieu_vn") + get("co_phieu_my"));
    expect(drop).toBeGreaterThan(5);
    expect(drop).toBeLessThanOrEqual(20 + 1e-6);
    expect(get("tien_gui")).toBeGreaterThan(orig("tien_gui"));
    expect(get("vang")).toBeGreaterThan(orig("vang"));
    expect(Number.isFinite(r.backtestWith.cagr)).toBe(true);
  });

  it("constraints J1 truyền tiếp — khong_crypto loại lớp + tilt vẫn áp; sum 100", () => {
    const r = runGriTilt({
      bandId: "chu_dong",
      griBandId: "nguy_co_cao",
      constraints: ["không crypto"],
      priceData: serieses,
    });
    expect(r.excludedClasses).toContain("crypto");
    expect(r.originalWeights.find((w) => w.assetClass === "crypto")).toBeUndefined();
    expect(r.applied).toBe(true);
    const sum = r.adjustedWeights.reduce((s, w) => s + w.weight, 0);
    expect(Math.abs(sum - 100)).toBeLessThan(0.01);
  });

  it("AC5 deny-list: output KHÔNG chứa tên mã/quỹ/ETF/bảo hiểm cụ thể", () => {
    const r = runGriTilt({ bandId: "chu_dong", griBandId: "khung_hoang", priceData: serieses });
    const all = JSON.stringify(r).toLowerCase();
    for (const w of [
      "vcb",
      "fpt",
      "quỹ mở",
      "etf",
      "bảo hiểm nhân thọ",
      "fmarket",
      "vinamilk",
    ]) {
      expect(all).not.toContain(w);
    }
  });
});

describe("J3 kẹp dải bậc (sửa 03/12 — trước đó 13/20 tổ hợp ra ngoài dải)", () => {
  it("clampToRanges giữ tổng 100 và mọi lớp trong [min, max]", () => {
    const ranges = [
      { assetClass: "tien_gui" as const, min: 50, max: 70 },
      { assetClass: "vang" as const, min: 10, max: 20 },
      { assetClass: "co_phieu_vn" as const, min: 10, max: 30 },
    ];
    const out = clampToRanges(
      [
        { assetClass: "tien_gui", weight: 80 },
        { assetClass: "vang", weight: 20 },
        { assetClass: "co_phieu_vn", weight: 0 },
      ],
      ranges,
    );
    expect(out.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(100, 6);
    expect(out.find((x) => x.assetClass === "tien_gui")!.weight).toBe(70);
    expect(out.find((x) => x.assetClass === "co_phieu_vn")!.weight).toBeGreaterThanOrEqual(10);
  });

  it("runGriTilt: mọi bậc × Nguy cơ cao/Khủng hoảng × có/không crypto → trong dải + tổng 100", () => {
    for (const t of ALLOCATION_TEMPLATES)
      for (const g of ["nguy_co_cao", "khung_hoang"] as const)
        for (const constraints of [[], ["không crypto"]]) {
          const r = runGriTilt({ bandId: t.bandId, griBandId: g, constraints, priceData: serieses });
          expect(r.adjustedWeights.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(100, 2);
          for (const w of r.adjustedWeights) {
            const range = t.ranges.find((x) => x.assetClass === w.assetClass)!;
            expect(w.weight).toBeGreaterThanOrEqual(range.min - 1e-3);
            expect(w.weight).toBeLessThanOrEqual(range.max + 1e-3);
          }
        }
  });

  it("khi phải kẹp → thêm 1 lý do có số + dải", () => {
    const r = runGriTilt({ bandId: "chu_dong", griBandId: "khung_hoang", priceData: serieses });
    const last = r.reasons[r.reasons.length - 1]!;
    expect(last).toContain("Kẹp vào dải của bậc hồ sơ");
    expect(last).toMatch(/dải \d+–\d+%/);
  });
});
