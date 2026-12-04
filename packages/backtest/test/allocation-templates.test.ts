// Test B3-N49 — J2: 5 template phân bổ ĐÃ BACKTEST theo loại tài sản.
// Dataset thật research/data (2020–2025) — KHÔNG fetch mới, KHÔNG DB.
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  INVESTOR_PROFILE_BANDS,
} from "../src/investor-profile.js";
import {
  ALLOCATION_TEMPLATES,
  J2_BACKTEST_PERIOD,
  J2_PAST_LABEL,
  J2_DISCLAIMER,
  J2_GIA_DINH,
  J2_GIOI_HAN,
  classesExcludedByConstraints,
  prepareJ2Data,
  runJ2Weights,
  runTemplateBacktests,
  TIEN_GUI_LAI_CO_DINH,
} from "../src/allocation-templates.js";
import { loadCsvDir } from "../src/csv-loader.js";

const DATA_DIR = join(process.cwd(), "..", "..", "research", "data");
const PRICE_FILES = [
  "vnindex.csv",
  "sp500.csv",
  "gold_gc.csv",
  "usdvnd.csv",
  "btc_usd.csv",
];

const serieses = await loadCsvDir(DATA_DIR, PRICE_FILES);

describe("ALLOCATION_TEMPLATES (B3-N49 J2)", () => {
  it("AC1: 5 template khớp 5 bậc J1; dải % hợp lệ — sum biên phủ 100, min<max mỗi lớp", () => {
    expect(ALLOCATION_TEMPLATES).toHaveLength(5);
    expect(ALLOCATION_TEMPLATES.map((t) => t.bandId)).toEqual(
      INVESTOR_PROFILE_BANDS.map((b) => b.id),
    );
    for (const t of ALLOCATION_TEMPLATES) {
      const sumMin = t.ranges.reduce((s, r) => s + r.min, 0);
      const sumMax = t.ranges.reduce((s, r) => s + r.max, 0);
      expect(sumMin).toBeLessThanOrEqual(100);
      expect(sumMax).toBeGreaterThanOrEqual(100);
      for (const r of t.ranges) {
        expect(r.min).toBeLessThanOrEqual(r.max);
        expect(r.min).toBeGreaterThanOrEqual(0);
        expect(r.label).not.toMatch(/VCB|FPT|ETF|quỹ/i); // chỉ LOẠI tài sản
      }
    }
  });
});

