// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ROUTES, routeFromHash } from "../routes";
import UiDemoPage from "./UiDemoPage";

afterEach(cleanup);

describe("trang demo #/ui", () => {
  it("route 'ui' là route ẩn — không hiện trên thanh điều hướng", () => {
    const r = ROUTES.find((x) => x.id === "ui");
    expect(r).toBeDefined();
    expect(r!.hidden).toBe(true);
  });

  it("hash #/ui mở đúng trang demo", () => {
    expect(routeFromHash("#/ui").id).toBe("ui");
  });

  it("render đủ bộ thành phần: h1, bảng, biểu mẫu, tab, trạng thái", () => {
    render(<UiDemoPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Bộ UI dùng chung" })).toBeTruthy();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByLabelText("Tên tài sản")).toBeTruthy();
    expect(screen.getByRole("tablist")).toBeTruthy();
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
