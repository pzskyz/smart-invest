// K1a — engine "Kênh nào hợp với TÔI" (channel-fit): biên nhãn, measured=false, ràng buộc, hạ bậc,
// GRI chỉ thêm ngữ cảnh, thứ tự cố định, đo trên dữ liệu thật, deny-list toàn output.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import type { PriceSeries } from "@smart-invest/shared";
import {
  CAN_NHAC_MULTIPLIER,
  CHANNELS,
  CHANNEL_FIT_DISCLAIMER,
  DRAWDOWN_LIMITS,
  INVESTOR_PROFILE_BANDS,
  INVESTOR_QUESTIONS,
  K1_PRICE_FILES,
  SAVINGS_RATES,
  fitChannels,
  fitProfileFromJ1,
  findResearchDataDir,
  loadCsvDir,
  measureChannels,
  scoreProfile,
  type ChannelId,
  type ChannelMeasure,
  type FitProfile,
  type InvestorBandId,
} from "../src/index.js";

function mk(id: ChannelId, o: Partial<ChannelMeasure> = {}): ChannelMeasure {
  const base = CHANNELS.find((c) => c.id === id)!;
  return {
    ...base,
    volAnn: 0.1,
    maxDrawdown: 0.1,
    worstYear: { year: 2022, ret: -0.05 },
    cagr: 0.08,
    measured: true,
    period: { startDate: "2020-01-02", endDate: "2025-12-31" },
    pastLabel: "q",
    ...o,
  };
}
const profile = (o: Partial<FitProfile> = {}): FitProfile => ({
  bandId: "can_bang",
  volTolerance: null,
  horizonUnderOneYear: false,
  needsLiquidity: false,
  constraints: [],
  ...o,
});
const one = (m: ChannelMeasure, p: FitProfile, extra: Record<string, unknown> = {}) =>
  fitChannels({ profile: p, channels: [m], ...extra }).items[0]!;

describe("K1a — biên 3 nhãn theo ngưỡng band", () => {
  it("hằng DRAWDOWN_LIMITS đúng đặc tả", () => {
    expect(DRAWDOWN_LIMITS).toEqual({ bao_thu: 0.05, than_trong: 0.1, can_bang: 0.2, tang_truong: 0.35, chu_dong: 0.5 });
    expect(CAN_NHAC_MULTIPLIER).toBe(1.5);
  });

  for (const b of INVESTOR_PROFILE_BANDS) {
    it(`${b.id}: ≤ ngưỡng → khớp; ≤ 1,5× → cân nhắc; > 1,5× → lệch (kể cả sát biên)`, () => {
      const L = DRAWDOWN_LIMITS[b.id];
      const p = profile({ bandId: b.id });
      expect(one(mk("vang", { maxDrawdown: L }), p).fit).toBe("khop");
      expect(one(mk("vang", { maxDrawdown: L + 0.001 }), p).fit).toBe("can_nhac");
      expect(one(mk("vang", { maxDrawdown: L * 1.5 }), p).fit).toBe("can_nhac");
      expect(one(mk("vang", { maxDrawdown: L * 1.5 + 0.001 }), p).fit).toBe("lech");
    });
  }

  it("lý do có SỐ cụ thể (sụt giảm, ngưỡng, kỳ đo)", () => {
    const r = one(mk("crypto", { maxDrawdown: 0.38 }), profile()).reasons.join(" ");
    expect(r).toContain("−38,0%");
    expect(r).toContain("20%");
    expect(r).toContain("2020–2025");
    expect(r).toContain("của bậc Cân bằng");
  });
});

