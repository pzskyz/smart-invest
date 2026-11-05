import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";

// B3-N10 — test route POST /api/goal-plan/run (Monte Carlo goal planning).
// Route không đụng Postgres (pool lazy); priceData đọc từ research/data/.

// B3-N16: middleware auth chặn mọi /api không token — test cũ gọi không
// token → bật dev fallback cho suite này (prod không set).
process.env.AUTH_DISABLED = "1";

const app = buildApp();

afterAll(async () => {
  await app.close();
});

function makeBody() {
  return {
    goal: {
      targetType: "amount",
      targetValue: 2_000_000_000,
      horizonYears: 5,
      maxDrawdownTolerance: 0.35,
      initialCapital: 500_000_000,
      monthlyContribution: 5_000_000,
      assetMap: { securities: "VNINDEX", gold: "GC=F" },
      candidateAssetClasses: ["securities", "gold"],
    },
  };
}

describe("POST /api/goal-plan/run — Monte Carlo (B3-N10)", () => {
  it("chạy thật: trả successProbability + P10/P50/P90 + suggestedAllocations + disclaimer", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/goal-plan/run",
      payload: makeBody(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      successProbability: number;
      p10: number;
      p50: number;
      p90: number;
      suggestedAllocations: Array<{ assetClass: string; weight: number }>;
      disclaimer: string;
      scenarios: number;
      avgMaxDrawdown: number;
    };

    expect(body.successProbability).toBeGreaterThanOrEqual(0);
    expect(body.successProbability).toBeLessThanOrEqual(1);
    expect(body.p10).toBeLessThanOrEqual(body.p50);
    expect(body.p50).toBeLessThanOrEqual(body.p90);
    expect(body.scenarios).toBeGreaterThanOrEqual(1000);
    expect(body.suggestedAllocations.length).toBeGreaterThanOrEqual(2);
    const totalWeight = body.suggestedAllocations.reduce((s, a) => s + a.weight, 0);
    expect(Math.abs(totalWeight - 1)).toBeLessThanOrEqual(0.01);
    expect(body.disclaimer).toContain("không phải cam kết hay tư vấn đầu tư");
  });

  it("thiếu goal → 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/goal-plan/run",
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    expect((res.json() as { error: string }).error).toContain("Thiếu goal");
  });

  it("candidateAssetClasses <2 → 400 (grid search cần 2–3 class)", async () => {
    const body = makeBody();
    (body.goal as Record<string, unknown>).candidateAssetClasses = ["securities"];
    const res = await app.inject({
      method: "POST",
      url: "/api/goal-plan/run",
      payload: body,
    });
    expect(res.statusCode).toBe(400);
  });

  it("B3-N11: currentGri ngoài 0–100 → 400", async () => {
    for (const gri of [150, -5]) {
      const body = makeBody();
      (body.goal as Record<string, unknown>).currentGri = gri;
      const res = await app.inject({
        method: "POST",
        url: "/api/goal-plan/run",
        payload: body,
      });
      expect(res.statusCode).toBe(400);
      expect((res.json() as { error: string }).error).toContain("currentGri");
    }
  });

  it("B3-N11: currentGri 80 + seed → 200, cùng seed tái lập; GRI cao → P10/P50 giảm so GRI 0", async () => {
    const runWith = async (gri: number | undefined) => {
      const body = makeBody();
      if (gri !== undefined) {
        (body.goal as Record<string, unknown>).currentGri = gri;
      }
      const res = await app.inject({
        method: "POST",
        url: "/api/goal-plan/run",
        payload: { ...body, seed: 42 },
      });
      expect(res.statusCode).toBe(200);
      return res.json() as { p10: number; p50: number; p90: number };
    };

    const baseline = await runWith(0);
    const stressed = await runWith(80);
    const stressedRepeat = await runWith(80);

    // cùng seed tái lập
    expect(stressedRepeat.p50).toBe(stressed.p50);
    // GRI cao → dải dẹt xuống (P10 giảm rõ nhất)
    expect(stressed.p10).toBeLessThan(baseline.p10);
    expect(stressed.p50).toBeLessThan(baseline.p50);
  });
});
