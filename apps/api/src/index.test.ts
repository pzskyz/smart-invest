import { describe, expect, it } from "vitest";
import { buildApp } from "./index";

describe("GET /health", () => {
  it("trả 200 với {ok:true}", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    await app.close();
  });
});
