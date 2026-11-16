// Test life-stage (B3-N39 — N7 phần 1): mốc sống VN + engine gợi ý mục tiêu.
// AC1 data ≥7 mốc; AC2 engine theo age; AC3 không khuyến nghị sản phẩm;
// idempotent; biên tuổi.
import { describe, expect, it } from "vitest";
import {
  FINANCIAL_TARGET_TYPES,
  LIFE_STAGE_DISCLAIMER,
  LIFE_STAGE_SOURCE,
  LIFE_STAGES,
  suggestLifeStageGoals,
} from "../src/life-stage.js";

describe("life-stage — data mốc sống VN (B3-N39 AC1)", () => {
  it("AC1: ≥7 mốc, ageRange hợp lý (start<end, 18-70), mỗi mốc ≥1 goal", () => {
    expect(LIFE_STAGES.length).toBeGreaterThanOrEqual(7);
    const ids = new Set(LIFE_STAGES.map((s) => s.id));
    expect(ids.size).toBe(LIFE_STAGES.length); // id duy nhất
    for (const s of LIFE_STAGES) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.ageRange[0]).toBeLessThan(s.ageRange[1]);
      expect(s.ageRange[0]).toBeGreaterThanOrEqual(18);
      expect(s.ageRange[1]).toBeLessThanOrEqual(70);
      expect(s.suggestGoals.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("AC1: nguồn + disclaimer ghi rõ THAM KHẢO/user tự chỉnh + KHÔNG sản phẩm", () => {
    expect(LIFE_STAGE_SOURCE).toContain("tham khảo");
    expect(LIFE_STAGE_SOURCE).toContain("user tự chỉnh");
    expect(LIFE_STAGE_DISCLAIMER).toContain("KHÔNG khuyến nghị sản phẩm đầu tư");
    for (const s of LIFE_STAGES) {
      for (const g of s.suggestGoals) {
        expect(g.horizonYears).toBeGreaterThan(0);
        expect(g.horizonYears).toBeLessThanOrEqual(30);
        expect(g.note.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("life-stage — engine suggestLifeStageGoals (B3-N39 AC2)", () => {
  it("AC2: age 29 → current cưới/sinh con, passed gồm đi làm, upcoming gồm mua nhà", () => {
    const r = suggestLifeStageGoals(29);
    // 29 nằm trong mốc sinh con đầu lòng (28-32) và cưới (27-30) — chỉ 1 current
    expect(r.current).not.toBeNull();
    expect(["marriage", "first_child"]).toContain(r.current!.id);
    expect(r.passed.map((s) => s.id)).toContain("career_start");
    expect(r.upcoming.map((s) => s.id)).toContain("home_purchase");
    // upcoming gần nhất trước
    const starts = r.upcoming.map((s) => s.ageRange[0]);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
  });

  it("AC2: goals 5 năm tới — age 26 gồm cưới, KHÔNG goals đại học/nghỉ hưu", () => {
    const r = suggestLifeStageGoals(26);
    const types = r.goals.map((g) => g.targetType);
    expect(types).toContain("wedding_fund");
    expect(types).not.toContain("education_university"); // start 46 > 26+5
    expect(types).not.toContain("retirement_fund"); // start 58 > 26+5
    // mốc upcoming ngoài cửa sổ 5 năm không nằm trong goals
    const windowIds = ["marriage", "first_child", "home_purchase", "child_primary_school"];
    const goalStages = LIFE_STAGES.filter((s) =>
      s.suggestGoals.some((g) => types.includes(g.targetType)),
    ).map((s) => s.id);
    for (const id of goalStages) expect(windowIds).toContain(id);
  });

  it("AC2 biên: age 22 → current null + passed []; age 70 → passed đủ + goals rỗng; age ngoài biên throw", () => {
    const young = suggestLifeStageGoals(22);
    expect(young.current).toBeNull();
    expect(young.passed).toEqual([]);
    expect(young.upcoming.length).toBe(LIFE_STAGES.length);

    const old = suggestLifeStageGoals(70);
    expect(old.current).toBeNull();
    expect(old.passed.length).toBe(LIFE_STAGES.length);
    expect(old.upcoming).toEqual([]);
    expect(old.goals).toEqual([]); // không mốc nào trong 5 năm tới nữa

    expect(() => suggestLifeStageGoals(-1)).toThrow();
    expect(() => suggestLifeStageGoals(121)).toThrow();
    expect(() => suggestLifeStageGoals(Number.NaN)).toThrow();
  });

  it("AC2: dependents ≥1 thêm goal dependents_fund; 0 không thêm; idempotent (2 lần gọi JSON bằng nhau)", () => {
    const zero = suggestLifeStageGoals(29, 0);
    expect(zero.goals.some((g) => g.targetType === "dependents_fund")).toBe(false);

    const three = suggestLifeStageGoals(29, 3);
    const dep = three.goals.find((g) => g.targetType === "dependents_fund");
    expect(dep).toBeDefined();
    expect(dep!.note).toContain("3 người phụ thuộc");

    // idempotent — cùng input cùng output
    const again = suggestLifeStageGoals(29, 3);
    expect(JSON.stringify(again)).toBe(JSON.stringify(three));
    expect(three.currentAge).toBe(29);
    expect(three.dependents).toBe(3);
  });

  it("AC3: mọi goal thuộc FINANCIAL_TARGET_TYPES — không suggest sản phẩm (deny-list)", () => {
    const allowed = new Set<string>(FINANCIAL_TARGET_TYPES);
    // quét data gốc
    for (const s of LIFE_STAGES) {
      for (const g of s.suggestGoals) expect(allowed.has(g.targetType)).toBe(true);
    }
    // quét output engine nhiều độ tuổi
    for (const age of [22, 26, 29, 33, 41, 47, 57, 59, 70]) {
      for (const g of suggestLifeStageGoals(age, 2).goals) {
        expect(allowed.has(g.targetType)).toBe(true);
      }
    }
    // deny-list sản phẩm — không nằm trong data lẫn note
    const forbidden = /cổ phiếu|quỹ mở|bảo hiểm đầu tư|crypto|chứng khoán|trái phiếu doanh nghiệp|gold/i;
    const allNotes = [
      ...LIFE_STAGES.flatMap((s) => s.suggestGoals.map((g) => g.note)),
      ...[22, 29, 47].map((a) =>
        JSON.stringify(suggestLifeStageGoals(a, 1).goals),
      ),
    ];
    for (const n of allNotes) expect(n).not.toMatch(forbidden);
  });
});