describe("K1a — hai kiểm: sụt giảm sâu nhất (theo band) + biến động/năm (theo số người dùng chọn)", () => {
  it("maxDrawdown luôn so với ngưỡng band, KHÔNG bị số người dùng thay đổi", () => {
    const m = mk("vang", { maxDrawdown: 0.25, volAnn: 0.05 });
    expect(one(m, profile({ bandId: "bao_thu", volTolerance: 0.3 })).fit).toBe("lech"); // dd 25% > 7,5%
    const r = fitChannels({ profile: profile({ bandId: "bao_thu", volTolerance: 0.3 }), channels: [m] });
    expect(r.drawdownLimit).toBe(0.05);
    expect(r.volLimit).toBe(0.3);
  });
  it("vol thấp nhưng sụt giảm sâu vẫn bị lệch; vol cao nhưng sụt giảm nông vẫn bị hạ bởi kiểm vol", () => {
    expect(one(mk("vang", { volAnn: 0.17, maxDrawdown: 0.4 }), profile({ volTolerance: 0.2 })).fit).toBe("lech");
    expect(one(mk("vang", { volAnn: 0.5, maxDrawdown: 0.05 }), profile({ volTolerance: 0.2 })).fit).toBe("lech");
    expect(one(mk("vang", { volAnn: 0.25, maxDrawdown: 0.05 }), profile({ volTolerance: 0.2 })).fit).toBe("can_nhac");
  });
  it("nhãn cuối = nhãn XẤU HƠN của hai kiểm; lý do ghi CẢ HAI với số", () => {
    const r = one(mk("vang", { volAnn: 0.175, maxDrawdown: 0.194 }), profile({ bandId: "can_bang", volTolerance: 0.2 }));
    expect(r.fit).toBe("khop");
    const txt = r.reasons.join(" | ");
    expect(txt).toContain("Biến động năm 17,5% ≤ mức 20% bạn chọn");
    expect(txt).toContain("Sụt giảm sâu nhất 2020–2025: −19,4% ≤ ngưỡng 20% của bậc Cân bằng");
  });
  it("biên kiểm vol: ≤ mức khớp; ≤1,5× cân nhắc; >1,5× lệch", () => {
    const p = profile({ volTolerance: 0.2 });
    const v = (x: number) => one(mk("vang", { volAnn: x, maxDrawdown: 0 }), p).fit;
    expect(v(0.2)).toBe("khop");
    expect(v(0.201)).toBe("can_nhac");
    expect(v(0.3)).toBe("can_nhac");
    expect(v(0.301)).toBe("lech");
  });
  it("không có số vol (null / '>30%') → bỏ kiểm vol; kênh chưa đo cũng không kiểm", () => {
    const m = mk("crypto", { volAnn: 0.9, maxDrawdown: 0.01 });
    const r = fitChannels({ profile: profile({ volTolerance: null }), channels: [m] });
    expect(r.volLimit).toBeNull();
    expect(r.items[0]!.fit).toBe("khop");
    expect(r.items[0]!.reasons.join(" ")).not.toContain("Biến động năm");
  });
  it("fitProfileFromJ1 map câu bien_do_nam → volTolerance; 'trên 30%' không có số → null (bỏ kiểm vol)", () => {
    const base: Record<string, string> = {};
    for (const q of INVESTOR_QUESTIONS) base[q.id] = q.options[2]!.id;
    const expected: Record<string, number | null> = { "5_phan_tram": 0.05, "10_phan_tram": 0.1, "20_phan_tram": 0.2, "30_phan_tram": 0.3, tren_30: null };
    const q = INVESTOR_QUESTIONS.find((x) => x.id === "bien_do_nam")!;
    expect(q.options.map((o) => o.id).sort()).toEqual(Object.keys(expected).sort()); // đổi câu hỏi → test đỏ
    for (const o of q.options) {
      const fp = fitProfileFromJ1(scoreProfile({ ...base, bien_do_nam: o.id }));
      expect(fp.volTolerance).toBe(expected[o.id]);
    }
  });

  it("fitProfileFromJ1: thời hạn <1 năm, cần rút tiền, ràng buộc, bậc override", () => {
    const base: Record<string, string> = {};
    for (const q of INVESTOR_QUESTIONS) base[q.id] = q.options[2]!.id;
    const fp = fitProfileFromJ1(
      scoreProfile({ ...base, thoi_han: "duoi_1_nam", thanh_khoan: "thuong_xuyen", rang_buoc: "khong_crypto" }, "chu_dong"),
    );
    expect(fp.horizonUnderOneYear).toBe(true);
    expect(fp.needsLiquidity).toBe(true);
    expect(fp.constraints).toContain("không crypto");
    expect(fp.bandId).toBe("chu_dong");
    const fp2 = fitProfileFromJ1(scoreProfile({ ...base, thoi_han: "5_10_nam", thanh_khoan: "khong" }));
    expect(fp2.horizonUnderOneYear).toBe(false);
    expect(fp2.needsLiquidity).toBe(false);
  });
});

