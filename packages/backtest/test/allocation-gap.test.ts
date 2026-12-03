import { describe, expect, it } from "vitest";
import {
  ALLOCATION_TEMPLATES,
  GAP_FLAG_THRESHOLD,
  J4_ASSET_CLASS_MAPPING,
  OUTSIDE_GROUP_LABELS,
  computeAllocationGap,
  mapHolding,
  type GapHolding,
  type GapInput,
  type J2AssetClass,
} from "../src/index.js";

const ASSET_CLASS_CODES = [
  "cash", "securities", "crypto", "gold", "real_estate", "vehicle", "insurance", "loan_receivable", "debt", "other",
];

/** Template CỐ ĐỊNH cho test (không phụ thuộc số liệu ALLOCATION_TEMPLATES): dải 20–35 / 5–15 / 25–40 / 15–30 / 0–10. */
const FIXED_RANGES = [
  { assetClass: "tien_gui", label: "tiền gửi", min: 20, max: 35 },
  { assetClass: "vang", label: "vàng", min: 5, max: 15 },
  { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 25, max: 40 },
  { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 15, max: 30 },
  { assetClass: "crypto", label: "crypto", min: 0, max: 10 },
] as const satisfies GapInput["template"]["ranges"];

/** Trọng số midpoint chuẩn hoá (như J2), loại các lớp bị ràng buộc. */
function templateInput(exclude: J2AssetClass[] = []): GapInput["template"] {
  const mids = FIXED_RANGES.filter((r) => !exclude.includes(r.assetClass)).map((r) => ({ assetClass: r.assetClass, m: (r.min + r.max) / 2 }));
  const sum = mids.reduce((s, x) => s + x.m, 0);
  return {
    ranges: FIXED_RANGES.map((r) => ({ ...r })),
    weights: mids.map((x) => ({ assetClass: x.assetClass, weight: (x.m / sum) * 100 })),
  };
}

const H = (assetClassCode: string, amountVND: number, currency = "VND"): GapHolding => ({ assetClassCode, currency, amountVND });
const layer = (res: ReturnType<typeof computeAllocationGap>, c: J2AssetClass) => res.layers.find((l) => l.assetClass === c)!;

describe("J4 mapping asset_class → 5 lớp J2", () => {
  it("phủ đủ 10 asset_class của DB", () => {
    for (const code of ASSET_CLASS_CODES) {
      expect(J4_ASSET_CLASS_MAPPING.some((m) => m.assetClassCode === code), code).toBe(true);
    }
  });
  it("mapping đúng spec", () => {
    expect(mapHolding({ assetClassCode: "cash", currency: "VND" })).toEqual({ kind: "layer", layer: "tien_gui" });
    expect(mapHolding({ assetClassCode: "gold", currency: "SJC" })).toEqual({ kind: "layer", layer: "vang" });
    expect(mapHolding({ assetClassCode: "crypto", currency: "USD" })).toEqual({ kind: "layer", layer: "crypto" });
    expect(mapHolding({ assetClassCode: "securities", currency: "VND" })).toEqual({ kind: "layer", layer: "co_phieu_vn" });
    expect(mapHolding({ assetClassCode: "securities", currency: "USD" })).toEqual({ kind: "layer", layer: "co_phieu_my" });
    expect(mapHolding({ assetClassCode: "securities", currency: "usd" })).toEqual({ kind: "layer", layer: "co_phieu_my" });
    for (const [code, group] of [["real_estate", "bat_dong_san"], ["vehicle", "phuong_tien"], ["insurance", "bao_hiem"], ["loan_receivable", "cho_vay_phai_thu"], ["other", "khac"]] as const) {
      expect(mapHolding({ assetClassCode: code, currency: "VND" })).toEqual({ kind: "outside", group });
    }
    expect(mapHolding({ assetClassCode: "debt", currency: "VND" })).toEqual({ kind: "liability" });
    // mã lạ → ngoài phạm vi, không văng lỗi
    expect(mapHolding({ assetClassCode: "zzz", currency: "VND" })).toEqual({ kind: "outside", group: "khac" });
  });
  it("mọi luật có ghi chú 'why'", () => {
    for (const m of J4_ASSET_CLASS_MAPPING) expect(m.note.length).toBeGreaterThan(10);
  });
});

