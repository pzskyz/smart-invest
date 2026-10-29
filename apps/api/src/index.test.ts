import { describe, expect, it } from "vitest";
import { buildApp } from "./index";

describe("GET /health", () => {
  it("trả 200 với {ok:true}, không cần DB", async () => {
    // Không truyền db: /health không đụng DB nên buildApp dùng pool mặc định
    // nhưng route này chỉ trả {ok:true} — test cô lập không hội thoại DB.
    const app = buildApp();
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    await app.close();
  });
});
