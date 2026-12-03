// @vitest-environment jsdom
// Tái hiện lỗi 415 /api/weekly-digest: http() gắn "Content-Type" còn caller truyền "content-type"
// (khác hoa/thường) → fetch gộp thành "application/json, application/json" → Fastify 415.
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchGriCurrent, http } from "./api.js";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function captureFetch() {
  const seen: Array<Headers> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      seen.push(new Headers(init?.headers)); // đúng cách fetch thật gộp header trùng tên
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as unknown as Response;
    }),
  );
  return seen;
}

describe("fetchGriCurrent — gắn Bearer (route cần auth)", () => {
  it("gửi Authorization từ si_token", async () => {
    localStorage.setItem("si_token", "tok-gri");
    const seen = captureFetch();
    await fetchGriCurrent();
    expect(seen[0]!.get("authorization")).toBe("Bearer tok-gri");
  });
});

describe("http() — header Content-Type không bị nhân đôi", () => {
  it("caller truyền 'content-type' thường → vẫn chỉ MỘT giá trị application/json", async () => {
    const seen = captureFetch();
    await http("http://x/api", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(seen[0]!.get("content-type")).toBe("application/json");
  });

  it("không truyền header → tự gắn application/json khi có body; không body → KHÔNG gắn", async () => {
    const seen = captureFetch();
    await http("http://x/api", { method: "POST", body: "{}" });
    await http("http://x/api", { method: "DELETE" });
    expect(seen[0]!.get("content-type")).toBe("application/json");
    expect(seen[1]!.get("content-type")).toBeNull();
  });

  it("Bearer vẫn được gắn và header của caller ghi đè không phân biệt hoa/thường", async () => {
    localStorage.setItem("si_token", "tok");
    const seen = captureFetch();
    await http("http://x/api", { method: "POST", headers: { authorization: "Bearer other", "X-Test": "1" }, body: "{}" });
    expect(seen[0]!.get("authorization")).toBe("Bearer other");
    expect(seen[0]!.get("x-test")).toBe("1");
  });
});