describe("K1a — measured=false", () => {
  it("tối đa 'cân nhắc' dù hồ sơ nào, lý do nói rõ chưa đo", () => {
    for (const b of INVESTOR_PROFILE_BANDS) {
      const m = mk("quy_trai_phieu", { measured: false, volAnn: null, maxDrawdown: null, worstYear: null, cagr: null, period: null });
      const r = one(m, profile({ bandId: b.id }));
      expect(r.fit).toBe("can_nhac");
      expect(r.reasons.join(" ")).toContain("Chưa đo được");
    }
  });
  it("vẫn bị hạ bậc bởi luật thanh khoản nếu khóa kỳ hạn (không bao giờ vượt 'cân nhắc')", () => {
    const m = mk("tien_gui", { measured: false, maxDrawdown: null });
    expect(one(m, profile({ needsLiquidity: true })).fit).toBe("lech");
  });
});

describe("K1a — ràng buộc loại", () => {
  it("'không crypto' → loai_theo_rang_buoc (KHÔNG phải lệch), kể cả khi số đo xấu/tốt", () => {
    const p = profile({ constraints: ["không crypto"] });
    expect(one(mk("crypto", { maxDrawdown: 0.9 }), p).fit).toBe("loai_theo_rang_buoc");
    expect(one(mk("crypto", { maxDrawdown: 0.01 }), p).fit).toBe("loai_theo_rang_buoc");
    expect(one(mk("crypto"), p).fitLabel).toBe("Loại theo lựa chọn của bạn");
    expect(one(mk("vang"), p).fit).not.toBe("loai_theo_rang_buoc");
  });
  it("'không cổ phiếu đơn lẻ' → loại kênh cổ phiếu riêng lẻ, không đụng quỹ", () => {
    const p = profile({ constraints: ["không cổ phiếu đơn lẻ"] });
    expect(one(mk("co_phieu_le"), p).fit).toBe("loai_theo_rang_buoc");
    expect(one(mk("quy_co_phieu"), p).fit).not.toBe("loai_theo_rang_buoc");
  });
});

describe("K1a — hạ bậc theo thời hạn / thanh khoản", () => {
  it("thời hạn <1 năm + năm tệ nhất < −10% → hạ một bậc + lý do; ≥ −10% không hạ", () => {
    const bad = mk("co_phieu_le", { maxDrawdown: 0.1, worstYear: { year: 2022, ret: -0.2 } });
    expect(one(bad, profile()).fit).toBe("khop");
    const r = one(bad, profile({ horizonUnderOneYear: true }));
    expect(r.fit).toBe("can_nhac");
    expect(r.reasons.join(" ")).toContain("Thời hạn dưới 1 năm");
    expect(r.reasons.join(" ")).toContain("−20%");
    const ok = mk("co_phieu_le", { maxDrawdown: 0.1, worstYear: { year: 2022, ret: -0.1 } });
    expect(one(ok, profile({ horizonUnderOneYear: true })).fit).toBe("khop");
  });
  it("không hạ dưới 'lệch' (và ghi lý do không hạ thêm)", () => {
    const m = mk("crypto", { maxDrawdown: 0.9, worstYear: { year: 2022, ret: -0.6 } });
    const r = one(m, profile({ horizonUnderOneYear: true }));
    expect(r.fit).toBe("lech");
    expect(r.reasons.join(" ")).toContain("không hạ thêm");
  });
  it("cần rút tiền sớm + kênh khóa kỳ hạn → hạ; kênh không khóa không bị", () => {
    const td = one(mk("tien_gui", { maxDrawdown: 0, volAnn: 0, worstYear: { year: 2026, ret: 0 } }), profile({ needsLiquidity: true }));
    expect(td.fit).toBe("can_nhac");
    expect(td.reasons.join(" ")).toContain("khóa kỳ hạn");
    expect(one(mk("tien_gui", { maxDrawdown: 0 }), profile()).fit).toBe("khop");
    expect(one(mk("vang", { maxDrawdown: 0.1 }), profile({ needsLiquidity: true })).fit).toBe("khop");
  });
  it("cả hai luật cộng dồn (khớp → lệch)", () => {
    const m = mk("tien_gui", { maxDrawdown: 0, worstYear: { year: 2026, ret: -0.2 } });
    expect(one(m, profile({ needsLiquidity: true, horizonUnderOneYear: true })).fit).toBe("lech");
  });
});

