import { describe, expect, it } from "vitest";
import { HealthResponseSchema } from "./index";

describe("HealthResponseSchema", () => {
  it("nhận payload {ok:true}", () => {
    expect(HealthResponseSchema.parse({ ok: true })).toEqual({ ok: true });
  });

  it("từ chối payload thiếu ok", () => {
    expect(() => HealthResponseSchema.parse({})).toThrow();
  });
});
