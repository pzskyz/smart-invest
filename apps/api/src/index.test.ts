import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./index";
import type { Db } from "./db/repo.js";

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

// B3-N34 — AUTH_DISABLED=1 → cảnh báo lớn khi khởi động (app.log.error +
// console.error) — dev fallback dễ quên unset khi deploy.
describe("AUTH_DISABLED warning (B3-N34)", () => {
  const fakeDb = {} as Db; // buildApp không hội thoại DB khi chỉ build

  afterEach(() => {
    delete process.env.AUTH_DISABLED;
    vi.restoreAllMocks();
  });

  it("AUTH_DISABLED=1 → log error đúng thông điệp (console.error)", async () => {
    process.env.AUTH_DISABLED = "1";
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp(fakeDb);
    expect(spy).toHaveBeenCalledWith(
      "[AUTH DISABLED] Chế độ dev không xác thực — KHÔNG chạy lên prod",
    );
    await app.close();
  });

  it("AUTH_DISABLED unset → KHÔNG log cảnh báo", async () => {
    delete process.env.AUTH_DISABLED;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp(fakeDb);
    expect(spy).not.toHaveBeenCalled();
    await app.close();
  });
});