describe("K1a — GRI chỉ thêm ngữ cảnh, không đổi nhãn, tắt được", () => {
  const channels = [mk("vang", { volAnn: 0.175, maxDrawdown: 0.19 }), mk("tien_gui", { volAnn: 0, maxDrawdown: 0 })];
  const strip = (r: ReturnType<typeof fitChannels>) => r.items.map((i) => [i.id, i.fit, i.reasons]);
  it("band Nguy cơ cao: nhãn + lý do y hệt không GRI; chỉ kênh vol > 15% có context", () => {
    const base = fitChannels({ profile: profile(), channels });
    const gri = fitChannels({ profile: profile(), channels, griBand: { id: "nguy_co_cao", label: "Nguy cơ cao" }, griTiltEnabled: true });
    expect(strip(gri)).toEqual(strip(base));
    expect(base.items.every((i) => i.context.length === 0)).toBe(true);
    expect(gri.items[0]!.context[0]).toContain("GRI hiện ở Nguy cơ cao");
    expect(gri.items[0]!.context[0]).toContain("biến động ngắn hạn thường lớn hơn bình thường");
    expect(gri.items[1]!.context).toEqual([]);
  });
  it("Khủng hoảng cũng thêm; An toàn/Cảnh giác không; griTiltEnabled=false không", () => {
    const ctx = (id: string, enabled?: boolean) =>
      fitChannels({ profile: profile(), channels, griBand: { id, label: id }, griTiltEnabled: enabled }).items[0]!.context.length;
    expect(ctx("khung_hoang")).toBe(1);
    expect(ctx("an_toan")).toBe(0);
    expect(ctx("canh_giac")).toBe(0);
    expect(ctx("nguy_co_cao", false)).toBe(0);
  });
  it("vol đúng 15% không thêm (ngưỡng nghiêm)", () => {
    const r = fitChannels({ profile: profile(), channels: [mk("vang", { volAnn: 0.15 })], griBand: { id: "nguy_co_cao", label: "x" } });
    expect(r.items[0]!.context).toEqual([]);
  });
});

describe("K1a — thứ tự cố định + kỳ đo ngắn", () => {
  it("6 loại, thứ tự CHANNELS với mọi hồ sơ/mọi số đo (không sắp theo độ khớp)", () => {
    expect(CHANNELS.map((c) => c.id)).toEqual(["tien_gui", "quy_trai_phieu", "quy_co_phieu", "co_phieu_le", "vang", "crypto"]);
    const ms = CHANNELS.map((c, i) => mk(c.id, { maxDrawdown: (6 - i) * 0.1 })); // giảm dần → khớp tăng dần theo vị trí
    for (const b of INVESTOR_PROFILE_BANDS) {
      expect(fitChannels({ profile: profile({ bandId: b.id }), channels: ms }).items.map((i) => i.id)).toEqual(CHANNELS.map((c) => c.id));
    }
  });
  it("tiền gửi (bảng tham chiếu một thời điểm): lý do không in kỳ '2026–2026', không '−0%'", () => {
    const real = measureChannels(new Map()).find((m) => m.id === "tien_gui")!;
    const r = one(real, profile({ bandId: "bao_thu" })).reasons.join(" ");
    expect(r).toContain("theo bảng lãi suất tham chiếu");
    expect(r).toContain("0% ≤ ngưỡng 5%");
    expect(r).not.toContain("−0");
    expect(r).not.toContain("2026–2026");
    expect(r).not.toContain("ngắn hơn kỳ chuẩn");
  });
  it("kỳ đo ngắn hơn kỳ chuẩn → thêm dòng cảnh báo có kỳ", () => {
    const m = mk("quy_co_phieu", { period: { startDate: "2023-07-17", endDate: "2025-12-31" } });
    const r = one(m, profile()).reasons.join(" ");
    expect(r).toContain("2023–2025");
    expect(r).toContain("ngắn hơn kỳ chuẩn");
    expect(one(mk("vang"), profile()).reasons.join(" ")).not.toContain("ngắn hơn kỳ chuẩn");
  });
});

