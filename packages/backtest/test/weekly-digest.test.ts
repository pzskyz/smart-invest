// Test weekly-digest (B3-N41 — N6/F3): engine PURE — sections + weekOf + deny-list.
import { describe, expect, it } from "vitest";
import {
  WEEKLY_DIGEST_DISCLAIMER,
  buildWeeklyDigest,
  mondayOf,
} from "../src/weekly-digest.js";

const FIXED_NOW = new Date(2026, 10, 18); // 18/11/2026 (thứ Tư) → tuần bắt đầu 16/11

describe("weekly-digest engine (B3-N41)", () => {
  it("weekOf = thứ Hai của tuần chứa now (pure — now truyền vào)", () => {
    expect(mondayOf(FIXED_NOW)).toBe("2026-11-16");
    // chủ nhật 22/11 vẫn thuộc tuần 16/11
    expect(mondayOf(new Date(2026, 10, 22))).toBe("2026-11-16");
    // thứ Hai 23/11 → tuần mới
    expect(mondayOf(new Date(2026, 10, 23))).toBe("2026-11-23");
    // override weekOf thắng giờ hệ thống
    const d = buildWeeklyDigest({}, FIXED_NOW);
    expect(d.weekOf).toBe("2026-11-16");
  });

  it("AC1: đủ 4 sections khi đủ input — danh mục + GRI + định giá + lãi suất", () => {
    const d = buildWeeklyDigest(
      {
        portfolioSummary: {
          totalVND: 46_000_000,
          byCurrency: [
            { currency: "VND", amount: 20_000_000, amountVND: 20_000_000 },
            { currency: "USD", amount: 1000, rate: 26000, amountVND: 26_000_000 },
          ],
        },
        griCurrent: { value: 33.4, date: "2026-11-17" },
        reminders: [
          { itemId: 1, name: "Căn hộ Q7", daysSince: 320, overdue: true },
          { itemId: 2, name: "Vàng để bàn", daysSince: 10, overdue: false },
        ],
        savingsBest: { bank: "VPBank", term: "12m", rate: 5.8 },
      },
      FIXED_NOW,
    );
    expect(d.sections.map((s) => s.title)).toEqual([
      "Danh mục",
      "GRI hiện tại",
      "Định giá lại",
      "Lãi suất tiết kiệm tham chiếu",
    ]);
    const danhMuc = d.sections[0]!.lines;
    expect(danhMuc[0]).toContain("46.000.000");
    expect(danhMuc.some((l) => l.includes("USD") && l.includes("26.000.000"))).toBe(true);
    expect(d.sections[1]!.lines[0]).toContain("33.4");
    expect(d.sections[1]!.lines[0]).toContain("Cảnh giác"); // band shared plan 4.2
    expect(d.sections[3]!.lines[0]).toContain("VPBank");
    expect(d.sections[3]!.lines[0]).toContain("5.8%");
  });

  it("reminders: liệt kê đúng tên overdue; không overdue → dòng an toàn", () => {
    const overdueOnly = buildWeeklyDigest(
      {
        reminders: [
          { itemId: 1, name: "Căn hộ Q7", daysSince: 320, overdue: true },
          { itemId: 3, name: "Đồng hồ cổ", daysSince: 400, overdue: true },
        ],
      },
      FIXED_NOW,
    );
    const line = overdueOnly.sections[0]!.lines[0];
    expect(line).toContain("2 tài sản quá hạn");
    expect(line).toContain("Căn hộ Q7");
    expect(line).toContain("Đồng hồ cổ");

    const safe = buildWeeklyDigest(
      { reminders: [{ itemId: 2, name: "Vàng để bàn", daysSince: 10, overdue: false }] },
      FIXED_NOW,
    );
    expect(safe.sections[0]!.lines[0]).toContain("Không có tài sản định giá tay nào quá hạn");
  });

  it("rỗng graceful — input trống → sections [], không crash; GRI null → dòng 'chưa có'", () => {
    const empty = buildWeeklyDigest({}, FIXED_NOW);
    expect(empty.sections).toEqual([]);
    expect(empty.disclaimer).toBe(WEEKLY_DIGEST_DISCLAIMER);

    const griNull = buildWeeklyDigest({ griCurrent: { value: null, date: null } }, FIXED_NOW);
    expect(griNull.sections[0]!.lines[0]).toContain("Chưa có dữ liệu GRI");

    // summary thiếu byCurrency → chỉ 1 dòng tổng
    const onlyTotal = buildWeeklyDigest(
      { portfolioSummary: { totalVND: 12_000_000 } },
      FIXED_NOW,
    );
    expect(onlyTotal.sections[0]!.lines).toHaveLength(1);
  });

  it("AC2 deny-list: không dòng nào mang chữ khuyến nghị/sản phẩm đầu tư", () => {
    const d = buildWeeklyDigest(
      {
        portfolioSummary: { totalVND: 46_000_000, byCurrency: [{ currency: "VND", amount: 46_000_000 }] },
        griCurrent: { value: 80.2, date: "2026-11-17" },
        reminders: [{ itemId: 1, name: "Căn hộ Q7", daysSince: 320, overdue: true }],
        savingsBest: { bank: "VPBank", term: "12m", rate: 5.8 },
      },
      FIXED_NOW,
    );
    const all = d.sections.flatMap((s) => [s.title, ...s.lines]).join("\n").toLowerCase();
    for (const word of ["nên mua", "nên bán", "nên chuyển", "khuyến nghị mua", "khuyến nghị chuyển", "cổ phiếu", "quỹ mở", "bảo hiểm", "crypto"]) {
      expect(all).not.toContain(word);
    }
    // disclaimer đúng hằng
    expect(d.disclaimer).toBe("Tổng hợp thông tin — KHÔNG phải khuyến nghị đầu tư.");
  });

  it("B3-N45 L4: GRI các mức band đúng — Khủng hoảng/Nguy cơ cao/Cảnh giác/An toàn (shared plan 4.2)", () => {
    const mk = (v: number) =>
      buildWeeklyDigest({ griCurrent: { value: v, date: null } }, FIXED_NOW).sections[0]!.lines[0];
    expect(mk(80)).toContain("Khủng hoảng");
    expect(mk(60)).toContain("Nguy cơ cao");
    expect(mk(30)).toContain("Cảnh giác");
    expect(mk(10)).toContain("An toàn");
  });

  it("B3-N45 AC3: stale (B3-N43) → dòng 'dữ liệu cũ N phiên — <trụ>' trong section GRI", () => {
    const d = buildWeeklyDigest(
      {
        griCurrent: {
          value: 60.5,
          date: "2026-11-10",
          stale: true,
          staleDays: 6,
          stalePillars: ["gri", "macro"],
        },
      },
      FIXED_NOW,
    );
    const lines = d.sections[0]!.lines;
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("dữ liệu cũ 6 phiên");
    expect(lines[1]).toContain("gri, macro");
    // không stale → chỉ 1 dòng
    const fresh = buildWeeklyDigest(
      { griCurrent: { value: 60.5, date: "2026-11-17", stale: false } },
      FIXED_NOW,
    );
    expect(fresh.sections[0]!.lines).toHaveLength(1);
  });
});
