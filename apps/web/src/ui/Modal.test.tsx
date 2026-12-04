// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, Input, Modal } from "./index";

afterEach(cleanup);

describe("ui/Modal", () => {
  it("đóng thì không render gì", () => {
    render(
      <Modal open={false} title="Thêm tài sản" onClose={() => undefined}>
        nội dung
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("mở: role=dialog + aria-modal + tiêu đề gắn aria-labelledby, focus vào control đầu tiên", () => {
    render(
      <Modal open title="Thêm tài sản" onClose={() => undefined}>
        <Input aria-label="tên" />
      </Modal>,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const heading = screen.getByRole("heading", { name: "Thêm tài sản" });
    expect(dialog.getAttribute("aria-labelledby")).toBe(heading.id);
    // Nút Đóng đứng đầu → nhận focus khi mở
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Đóng" }));
  });

  it("Escape / nút Đóng / bấm nền mờ → onClose", () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open title="X" onClose={onClose}>
        nội dung
      </Modal>,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    fireEvent.mouseDown(container.querySelector(".fixed")!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("bấm vào nội dung hộp thoại KHÔNG đóng", () => {
    const onClose = vi.fn();
    render(
      <Modal open title="X" onClose={onClose}>
        <span>nội dung</span>
      </Modal>,
    );
    fireEvent.mouseDown(screen.getByText("nội dung"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Tab ở phần tử cuối quay về đầu (giữ focus trong hộp thoại)", () => {
    render(
      <Modal open title="X" onClose={() => undefined} footer={<Button>Lưu</Button>}>
        <Input aria-label="tên" />
      </Modal>,
    );
    const close = screen.getByRole("button", { name: "Đóng" });
    const save = screen.getByRole("button", { name: "Lưu" });
    save.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(save);
  });

  it("đóng → trả focus về phần tử đang đứng trước đó", () => {
    const { rerender } = render(
      <>
        <button type="button">mở</button>
        <Modal open={false} title="X" onClose={() => undefined}>
          nội dung
        </Modal>
      </>,
    );
    const opener = screen.getByRole("button", { name: "mở" });
    opener.focus();
    rerender(
      <>
        <button type="button">mở</button>
        <Modal open title="X" onClose={() => undefined}>
          nội dung
        </Modal>
      </>,
    );
    expect(document.activeElement).not.toBe(opener);
    rerender(
      <>
        <button type="button">mở</button>
        <Modal open={false} title="X" onClose={() => undefined}>
          nội dung
        </Modal>
      </>,
    );
    expect(document.activeElement).toBe(opener);
  });
});
