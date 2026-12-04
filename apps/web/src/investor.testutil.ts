// Mock fetch theo (method, đường dẫn) cho test J5b.
import { vi } from "vitest";

export interface Reply {
  status?: number;
  body?: unknown;
}
export type Handler = (method: string, path: string, body: unknown) => Reply | undefined;

export function mockApi(handler: Handler) {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(url), "http://localhost").pathname;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const r = handler(method, path, body) ?? { status: 404, body: { error: "không có mock" } };
    const status = r.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => r.body,
    } as unknown as Response;
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

export function seedAuth(): void {
  localStorage.setItem("si_token", "test-token");
  localStorage.setItem("si_user", JSON.stringify({ userId: "00000000-0000-0000-0000-000000000001", username: "tester" }));
}

/** Từ cấm trên TOÀN trang: tên mã/quỹ/sản phẩm và từ khuyến nghị giao dịch. */
export const DENY_NAMES = ["vcb", "fpt", "ssi", "vndirect", "fireant", "quỹ mở", "etf", "bảo hiểm nhân thọ", "fmarket", "vinamilk", "hoà phát", "hòa phát"];
export const DENY_ACTION = /(?<![\p{L}\p{N}_])(mua|bán|nên|khuyến nghị)(?![\p{L}\p{N}_])/u;

export function expectNoDenied(text: string): void {
  const all = text.toLowerCase();
  for (const w of DENY_NAMES) if (all.includes(w)) throw new Error(`trang chứa từ cấm: "${w}"`);
  const hit = DENY_ACTION.exec(all);
  if (hit) throw new Error(`trang chứa từ cấm: "${hit[0]}"`);
}
