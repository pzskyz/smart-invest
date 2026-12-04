// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";
import { NAV_GROUPS, routeLabel } from "./nav-config";
import { SideNav } from "./SideNav";

afterEach(cleanup);

describe("shell/SideNav", () => {
  it("nhóm theo nhiệm vụ, mỗi route hiển thị có đúng 1 mục", () => {
    render(<SideNav currentRouteId="dashboard" />);
    for (const g of NAV_GROUPS) {
      expect(screen.getByRole("button", { name: new RegExp(g.label) })).toBeTruthy();
    }
    // Mỗi route trong nav có đúng 1 link, trỏ đúng hash của route đó.
    for (const id of NAV_GROUPS.flatMap((g) => [...g.routeIds])) {
      const links = screen.getAllByRole("link", { name: routeLabel(id) });
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute("href")).toBe(`#/${id}`);
    }
  });

  it("trang hiện tại có aria-current=page", () => {
    render(<SideNav currentRouteId="gri" />);
    const link = screen.getByRole("link", { name: "GRI" });
    expect(link.getAttribute("aria-current")).toBe("page");
    // route khác không có aria-current
    expect(screen.getByRole("link", { name: "Thuế" }).getAttribute("aria-current")).toBeNull();
  });

  it("nhóm đang chứa trang hiện tại luôn mở (không thu gọn được)", () => {
    render(<SideNav currentRouteId="gri" />);
    const group = screen.getByRole("button", { name: /Thị trường & mô hình/ });
    expect(group.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "GRI" })).toBeTruthy();
  });

  it("nhóm khác thu gọn/mở được bằng nút, aria-expanded đổi theo", () => {
    render(<SideNav currentRouteId="dashboard" />);
    const group = screen.getByRole("button", { name: /Tài sản/ });
    expect(group.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("true");
  });

  it("bấm link gọi onNavigate (đóng menu trượt)", () => {
    const onNavigate = vi.fn();
    render(<SideNav currentRouteId="dashboard" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole("link", { name: "Thuế" }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});

describe("shell/AppShell", () => {
  const base = {
    userId: "u-1",
    username: "tester",
    onLogout: vi.fn(),
    routeId: "dashboard",
    pageTitle: "Tổng quan",
  };

  it("có skip-link tới nội dung chính", () => {
    render(
      <AppShell {...base}>
        <p>Nội dung</p>
      </AppShell>,
    );
    const skip = screen.getByRole("link", { name: "Bỏ qua tới nội dung chính" });
    expect(skip.getAttribute("href")).toBe("#main-content");
    expect(document.getElementById("main-content")).toBeTruthy();
  });

  it("document.title đổi theo trang", async () => {
    const { rerender } = render(
      <AppShell {...base}>
        <p>Nội dung</p>
      </AppShell>,
    );
    await waitFor(() => expect(document.title).toBe("Tổng quan · smart-invest"));
    rerender(
      <AppShell {...base} routeId="gri" pageTitle="GRI">
        <p>Nội dung</p>
      </AppShell>,
    );
    await waitFor(() => expect(document.title).toBe("GRI · smart-invest"));
  });

  it("nút menu mobile có aria-expanded và điều khiển vùng điều hướng", () => {
    render(
      <AppShell {...base}>
        <p>Nội dung</p>
      </AppShell>,
    );
    const btn = screen.getByRole("button", { name: "Mở menu" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(btn.getAttribute("aria-controls")).toBe("app-sidenav");
    expect(document.getElementById("app-sidenav")).toBeTruthy();
  });

  it("mở menu → aria-expanded=true; Esc đóng lại", () => {
    render(
      <AppShell {...base}>
        <p>Nội dung</p>
      </AppShell>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    expect(screen.getByRole("button", { name: "Đóng menu" }).getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Mở menu" }).getAttribute("aria-expanded")).toBe("false");
  });

  it("chuông thông báo nằm ở thanh trên — mọi trang đều thấy", () => {
    render(
      <AppShell {...base} routeId="gri" pageTitle="GRI">
        <p>Nội dung</p>
      </AppShell>,
    );
    // Chuông do shell render, không phụ thuộc trang con.
    expect(screen.getByTestId("notification-center")).toBeTruthy();
    expect(screen.getByTestId("notif-toggle")).toBeTruthy();
  });

  it("nút đăng xuất trong thanh trên gọi onLogout", () => {
    const onLogout = vi.fn();
    render(
      <AppShell {...base} onLogout={onLogout}>
        <p>Nội dung</p>
      </AppShell>,
    );
    fireEvent.click(screen.getByLabelText("logout"));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("điều hướng bằng bàn phím: link trong nav là <a href> nên Tab/Enter được", () => {
    render(
      <AppShell {...base}>
        <p>Nội dung</p>
      </AppShell>,
    );
    const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    const link = within(nav).getByRole("link", { name: "Thuế" });
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("#/tax");
  });
});
