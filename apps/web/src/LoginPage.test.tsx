// @vitest-environment jsdom
// B2-N16 — test LoginPage: render form, login thành công lưu token + gọi
// onLogin, login 401 xoá token + hiển thị lỗi.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LoginPage from "./LoginPage";

const OK_RESPONSE = { token: "tok.1234567890.abcdef", userId: "user-uuid-1" };

describe("LoginPage — Frontend Login MVP (B2-N16)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    cleanup();
  });

  it("render form username + password + nút Đăng nhập", () => {
    render(<LoginPage onLogin={() => {}} />);
    expect(screen.getByLabelText("login form")).toBeTruthy();
    expect(screen.getByLabelText("Username")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeTruthy();
  });

  it("đăng ký: đổi sang form tạo tài khoản → POST /api/auth/register kèm mã mời, lưu token", async () => {
    const onLogin = vi.fn();
    const seen: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        seen.push({ url: String(url), body: JSON.parse(String(init?.body)) });
        return { ok: true, status: 201, json: async () => OK_RESPONSE } as unknown as Response;
      }),
    );
    render(<LoginPage onLogin={onLogin} />);
    fireEvent.click(screen.getByRole("button", { name: "Chưa có tài khoản? Đăng ký" }));
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "nguoi.moi" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "mat-khau-dai-123" } });
    fireEvent.change(screen.getByLabelText("Mã mời (nếu có)"), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    await waitFor(() => expect(onLogin).toHaveBeenCalled());
    expect(seen[0]!.url).toContain("/api/auth/register");
    expect(seen[0]!.body).toEqual({ username: "nguoi.moi", password: "mat-khau-dai-123", inviteCode: "ABC" });
    expect(localStorage.getItem("si_token")).toBe(OK_RESPONSE.token);
  });

  it("login thành công → lưu si_token + si_user + gọi onLogin", async () => {
    const onLogin = vi.fn();
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      expect(String(url)).toContain("/api/auth/login");
      return { ok: true, status: 200, json: async () => OK_RESPONSE } as unknown as Response;
    });
    vi.stubGlobal("fetch", fetchFn);

    render(<LoginPage onLogin={onLogin} />);
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "sep" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => expect(onLogin).toHaveBeenCalled());
    expect(onLogin.mock.calls[0][0]).toEqual({
      token: OK_RESPONSE.token,
      userId: OK_RESPONSE.userId,
      username: "sep",
    });
    expect(localStorage.getItem("si_token")).toBe(OK_RESPONSE.token);
    expect(JSON.parse(localStorage.getItem("si_user")!)).toEqual({
      userId: OK_RESPONSE.userId,
      username: "sep",
    });
  });

  it("login 401 → xoá si_token + hiển thị lỗi", async () => {
    const onLogin = vi.fn();
    const fetchFn = vi.fn(async () => {
      return {
        ok: false,
        status: 401,
        json: async () => ({ error: "Sai username hoặc password" }),
      } as unknown as Response;
    });
    vi.stubGlobal("fetch", fetchFn);
    // Token cũ rớ sẵn — 401 phải xoá
    localStorage.setItem("si_token", "old-token");

    render(<LoginPage onLogin={onLogin} />);
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "sep" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(screen.getByText("Sai username hoặc password")).toBeTruthy();
    });
    expect(localStorage.getItem("si_token")).toBeNull();
    expect(onLogin).not.toHaveBeenCalled();
  });
});
