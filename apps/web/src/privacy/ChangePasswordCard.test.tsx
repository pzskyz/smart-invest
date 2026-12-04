// @vitest-environment jsdom
// Test đổi mật khẩu (si-ui-4) — nối POST /api/me/password.
// Hợp đồng: 3 ô, kiểm khớp phía client, 403 → "Mật khẩu hiện tại không đúng",
// KHÔNG lưu mật khẩu vào localStorage.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChangePasswordCard from "./ChangePasswordCard";
import { mockApi, seedAuth } from "../investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

const fill = (testid: string, value: string) =>
  fireEvent.change(screen.getByTestId(testid), { target: { value } });

describe("ChangePasswordCard — đổi mật khẩu", () => {
  it("render 3 ô: hiện tại · mới · nhập lại mới", () => {
    seedAuth();
    mockApi(() => undefined);
    render(<ChangePasswordCard />);
    expect(screen.getByTestId("pw-current")).toBeTruthy();
    expect(screen.getByTestId("pw-new")).toBeTruthy();
    expect(screen.getByTestId("pw-confirm")).toBeTruthy();
  });

  it("kiểm khớp phía client: 2 mật khẩu mới khác nhau → báo lỗi, KHÔNG gọi API", async () => {
    seedAuth();
    const calls = mockApi(() => undefined);
    render(<ChangePasswordCard />);
    fill("pw-current", "mat-khau-cu-123");
    fill("pw-new", "mat-khau-moi-12345");
    fill("pw-confirm", "mat-khau-moi-67890");
    expect(screen.getByText(/không khớp/i)).toBeTruthy();
    expect(screen.getByTestId("pw-submit")).toHaveProperty("disabled", true);
    expect(calls.filter((c) => c.path === "/api/me/password")).toHaveLength(0);
  });

  it("mật khẩu mới <10 ký tự → báo lỗi, nút bị khoá", () => {
    seedAuth();
    mockApi(() => undefined);
    render(<ChangePasswordCard />);
    fill("pw-current", "mat-khau-cu-123");
    fill("pw-new", "ngan");
    fill("pw-confirm", "ngan");
    expect(screen.getByText(/ít nhất 10 ký tự/i)).toBeTruthy();
    expect(screen.getByTestId("pw-submit")).toHaveProperty("disabled", true);
  });

  it("khớp + đủ độ dài → POST /api/me/password đúng body, báo thành công, xoá 3 ô", async () => {
    seedAuth();
    const calls = mockApi((m, p) =>
      m === "POST" && p === "/api/me/password" ? { body: { changed: true } } : undefined,
    );
    render(<ChangePasswordCard />);
    fill("pw-current", "mat-khau-cu-123");
    fill("pw-new", "mat-khau-moi-12345");
    fill("pw-confirm", "mat-khau-moi-12345");
    fireEvent.click(screen.getByTestId("pw-submit"));

    await waitFor(() => expect(screen.getByTestId("pw-done")).toBeTruthy());
    const call = calls.find((c) => c.path === "/api/me/password");
    expect(call?.method).toBe("POST");
    expect(call?.body).toEqual({
      currentPassword: "mat-khau-cu-123",
      newPassword: "mat-khau-moi-12345",
    });
    // Mật khẩu KHÔNG còn trong DOM sau khi gửi thành công.
    expect((screen.getByTestId("pw-current") as HTMLInputElement).value).toBe("");
    expect((screen.getByTestId("pw-new") as HTMLInputElement).value).toBe("");
    expect((screen.getByTestId("pw-confirm") as HTMLInputElement).value).toBe("");
  });

  it("403 (sai mật khẩu hiện tại) → hiện 'Mật khẩu hiện tại không đúng'", async () => {
    seedAuth();
    mockApi((m, p) =>
      m === "POST" && p === "/api/me/password"
        ? { status: 403, body: { error: "Mật khẩu hiện tại không đúng" } }
        : undefined,
    );
    render(<ChangePasswordCard />);
    fill("pw-current", "sai-mat-khau");
    fill("pw-new", "mat-khau-moi-12345");
    fill("pw-confirm", "mat-khau-moi-12345");
    fireEvent.click(screen.getByTestId("pw-submit"));

    await waitFor(() => expect(screen.getByTestId("pw-error")).toBeTruthy());
    expect(screen.getByTestId("pw-error").textContent).toContain("Mật khẩu hiện tại không đúng");
  });

  it("KHÔNG lưu mật khẩu vào localStorage", async () => {
    seedAuth();
    mockApi((m, p) =>
      m === "POST" && p === "/api/me/password" ? { body: { changed: true } } : undefined,
    );
    render(<ChangePasswordCard />);
    fill("pw-current", "mat-khau-cu-123");
    fill("pw-new", "mat-khau-moi-12345");
    fill("pw-confirm", "mat-khau-moi-12345");
    fireEvent.click(screen.getByTestId("pw-submit"));
    await waitFor(() => expect(screen.getByTestId("pw-done")).toBeTruthy());

    const dump = JSON.stringify(localStorage);
    expect(dump).not.toContain("mat-khau-moi-12345");
    expect(dump).not.toContain("mat-khau-cu-123");
  });
});