describe("computeAllocationGap — biên", () => {
  it("trong dải → lệch 0, không cờ, adjust 0", () => {
    // cân bằng: tiền gửi 20–35, vàng 5–15, VN 25–40, Mỹ 15–30, crypto 0–10
    const res = computeAllocationGap({
      holdings: [H("cash", 28), H("gold", 10), H("securities", 32), H("securities", 25, "USD"), H("crypto", 5)],
      template: templateInput(),
    });
    expect(res.state).toBe("ok");
    expect(res.denominatorVND).toBe(100);
    for (const l of res.layers) {
      expect(l.status).toBe("in_band");
      expect(l.gapPoints).toBe(0);
      expect(l.adjustVND).toBe(0);
      expect(l.flagged).toBe(false);
    }
    expect(res.flaggedCount).toBe(0);
  });

  it("đúng mép dải = trong dải (biên)", () => {
    const res = computeAllocationGap({
      holdings: [H("cash", 35), H("gold", 5), H("securities", 25), H("securities", 25, "USD"), H("crypto", 10)],
      template: templateInput(),
    });
    expect(layer(res, "tien_gui").status).toBe("in_band");
    expect(layer(res, "vang").status).toBe("in_band");
    expect(layer(res, "crypto").status).toBe("in_band");
  });

  it("trên dải: lệch so với MÉP GẦN NHẤT, VND để về mép, cờ khi > 5 điểm", () => {
    // tiền gửi 60% (dải 20–35) → trên 25 điểm; còn lại chia 4 lớp
    const res = computeAllocationGap({
      holdings: [H("cash", 600_000_000), H("gold", 100_000_000), H("securities", 150_000_000), H("securities", 100_000_000, "USD"), H("crypto", 50_000_000)],
      template: templateInput(),
    });
    const td = layer(res, "tien_gui");
    expect(td.status).toBe("above");
    expect(td.currentPct).toBeCloseTo(60, 9);
    expect(td.gapPoints).toBeCloseTo(25, 9);
    expect(td.adjustVND).toBeCloseTo(-250_000_000, 3); // bớt: 35% × 1 tỷ − 600tr
    expect(td.flagged).toBe(true);
    expect(td.message).toContain("bớt khoảng 250.000.000 VND");
    expect(td.message).toContain("lệch so với phân bổ BẠN chọn");
    expect(td.message).toContain("tiền gửi");
  });

  it("dưới dải: gapPoints âm, adjust dương ('thêm')", () => {
    // VN chỉ 10% (dải 25–40)
    const res = computeAllocationGap({
      holdings: [H("cash", 30), H("gold", 10), H("securities", 10), H("securities", 40, "USD"), H("crypto", 10)],
      template: templateInput(),
    });
    const vn = layer(res, "co_phieu_vn");
    expect(vn.status).toBe("below");
    expect(vn.gapPoints).toBeCloseTo(-15, 9);
    expect(vn.adjustVND).toBeCloseTo(15, 9);
    expect(vn.flagged).toBe(true);
    expect(vn.message).toContain("thêm khoảng");
  });

  it("lệch đúng 5 điểm → KHÔNG cờ (chỉ cờ khi > 5); 5,01 → cờ", () => {
    const mk = (cash: number) =>
      computeAllocationGap({
        holdings: [H("cash", cash), H("gold", 10), H("securities", 30), H("securities", 25, "USD"), H("crypto", 5)],
        template: templateInput(),
      });
    // tổng = cash + 70. Cần tỷ trọng tiền gửi = 40% → cash = 70*40/60
    const exactly5 = mk((70 * 40) / 60);
    expect(layer(exactly5, "tien_gui").gapPoints).toBeCloseTo(5, 9);
    expect(layer(exactly5, "tien_gui").flagged).toBe(false);
    const over = mk((70 * 40.1) / 59.9);
    expect(layer(over, "tien_gui").flagged).toBe(true);
    expect(GAP_FLAG_THRESHOLD).toBe(5);
  });

  it("toàn tiền gửi: các lớp khác dưới dải; tổng lệch hợp lý", () => {
    const res = computeAllocationGap({ holdings: [H("cash", 1_000_000)], template: templateInput() });
    expect(layer(res, "tien_gui").currentPct).toBe(100);
    expect(layer(res, "tien_gui").status).toBe("above");
    expect(layer(res, "vang").status).toBe("below");
    expect(layer(res, "co_phieu_vn").status).toBe("below");
    expect(layer(res, "crypto").status).toBe("in_band"); // dải 0–10, hiện 0
    // tiền gửi (+65), cổ phiếu VN (−25), cổ phiếu Mỹ (−15) bị cờ; vàng lệch đúng 5 → không cờ
    expect(res.flaggedCount).toBe(3);
    expect(layer(res, "vang").flagged).toBe(false);
  });

  it("chỉ BĐS → mẫu số 0, xử lý graceful (không NaN), BĐS hiển thị riêng", () => {
    const res = computeAllocationGap({ holdings: [H("real_estate", 2_000_000_000)], template: templateInput() });
    expect(res.state).toBe("no_in_scope");
    expect(res.denominatorVND).toBe(0);
    expect(res.outside).toEqual([{ group: "bat_dong_san", label: OUTSIDE_GROUP_LABELS.bat_dong_san, amountVND: 2_000_000_000 }]);
    for (const l of res.layers) {
      expect(Number.isFinite(l.currentPct)).toBe(true);
      expect(Number.isFinite(l.gapPoints)).toBe(true);
      expect(Number.isFinite(l.adjustVND)).toBe(true);
      expect(l.flagged).toBe(false);
    }
  });

  it("không có tài sản → state empty", () => {
    const res = computeAllocationGap({ holdings: [], template: templateInput() });
    expect(res.state).toBe("empty");
    expect(res.layers).toHaveLength(5);
    expect(res.flaggedCount).toBe(0);
  });

  it("nhóm ngoài phạm vi KHÔNG vào mẫu số; nợ phải trả hiển thị riêng, KHÔNG trừ mẫu số", () => {
    const base = computeAllocationGap({ holdings: [H("cash", 100)], template: templateInput() });
    const withExtra = computeAllocationGap({
      holdings: [H("cash", 100), H("real_estate", 900), H("vehicle", 50), H("insurance", 20), H("loan_receivable", 30), H("other", 10), H("debt", 500)],
      template: templateInput(),
    });
    expect(withExtra.denominatorVND).toBe(100);
    expect(layer(withExtra, "tien_gui").currentPct).toBe(layer(base, "tien_gui").currentPct);
    expect(withExtra.outside.map((o) => o.group).sort()).toEqual(["bao_hiem", "bat_dong_san", "cho_vay_phai_thu", "khac", "phuong_tien"]);
    expect(withExtra.outside.find((o) => o.group === "bat_dong_san")!.amountVND).toBe(900);
    expect(withExtra.liabilities.amountVND).toBe(500);
  });

  it("tiền tệ USD: chứng khoán USD vào lớp cổ phiếu Mỹ, VND vào cổ phiếu VN (giả định có trong why/mapping)", () => {
    const res = computeAllocationGap({
      holdings: [H("securities", 300, "VND"), H("securities", 700, "USD")],
      template: templateInput(),
    });
    expect(layer(res, "co_phieu_vn").amountVND).toBe(300);
    expect(layer(res, "co_phieu_my").amountVND).toBe(700);
    expect(res.why.some((w) => w.text.includes("GIẢ ĐỊNH theo tiền tệ"))).toBe(true);
    expect(res.mapping.some((m) => m.note.includes("GIẢ ĐỊNH theo tiền tệ"))).toBe(true);
  });

  it("unpriced: tách riêng, ghi số lượng + lý do, KHÔNG vào mẫu số; chỉ unpriced → không 'empty'", () => {
    const res = computeAllocationGap({
      holdings: [H("cash", 100)],
      template: templateInput(),
      unpriced: { count: 2, reason: "thiếu tỷ giá" },
    });
    expect(res.denominatorVND).toBe(100);
    expect(res.unpriced).toEqual({ count: 2, reason: "thiếu tỷ giá" });
    expect(res.why.some((w) => w.text.includes("2 tài sản") && w.text.includes("thiếu tỷ giá"))).toBe(true);
    const only = computeAllocationGap({ holdings: [], template: templateInput(), unpriced: { count: 1, reason: "x" } });
    expect(only.state).toBe("no_in_scope");
    // count 0 → null
    expect(computeAllocationGap({ holdings: [H("cash", 1)], template: templateInput(), unpriced: { count: 0, reason: "x" } }).unpriced).toBeNull();
  });

  it("giá trị ≤ 0 hoặc NaN bị bỏ qua", () => {
    const res = computeAllocationGap({ holdings: [H("cash", 0), H("gold", -5), H("crypto", Number.NaN), H("cash", 10)], template: templateInput() });
    expect(res.denominatorVND).toBe(10);
  });

  it("lớp bị loại theo ràng buộc: dải hiệu lực 0, có giá trị → trên dải + ghi chú", () => {
    const res = computeAllocationGap({
      holdings: [H("cash", 50), H("crypto", 50)],
      template: templateInput(["crypto"]),
    });
    const c = layer(res, "crypto");
    expect(c.excluded).toBe(true);
    expect(c.range).toEqual({ min: 0, max: 0 });
    expect(c.status).toBe("above");
    expect(c.message).toContain("bị loại theo ràng buộc");
  });
});