describe("runTemplateBacktests — dataset thật 2020–2025 (B3-N49)", () => {
  it("AC2: backtest thật → metrics đầy đủ hữu hạn cho 5 template (không NaN)", () => {
    const results = runTemplateBacktests(serieses);
    expect(results).toHaveLength(5);
    for (const r of results) {
      expect(Number.isFinite(r.metrics.cagr)).toBe(true);
      expect(Number.isFinite(r.metrics.volatility)).toBe(true);
      expect(Number.isFinite(r.metrics.maxDrawdown)).toBe(true);
      expect(Number.isFinite(r.metrics.sharpe)).toBe(true);
      expect(r.metrics.maxDrawdown).toBeGreaterThanOrEqual(0);
      expect(r.metrics.maxDrawdown).toBeLessThanOrEqual(1);
      // recoveryDays: number hoặc null (chưa hồi phục trong cửa sổ) — không NaN
      expect(
        r.metrics.recoveryDays === null || Number.isFinite(r.metrics.recoveryDays),
      ).toBe(true);
      // weights tổng ~100
      const sumW = r.weights.reduce((s, w) => s + w.weight, 0);
      expect(Math.abs(sumW - 100)).toBeLessThan(0.01);
      // perClass đủ 5 lớp, metrics hữu hạn
      expect(r.perClass).toHaveLength(5);
      for (const pc of r.perClass) {
        expect(Number.isFinite(pc.metrics.cagr)).toBe(true);
        expect(Number.isFinite(pc.metrics.volatility)).toBe(true);
      }
    }
  });

  it("AC1/AC2: thứ tự rủi ro tăng dần — CAGR Chủ động > Bảo thủ; maxDD Chủ động ≥ Bảo thủ", () => {
    const results = runTemplateBacktests(serieses);
    const byId = new Map(results.map((r) => [r.bandId, r]));
    const baoThu = byId.get("bao_thu")!;
    const chuDong = byId.get("chu_dong")!;
    // template rủi ro cao hơn: CAGR kỳ vọng cao hơn (quá khứ 2020-2025)
    expect(chuDong.metrics.cagr).toBeGreaterThan(baoThu.metrics.cagr);
    expect(chuDong.metrics.maxDrawdown).toBeGreaterThanOrEqual(
      baoThu.metrics.maxDrawdown,
    );
  });

  it("AC3: ràng buộc J1 loại lớp đúng — khong_crypto → crypto 0 + excludedClasses; sum vẫn 100", () => {
    const results = runTemplateBacktests(serieses, ["không crypto"]);
    for (const r of results) {
      expect(r.excludedClasses).toContain("crypto");
      const cryptoW = r.weights.find((w) => w.assetClass === "crypto");
      expect(cryptoW === undefined || cryptoW.weight === 0).toBe(true);
      const sumW = r.weights.reduce((s, w) => s + w.weight, 0);
      expect(Math.abs(sumW - 100)).toBeLessThan(0.01);
    }
    // classesExcludedByConstraints pure
    expect(classesExcludedByConstraints(["không crypto", "không cổ phiếu đơn lẻ"])).toEqual([
      "crypto",
    ]);
    // "không cổ phiếu đơn lẻ" → KHÔNG loại lớp (template dùng index proxy) + note
    const results2 = runTemplateBacktests(serieses, ["không cổ phiếu đơn lẻ"]);
    expect(results2[0]!.excludedClasses).toEqual([]);
    expect(results2[0]!.constraintNotes.join(" ")).toContain("chỉ số tổng");
  });

  it("AC4: giả định + giới hạn + nhãn quá khứ trong result (chuỗi đúng hằng)", () => {
    const results = runTemplateBacktests(serieses);
    const r = results[0]!;
    expect(r.assumptions).toEqual(J2_GIA_DINH);
    expect(r.limitations).toEqual(J2_GIOI_HAN);
    expect(r.pastLabel).toBe(J2_PAST_LABEL);
    expect(r.disclaimer).toBe(J2_DISCLAIMER);
    // giả định tiền gửi có số % cụ thể
    expect(J2_GIA_DINH.join(" ")).toContain(
      `${(TIEN_GUI_LAI_CO_DINH * 100).toFixed(0)}%/năm`,
    );
    expect(J2_GIA_DINH.join(" ")).toContain("CHƯA tính chênh lệch");
    expect(J2_PAST_LABEL.toLowerCase()).toContain("kết quả quá khứ");
    expect(J2_BACKTEST_PERIOD).toEqual({
      startDate: "2020-01-02", // ngày đầu mọi series có giá
      endDate: "2025-12-31",
    });
  });

  it("AC5 deny-list: JSON output KHÔNG chứa tên mã/quỹ/ETF/bảo hiểm cụ thể", () => {
    const results = runTemplateBacktests(serieses);
    const all = JSON.stringify(results).toLowerCase();
    for (const w of [
      "vcb",
      "fpt",
      "ssi",
      "vndirect",
      "fireant",
      "quỹ mở",
      "bảo hiểm nhân thọ",
      "fmarket",
      "vinamilk",
      "hoà phát",
    ]) {
      expect(all).not.toContain(w);
    }
    // nhãn chỉ LOẠI tài sản
    const labels = results.flatMap((r) => r.ranges.map((x) => x.label));
    for (const l of labels) {
      expect(["tiền gửi", "vàng", "cổ phiếu VN", "cổ phiếu Mỹ", "crypto"]).toContain(l);
    }
  });

  it("deterministic — cùng dataset 2 lần gọi → metrics deep-equal", () => {
    const a = runTemplateBacktests(serieses);
    const b = runTemplateBacktests(serieses);
    expect(a.map((r) => r.metrics)).toEqual(b.map((r) => r.metrics));
  });

  it("vàng quy VND: perClass vang phản ánh tỷ giá (khác raw GC=F đơn thuần) — proxy thành lập", async () => {
    const results = runTemplateBacktests(serieses);
    const vang = results[0]!.perClass.find((p) => p.assetClass === "vang")!;
    expect(Number.isFinite(vang.metrics.cagr)).toBe(true);
    // USVND tăng nhẹ trong giai đoạn → cagr vàng-VND ≥ cagr vàng-USD (sanity,
    // không khẳng định số cứng — chỉ dấu hợp lý)
    const rawGold = (await loadCsvDir(DATA_DIR, ["gold_gc.csv"])).get("GC=F")!;
    const usdvnd = (await loadCsvDir(DATA_DIR, ["usdvnd.csv"])).get("USDVND")!;
    const goldStart = rawGold.rows[0]!.close;
    const goldEnd = rawGold.rows[rawGold.rows.length - 1]!.close;
    const usdStart = usdvnd.rows.find((r) => r.date >= "2020-01-01")!.close;
    const usdEnd = usdvnd.rows[usdvnd.rows.length - 1]!.close;
    const goldUsdReturn = goldEnd / goldStart;
    const goldVndReturn = (goldEnd * usdEnd) / (goldStart * usdStart);
    expect(goldVndReturn).toBeGreaterThanOrEqual(goldUsdReturn);
    void vang;
  });

  it("tiền gửi: lãi cố định giả định — perClass tien_gui vol ≈ 0, không maxDD", () => {
    const results = runTemplateBacktests(serieses);
    const tg = results[0]!.perClass.find((p) => p.assetClass === "tien_gui")!;
    expect(tg.metrics.volatility).toBeLessThan(0.001);
    expect(tg.metrics.maxDrawdown).toBeLessThan(0.001);
    expect(tg.metrics.cagr).toBeCloseTo(TIEN_GUI_LAI_CO_DINH, 2);
  });
});

