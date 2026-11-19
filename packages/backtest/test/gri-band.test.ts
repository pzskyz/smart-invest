// Test B3-N45 — Bộ L: L4 griBand một nguồn (biên plan 4.2) + L5 chuông sự kiện.
import { describe, expect, it } from "vitest";
import {
  griBand,
  griBandRank,
  griEventAlerts,
  GRI_BANDS,
  type GriHistoryPoint,
} from "@smart-invest/shared";

describe("griBand — biên plan 4.2 (B3-N45 L4)", () => {
  it("AC1: bảng biên 25,99/26/50,99/51/75,99/76 đúng band — hết lệch biên 51 (E5)", () => {
    expect(griBand(25.99).id).toBe("an_toan");
    expect(griBand(26).id).toBe("canh_giac");
    expect(griBand(50.99).id).toBe("canh_giac");
    expect(griBand(51).id).toBe("nguy_co_cao"); // E5: cũ Dashboard coi ≤51 là vàng
    expect(griBand(75.99).id).toBe("nguy_co_cao");
    expect(griBand(76).id).toBe("khung_hoang");
  });

  it("4 band đủ label/màu theo plan 4.2 (xanh/vàng/cam/đỏ); ngoài biên clamp", () => {
    expect(GRI_BANDS).toHaveLength(4);
    expect(griBand(0).id).toBe("an_toan");
    expect(griBand(0).label).toBe("An toàn");
    expect(griBand(50).label).toBe("Cảnh giác");
    expect(griBand(60).label).toBe("Nguy cơ cao");
    expect(griBand(100).label).toBe("Khủng hoảng");
    // clamp ngoài [0,100]
    expect(griBand(-5).id).toBe("an_toan");
    expect(griBand(150).id).toBe("khung_hoang");
    // textClass màu đúng nhóm
    expect(griBand(10).textClass).toContain("emerald");
    expect(griBand(40).textClass).toContain("amber");
    expect(griBand(60).textClass).toContain("orange");
    expect(griBand(90).textClass).toContain("red");
  });

  it("griBandRank thứ tự nghiêm trọng tăng dần — so vượt LÊN band dùng", () => {
    expect(griBandRank("an_toan")).toBeLessThan(griBandRank("canh_giac"));
    expect(griBandRank("canh_giac")).toBeLessThan(griBandRank("nguy_co_cao"));
    expect(griBandRank("nguy_co_cao")).toBeLessThan(griBandRank("khung_hoang"));
  });
});

describe("griEventAlerts — chuông theo SỰ KIỆN (B3-N45 L5)", () => {
  const mk = (points: Array<[string, number]>): GriHistoryPoint[] =>
    points.map(([date, gri]) => ({ date, gri }));

  it("AC2: đứng yên 1 band 5 phiên + Δ nhỏ → 0 thông báo mới (hết nhiễu E6)", () => {
    // 5 phiên trong band Cảnh giác [26,51), Δ ~1 điểm
    const history = mk([
      ["2026-11-09", 30],
      ["2026-11-10", 30.5],
      ["2026-11-11", 31],
      ["2026-11-12", 30.8],
      ["2026-11-13", 31.2],
      ["2026-11-16", 31.5],
    ]);
    expect(griEventAlerts(history)).toEqual([]);
  });

  it("vượt LÊN band → 1 sự kiện id gri-<bandId>-<ngày vào band>", () => {
    const history = mk([
      ["2026-11-09", 25], // an_toan
      ["2026-11-10", 30], // → canh_giac: band_up tại 10/11
      ["2026-11-11", 30.5], // đứng yên → không sự kiện
    ]);
    const events = griEventAlerts(history);
    expect(events).toHaveLength(1);
    expect(events[0]!.id).toBe("gri-canh_giac-2026-11-10");
    expect(events[0]!.kind).toBe("band_up");
    expect(events[0]!.bandId).toBe("canh_giac");
    expect(events[0]!.label).toContain("Cảnh giác");
  });

  it("Δ≥10 so phiên trước → sự kiện d10 id theo ngày", () => {
    const history = mk([
      ["2026-11-09", 30],
      ["2026-11-10", 41], // Δ +11
    ]);
    const events = griEventAlerts(history);
    // 41 < 51 — cùng band, chỉ d10
    expect(events.map((e) => e.kind)).toEqual(["delta10"]);
    expect(events[0]!.id).toBe("gri-d10-2026-11-10");
  });

  it("Δ≥20 trong 7 phiên → sự kiện d20; <20 → không", () => {
    const history = mk([
      ["2026-11-02", 20],
      ["2026-11-03", 21],
      ["2026-11-04", 22],
      ["2026-11-05", 23],
      ["2026-11-06", 24],
      ["2026-11-09", 25],
      ["2026-11-10", 26],
      ["2026-11-11", 41], // Δ7 = 41-20 = +21 ≥ 20 (cùng lúc band_up 26→41)
    ]);
    const events = griEventAlerts(history);
    const kinds = events.filter((e) => e.date === "2026-11-11").map((e) => e.kind);
    expect(kinds).toContain("delta20_7");
    // 26 → 41 cùng band Cảnh giác (41 < 51) — KHÔNG band_up, chỉ Δ events
    expect(kinds).not.toContain("band_up");
    const ids = events.map((e) => e.id);
    expect(ids).toContain("gri-d20-2026-11-11");

    // Δ7 chỉ 19 → không d20
    const noEvent = mk([
      ["2026-11-02", 20],
      ["2026-11-03", 21],
      ["2026-11-04", 22],
      ["2026-11-05", 23],
      ["2026-11-06", 24],
      ["2026-11-09", 25],
      ["2026-11-10", 26],
      ["2026-11-11", 39], // Δ7 = 19
    ]);
    expect(
      griEventAlerts(noEvent).some((e) => e.kind === "delta20_7"),
    ).toBe(false);
  });

  it("history <2 phiên → không sự kiện; Δ âm ≥10 cũng là sự kiện (d10)", () => {
    expect(griEventAlerts([{ date: "2026-11-10", gri: 30 }])).toEqual([]);
    const down = mk([
      ["2026-11-09", 45],
      ["2026-11-10", 33], // Δ -12 (cùng band canh_giac)
    ]);
    const events = griEventAlerts(down);
    expect(events.map((e) => e.kind)).toEqual(["delta10"]);
    expect(events[0]!.label).toContain("-12");
  });
});