describe("nghiêng GRI bật / tắt", () => {
  const tpl = templateInput();
  const orig = tpl.weights;
  // nghiêng: vang +5, co_phieu_vn −5
  const adj = orig.map((w) =>
    w.assetClass === "vang" ? { ...w, weight: w.weight + 5 } : w.assetClass === "co_phieu_vn" ? { ...w, weight: w.weight - 5 } : w,
  );
  const holdings = [H("cash", 28), H("gold", 18), H("securities", 27), H("securities", 22, "USD"), H("crypto", 5)];

  it("tắt: so với dải gốc (vàng 18% > 15 → trên dải)", () => {
    const res = computeAllocationGap({ holdings, template: tpl, tilt: { applied: false, originalWeights: orig, adjustedWeights: orig } });
    expect(res.tiltApplied).toBe(false);
    expect(layer(res, "vang").status).toBe("above");
    expect(layer(res, "vang").range).toEqual({ min: 5, max: 15 });
  });

  it("bật: dải dịch theo điều chỉnh (+5 vàng → 10–20; −5 VN → 20–35) → vàng 18% trong dải", () => {
    const res = computeAllocationGap({ holdings, template: tpl, tilt: { applied: true, originalWeights: orig, adjustedWeights: adj } });
    expect(res.tiltApplied).toBe(true);
    const v = layer(res, "vang");
    expect(v.range).toEqual({ min: 10, max: 20 });
    expect(v.status).toBe("in_band");
    expect(v.targetPct).toBeCloseTo(orig.find((w) => w.assetClass === "vang")!.weight + 5, 9);
    expect(layer(res, "co_phieu_vn").range).toEqual({ min: 20, max: 35 });
    expect(res.why.some((w) => w.subject === "Nghiêng theo GRI" && w.text.includes("BẬT"))).toBe(true);
  });
});

