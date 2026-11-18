import { describe, expect, it } from "vitest";
import {
  HealthResponseSchema,
  GRI_BANDS,
  griBand,
  griBandRank,
  griEventAlerts,
} from "./index";

describe("HealthResponseSchema", () => {
  it("nhận payload {ok:true}", () => {
    expect(HealthResponseSchema.parse({ ok: true })).toEqual({ ok: true });
  });

  it("từ chối payload thiếu ok", () => {
    expect(() => HealthResponseSchema.parse({})).toThrow();
  });
});

// ── B3-N45 L4 — griBand() MỘT NGUỒN theo plan 4.2 ────────────────────────
describe("griBand — thang plan 4.2 (B3-N45 L4)", () => {
  it("AC1: bảng biên 25,99/26/50,99/51/75,99/76 — hết lệch biên 51 (E5)", () => {
    expect(griBand(25.99).id).toBe("an_toan");
    expect(griBand(26).id).toBe("canh_giac"); // biên 26 thuộc Cảnh giác
    expect(griBand(50.99).id).toBe("canh_giac");
    expect(griBand(51).id).toBe("nguy_co_cao"); // biên 51 thuộc Nguy cơ cao (cũ lệch!)
    expect(griBand(75.99).id).toBe("nguy_co_cao");
    expect(griBand(76).id).toBe("khung_hoang"); // biên 76 thuộc Khủng hoảng
    expect(griBand(100).id).toBe("khung_hoang");
    expect(griBand(0).id).toBe("an_toan");
  });

  it("AC1: 4 band đúng nhãn + màu xanh/vàng/cam/đỏ + clamp ngoài 0-100", () => {
    expect(griBand(10).label).toBe("An toàn");
    expect(griBand(30).label).toBe("Cảnh giác");
    expect(griBand(60).label).toBe("Nguy cơ cao");
    expect(griBand(90).label).toBe("Khủng hoảng");
    expect(griBand(10).textClass).toContain("emerald");
    expect(griBand(30).textClass).toContain("amber");
    expect(griBand(60).textClass).toContain("orange");
    expect(griBand(90).textClass).toContain("red");
    // clamp — âm/qua trần vẫn band hợp lệ, không crash
    expect(griBand(-5).id).toBe("an_toan");
    expect(griBand(150).id).toBe("khung_hoang");
    // 4 band trong GRI_BANDS + rank tăng dần
    expect(GRI_BANDS).toHaveLength(4);
    expect(griBandRank("an_toan")).toBe(0);
    expect(griBandRank("khung_hoang")).toBe(3);
    expect(griBandRank("canh_giac")).toBeLessThan(griBandRank("nguy_co_cao"));
  });

  it("AC2: GRI đứng yên 1 band 5 phiên (Δ nhỏ) → 0 sự kiện", () => {
    const flat = Array.from({ length: 6 }, (_, i) => ({
      date: `2026-11-1${i}`,
      gri: 60 + (i % 2) * 0.3, // 60 → 60.3 dao động nhỏ trong band [51,76)
    }));
    expect(griEventAlerts(flat)).toEqual([]);
  });

  it("AC2: Δ≥10 → sự kiện delta10; vượt LÊN band → id gri-<bandId>-<ngày vào band>", () => {
    // vượt lên band: 44 (Cảnh giác) → 55.2 (Nguy cơ cao)
    const up = griEventAlerts([
      { date: "2026-11-10", gri: 44 },
      { date: "2026-11-11", gri: 55.2 },
    ]);
    const bandUp = up.find((e) => e.kind === "band_up");
    expect(bandUp).toBeDefined();
    expect(bandUp!.id).toBe("gri-nguy_co_cao-2026-11-11");
    expect(bandUp!.bandId).toBe("nguy_co_cao");

    // Δ ≥ 10 (giảm mạnh cũng tính |Δ|)
    const d10 = griEventAlerts([
      { date: "2026-11-10", gri: 70 },
      { date: "2026-11-11", gri: 59.5 },
    ]);
    expect(d10.some((e) => e.kind === "delta10")).toBe(true);
    expect(d10.some((e) => e.id === "gri-d10-2026-11-11")).toBe(true);
    // Δ 9.5 < 10 → không
    expect(
      griEventAlerts([
        { date: "2026-11-10", gri: 69 },
        { date: "2026-11-11", gri: 59.5 },
      ]).some((e) => e.kind === "delta10"),
    ).toBe(false);
  });

  it("AC2: |Δ|≥20 trong 7 phiên → delta20_7; <20 hoặc <7 phiên → không", () => {
    const base = Array.from({ length: 7 }, (_, i) => ({
      date: `2026-10-2${i}`,
      gri: 30,
    }));
    // phiên thứ 8 nhảy 25 điểm so với 7 phiên trước
    const history = [
      ...base,
      { date: "2026-11-01", gri: 55 },
    ];
    const ev = griEventAlerts(history);
    expect(ev.some((e) => e.kind === "delta20_7" && e.id === "gri-d20-2026-11-01")).toBe(true);

    // chỉ 18 điểm/7 phiên → không
    const small = [...base, { date: "2026-11-01", gri: 48 }];
    expect(griEventAlerts(small).some((e) => e.kind === "delta20_7")).toBe(false);

    // chưa đủ 7 phiên trước (tổng 2 phiên) → không có delta20_7
    expect(
      griEventAlerts([
        { date: "2026-11-10", gri: 30 },
        { date: "2026-11-11", gri: 55 },
      ]).some((e) => e.kind === "delta20_7"),
    ).toBe(false);
  });

  it("AC2: idempotent — cùng history gọi 2 lần JSON bằng nhau + sort tăng dần", () => {
    const history = [
      { date: "2026-11-12", gri: 55 },
      { date: "2026-11-10", gri: 44 },
      { date: "2026-11-11", gri: 52 },
    ];
    const a = griEventAlerts(history);
    const b = griEventAlerts(history);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    // sắp sort tăng dần: sự kiện theo ngày tăng
    for (let i = 1; i < a.length; i++) {
      expect(a[i]!.date >= a[i - 1]!.date).toBe(true);
    }
  });
});
