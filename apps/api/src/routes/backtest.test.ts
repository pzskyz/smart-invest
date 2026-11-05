import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";

// B3-N09b — test route POST /api/backtest/run trả events R14 đúng kỳ.
// Route đọc research/data/events_geopolitical.csv (38 sự kiện 2020-2025).
// Không cần DB thật: backtest route không đụng Postgres (pool lazy).

// B3-N16: middleware auth chặn mọi /api không token — test cũ gọi không
// token → bật dev fallback cho suite này (prod không set).
process.env.AUTH_DISABLED = "1";

const app = buildApp();

afterAll(async () => {
  await app.close();
});

function makeBody(startDate: string, endDate: string) {
  return {
    models: [
      {
        label: "test",
        allocations: [{ assetClass: "securities", weight: 1.0 }],
        assetMap: { securities: "VNINDEX" },
        period: { startDate, endDate },
        rebalance: { frequency: "none" },
        fees: { rate: 0.0015 },
        initialCapital: 1_000_000,
        benchmarkTicker: "VNINDEX",
      },
    ],
  };
}

describe("POST /api/backtest/run — events timeline (B3-N09b)", () => {
  it("trả events đúng kỳ — COVID 2020-03 nằm trong, sự kiện 2025 nằm ngoài (AC1+AC2)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/backtest/run",
      payload: makeBody("2020-03-01", "2020-04-30"),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      events?: Array<{ date: string; event: string; category: string; impactHint: string }>;
    };

    // Kỳ 2020-03-01→2020-04-30 chứa Black Monday (03-09), WHO đại dịch (03-11),
    // Fed cắt lãi (03-16), đáy VN-Index (03-19)...
    expect(body.events).toBeDefined();
    expect(body.events!.length).toBeGreaterThanOrEqual(2);

    const dates = body.events!.map((e) => e.date);
    expect(dates).toContain("2020-03-09"); // Black Monday I
    expect(dates).toContain("2020-03-11"); // WHO đại dịch

    // Mỗi event đủ 4 field
    for (const e of body.events!) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.event.length).toBeGreaterThan(0);
      expect(e.category.length).toBeGreaterThan(0);
      expect(typeof e.impactHint).toBe("string");
      expect(e.date >= "2020-03-01").toBe(true);
      expect(e.date <= "2020-04-30").toBe(true);
    }

    // Sự kiện ngoài kỳ (2025-04-02 thuế đối ứng) phải bị ẩn
    expect(dates).not.toContain("2025-04-02");
  });

  it("kỳ không có sự kiện → events rỗng, vẫn chạy không lỗi (AC2)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/backtest/run",
      payload: makeBody("2023-05-01", "2023-05-31"),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as { events?: unknown[] };
    expect(body.events).toEqual([]);
  });
});
