import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("App", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hiển thị API ok khi /health trả {ok:true}", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({ ok: true }) })),
    );
    render(<App />);
    await waitFor(() => expect(screen.getByText(/API ok/)).toBeTruthy());
  });

  it("hiển thị thông báo lỗi khi /health thất bại", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    render(<App />);
    await waitFor(() => expect(screen.getByText(/API lỗi/)).toBeTruthy());
  });
});