describe("chạy trên 5 template J2 thật", () => {
  it("mỗi bậc: 5 lớp, dải khớp template, không NaN", () => {
    for (const t of ALLOCATION_TEMPLATES) {
      const mids = t.ranges.map((r) => ({ assetClass: r.assetClass, weight: ((r.min + r.max) / 2) }));
      const res = computeAllocationGap({
        holdings: [H("cash", 100), H("gold", 50), H("securities", 80)],
        template: { ranges: t.ranges, weights: mids },
      });
      expect(res.layers.map((l) => l.assetClass)).toEqual(t.ranges.map((r) => r.assetClass));
      for (const l of res.layers) expect(Number.isFinite(l.gapPoints)).toBe(true);
    }
  });
});

describe("wording + deny-list toàn output", () => {
  const scenarios: GapInput[] = [
    { holdings: [H("cash", 600), H("gold", 100), H("securities", 150), H("securities", 100, "USD"), H("crypto", 50), H("real_estate", 5000), H("debt", 100), H("vehicle", 1), H("insurance", 1), H("loan_receivable", 1), H("other", 1)], template: templateInput(), unpriced: { count: 1, reason: "thiếu tỷ giá" } },
    { holdings: [], template: templateInput() },
    { holdings: [H("real_estate", 1)], template: templateInput() },
  ];
  const SKU = ["vcb", "fpt", "ssi", "vndirect", "fireant", "quỹ mở", "bảo hiểm nhân thọ", "fmarket", "vinamilk", "hoà phát", "etf", "vn30", "btc", "bitcoin", "sjc"];
  const ADVICE = [/\bmua\b/i, /\bbán\b/i, /\bnên\b/i, /khuyến nghị/i, /\bkhuyên\b/i, /\bchốt lời\b/i, /\bcắt lỗ\b/i];

  it("JSON toàn bộ output không chứa tên mã/quỹ/sản phẩm và không có từ mua/bán/nên/khuyến nghị", () => {
    for (const input of scenarios) {
      const text = JSON.stringify(computeAllocationGap(input));
      const low = text.toLowerCase();
      for (const w of SKU) expect(low, w).not.toContain(w);
      for (const re of ADVICE) {
        // disclaimer có cụm 'KHÔNG phải tư vấn' — cho phép; các từ cấm không được xuất hiện ở bất kỳ đâu
        expect(text, String(re)).not.toMatch(re);
      }
    }
  });

  it("deterministic (cùng input → cùng output)", () => {
    expect(computeAllocationGap(scenarios[0]!)).toEqual(computeAllocationGap(scenarios[0]!));
  });

  it("disclaimer 'không phải tư vấn đầu tư' luôn có", () => {
    expect(computeAllocationGap(scenarios[1]!).disclaimer).toContain("KHÔNG phải tư vấn đầu tư");
  });
});