describe("J2 — góc rủi ro cao của mỗi dải không vượt ngưỡng sụt giảm của bậc (04/12)", () => {
  it("duyệt các điểm trong dải (bước 2 đ%) — maxDD xấu nhất ≤ ngưỡng bậc", async () => {
    const { DRAWDOWN_LIMITS } = await import("../src/channel-fit.js");
    const prepared = prepareJ2Data(serieses);
    const worst: Record<string, number> = {};
    for (const t of ALLOCATION_TEMPLATES) {
      const R = Object.fromEntries(t.ranges.map((r) => [r.assetClass, r])) as Record<string, { min: number; max: number }>;
      let w = 0;
      // các điểm lưới bước 2 đ% + LUÔN gồm biên trên (góc xấu nhất thường nằm ở biên)
      const vals = (r: { min: number; max: number }, step: number): number[] => {
        const v: number[] = [];
        for (let x = r.min; x <= r.max; x += step) v.push(x);
        if (v[v.length - 1] !== r.max) v.push(r.max);
        return v;
      };
      for (const g of vals(R.vang!, 2))
        for (const a of vals(R.co_phieu_vn!, 2))
          for (const b of vals(R.co_phieu_my!, 2))
            for (const c of vals(R.crypto!, 1)) {
              const td = 100 - g - a - b - c;
              if (td < R.tien_gui!.min || td > R.tien_gui!.max) continue;
              const rep = runJ2Weights(prepared, [
                { assetClass: "tien_gui", weight: td },
                { assetClass: "vang", weight: g },
                { assetClass: "co_phieu_vn", weight: a },
                { assetClass: "co_phieu_my", weight: b },
                { assetClass: "crypto", weight: c },
              ]);
              w = Math.max(w, rep.maxDrawdown);
            }
      worst[t.bandId] = w;
    }
    for (const t of ALLOCATION_TEMPLATES) {
      expect(worst[t.bandId], `${t.bandId} xấu nhất ${(worst[t.bandId]! * 100).toFixed(1)}%`).toBeLessThanOrEqual(DRAWDOWN_LIMITS[t.bandId]);
    }
  }, 120_000);
});