describe("K1a — đo trên dữ liệu thật", () => {
  let data: Map<string, PriceSeries>;
  let measured: ChannelMeasure[];
  beforeAll(async () => {
    const dir = await findResearchDataDir(fileURLToPath(import.meta.url));
    data = await loadCsvDir(dir, K1_PRICE_FILES);
    measured = measureChannels(data);
  });
  const get = (id: ChannelId) => measured.find((c) => c.id === id)!;

  it("6 kênh đúng thứ tự; số đo hữu hạn với kênh measured; trái phiếu chưa đo", () => {
    expect(measured.map((m) => m.id)).toEqual(CHANNELS.map((c) => c.id));
    for (const m of measured) {
      if (m.measured) {
        for (const v of [m.volAnn, m.maxDrawdown, m.cagr]) expect(Number.isFinite(v)).toBe(true);
        expect(m.maxDrawdown!).toBeGreaterThanOrEqual(0);
        expect(m.maxDrawdown!).toBeLessThan(1);
        expect(m.period).not.toBeNull();
      }
    }
    expect(get("quy_trai_phieu").measured).toBe(false);
    expect(get("quy_trai_phieu").volAnn).toBeNull();
    expect(measured.filter((m) => m.measured)).toHaveLength(5);
  });

  it("thứ tự rủi ro hợp lý về maxDD: tiền gửi < vàng < cổ phiếu (chỉ số) < crypto; vol cũng tăng", () => {
    const dd = (id: ChannelId) => get(id).maxDrawdown!;
    expect(dd("tien_gui")).toBe(0);
    expect(dd("tien_gui")).toBeLessThan(dd("vang"));
    expect(dd("vang")).toBeLessThan(dd("quy_co_phieu"));
    expect(dd("quy_co_phieu")).toBeLessThanOrEqual(dd("co_phieu_le"));
    expect(dd("co_phieu_le")).toBeLessThan(dd("crypto"));
    expect(get("tien_gui").volAnn!).toBeLessThan(get("vang").volAnn!);
    expect(get("vang").volAnn!).toBeLessThan(get("crypto").volAnn!);
  });

  it("kỳ đo: kênh có dữ liệu đủ dùng đúng J2_BACKTEST_PERIOD; quỹ cổ phiếu (proxy ngắn) cắt theo dữ liệu có", () => {
    expect(get("co_phieu_le").period).toEqual({ startDate: "2020-01-02", endDate: "2025-12-31" });
    expect(get("crypto").period).toEqual({ startDate: "2020-01-02", endDate: "2025-12-31" });
    expect(get("quy_co_phieu").period).toEqual({ startDate: "2020-01-02", endDate: "2025-12-31" });
    expect(get("quy_co_phieu").measured).toBe(true);
    expect(get("quy_co_phieu").measureSource).toContain("chưa trừ phí quản lý và sai lệch bám chỉ số");
    // cổ phiếu riêng lẻ = cùng chuỗi nhưng là cận dưới (số y hệt, lý do nói rõ)
    expect(get("co_phieu_le").maxDrawdown).toBe(get("quy_co_phieu").maxDrawdown);
    expect(get("co_phieu_le").worstYear!.year).toBe(2022);
    expect(get("crypto").worstYear!.ret).toBeLessThan(-0.5);
  });

  it("thiếu chuỗi → kênh measured=false thay vì ném lỗi", () => {
    const partial = new Map(data);
    partial.delete("BTC");
    expect(measureChannels(partial).find((m) => m.id === "crypto")!.measured).toBe(false);
    expect(measureChannels(new Map()).filter((m) => m.measured).map((m) => m.id)).toEqual(["tien_gui"]);
  });

  it("tiền gửi: worstYear = null (bảng lãi suất, không phải chuỗi lịch sử)", () => {
    expect(get("tien_gui").worstYear).toBeNull();
    expect(get("tien_gui").measured).toBe(true);
  });

  it("tiền gửi dùng trung bình lãi 12 tháng của bảng tham chiếu", () => {
    const avg = SAVINGS_RATES.reduce((s, r) => s + r.term12m, 0) / SAVINGS_RATES.length / 100;
    expect(get("tien_gui").cagr).toBeCloseTo(avg, 10);
  });

  it("deny-list TOÀN output (5 bậc × ràng buộc × GRI): không tên sản phẩm/mã/ngân hàng, không mua/bán/nên/khuyến nghị/tốt nhất", () => {
    const banned = /(?<![\p{L}])(mua|bán|nên|khuyến nghị|khuyên|tốt nhất|nắm giữ)(?![\p{L}])/iu;
    const names = [
      ...SAVINGS_RATES.map((r) => r.bank),
      "BTC", "Bitcoin", "Ethereum", "VNINDEX", "VN-Index", "FUESSV30", "E1VFVN30", "GC=F", "SJC", "PNJ", "DOJI", "USDVND", "Binance", "Vinacapital", "Dragon Capital",
    ];
    const outputs: unknown[] = [measured, CHANNELS, CHANNEL_FIT_DISCLAIMER];
    for (const b of INVESTOR_PROFILE_BANDS) {
      for (const cons of [[], ["không crypto"], ["không crypto", "không cổ phiếu đơn lẻ"]]) {
        for (const hz of [false, true]) {
          outputs.push(
            fitChannels({
              profile: profile({ bandId: b.id as InvestorBandId, constraints: cons, horizonUnderOneYear: hz, needsLiquidity: hz }),
              channels: measured,
              griBand: { id: "nguy_co_cao", label: "Nguy cơ cao" },
              griTiltEnabled: true,
            }),
          );
        }
      }
    }
    const text = JSON.stringify(outputs);
    expect(banned.test(text)).toBe(false);
    for (const n of names) expect(text.toLowerCase()).not.toContain(n.toLowerCase());
    // disclaimer cố định đúng đặc tả
    expect(CHANNEL_FIT_DISCLAIMER).toBe("Thông tin tham khảo về đặc tính từng LOẠI kênh, không phải tư vấn đầu tư; quá khứ không đảm bảo tương lai.");
  });

  it("hai hồ sơ khác band cho nhãn khác nhau trên dữ liệu thật (có lý do)", () => {
    const cautious = fitChannels({ profile: profile({ bandId: "bao_thu" }), channels: measured });
    const bold = fitChannels({ profile: profile({ bandId: "chu_dong" }), channels: measured });
    const lab = (r: typeof cautious, id: ChannelId) => r.items.find((i) => i.id === id)!.fit;
    expect(lab(cautious, "tien_gui")).toBe("khop");
    expect(lab(cautious, "crypto")).toBe("lech");
    expect(lab(bold, "co_phieu_le")).toBe("khop");
    expect(lab(cautious, "co_phieu_le")).not.toBe(lab(bold, "co_phieu_le"));
    for (const i of [...cautious.items, ...bold.items]) expect(i.reasons.length).toBeGreaterThan(0);
  });
});

describe("K1a — barrel + nguồn dữ liệu", () => {
  it("K1_PRICE_FILES tường minh, không chứa tệp trùng ticker (crypto_btc.csv)", () => {
    expect(K1_PRICE_FILES).not.toContain("crypto_btc.csv");
    expect(K1_PRICE_FILES).toContain("btc_usd.csv");
  });
  it("tệp btc_usd.csv đã được làm tươi tới phiên gần nhất (không còn dừng 2026-10-29)", () => {
    const dir = fileURLToPath(new URL("../../../research/data/btc_usd.csv", import.meta.url));
    const lines = readFileSync(dir, "utf8").trim().split("\n");
    expect(lines[lines.length - 1]!.split(",")[0]! > "2026-11-15").toBe(true);
  });
});
