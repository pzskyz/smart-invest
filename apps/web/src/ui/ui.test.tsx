// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Badge,
  Button,
  Card,
  DataTable,
  Disclaimer,
  Field,
  Input,
  LinkButton,
  LoadState,
  Notice,
  PageHeader,
  Section,
  Select,
  Skeleton,
  Stat,
  Tabs,
  Textarea,
} from "./index";

afterEach(cleanup);

describe("ui/Card", () => {
  it("render nội dung bên trong", () => {
    render(<Card>Nội dung</Card>);
    expect(screen.getByText("Nội dung")).toBeTruthy();
  });
});

describe("ui/Section", () => {
  it("tiêu đề là h2 và section được gắn aria-labelledby", () => {
    const { container } = render(<Section title="Nhóm A">nội dung</Section>);
    const heading = screen.getByRole("heading", { name: "Nhóm A" });
    expect(heading.tagName).toBe("H2");
    const section = container.querySelector("section")!;
    expect(section.getAttribute("aria-labelledby")).toBe(heading.id);
  });
});

describe("ui/PageHeader", () => {
  it("tiêu đề là h1 duy nhất", () => {
    render(<PageHeader title="Tiêu đề trang" description="mô tả" />);
    const h1 = screen.getByRole("heading", { level: 1, name: "Tiêu đề trang" });
    expect(h1).toBeTruthy();
    expect(screen.getByText("mô tả")).toBeTruthy();
  });
});

describe("ui/Stat", () => {
  it("hiện nhãn + giá trị, hướng thay đổi dùng mũi tên chứ không dùng màu", () => {
    const { container } = render(
      <Stat label="Tỷ trọng" value="12,5 %" delta={{ direction: "up", label: "+1,2 điểm" }} />,
    );
    expect(screen.getByText("Tỷ trọng")).toBeTruthy();
    expect(screen.getByText("12,5 %")).toBeTruthy();
    expect(screen.getByText("▲")).toBeTruthy();
    // không dùng class màu đỏ/xanh để ám chỉ tăng/giảm
    expect(container.innerHTML).not.toMatch(/text-(red|green|emerald|rose)-/);
  });
});

describe("ui/Badge", () => {
  it("hiện nội dung nhãn", () => {
    render(<Badge tone="accent">Mới</Badge>);
    expect(screen.getByText("Mới")).toBeTruthy();
  });
});

describe("ui/Button", () => {
  it("mặc định type=button để không gửi form ngoài ý muốn", () => {
    render(<Button>Thao tác</Button>);
    expect(screen.getByRole("button", { name: "Thao tác" }).getAttribute("type")).toBe("button");
  });

  it("bấm được, gọi onClick", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Bấm</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Bấm" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disabled thì không gọi onClick", () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Bấm</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Bấm" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("ui/LinkButton", () => {
  it("render thẻ a với href", () => {
    render(<LinkButton href="#/dashboard">Về</LinkButton>);
    expect(screen.getByRole("link", { name: "Về" }).getAttribute("href")).toBe("#/dashboard");
  });
});

describe("ui/Field + Input", () => {
  it("nhãn gắn với control qua htmlFor", () => {
    render(
      <Field label="Tên tài sản" htmlFor="ten">
        <Input id="ten" />
      </Field>,
    );
    expect(screen.getByLabelText("Tên tài sản")).toBe(screen.getByRole("textbox"));
  });

  it("bắt buộc thì có dấu * và set required", () => {
    render(
      <Field label="Tên" htmlFor="ten2" required>
        <Input id="ten2" required />
      </Field>,
    );
    expect(screen.getByRole("textbox").hasAttribute("required")).toBe(true);
  });

  it("lỗi hiện role=alert và control được aria-invalid", () => {
    render(
      <Field label="Tên" htmlFor="ten3" error="Cần nhập.">
        <Input id="ten3" invalid />
      </Field>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Cần nhập.");
    expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe("true");
  });

  it("gợi ý được gắn qua aria-describedby", () => {
    render(
      <Field label="Tên" htmlFor="ten4" hint="gợi ý">
        <Input id="ten4" />
      </Field>,
    );
    expect(screen.getByRole("textbox").getAttribute("aria-describedby")).toBe("ten4-hint");
  });

  it("gợi ý + lỗi cùng lúc → aria-describedby trỏ cả hai", () => {
    render(
      <Field label="Tên" htmlFor="ten5" hint="gợi ý" error="Cần nhập.">
        <Input id="ten5" invalid />
      </Field>,
    );
    const described = screen.getByRole("textbox").getAttribute("aria-describedby");
    expect(described).toContain("ten5-hint");
    expect(described).toContain("ten5-error");
  });

  it("checkbox/range KHÔNG bị áp viền + w-full của ô nhập chữ", () => {
    render(
      <>
        <Input type="checkbox" aria-label="tu chon" />
        <Input type="range" aria-label="muc" className="flex-1" />
      </>,
    );
    const cb = screen.getByLabelText("tu chon");
    expect(cb.className).not.toContain("w-full");
    expect(cb.className).not.toContain("rounded-control");
    // range giữ class riêng do người dùng truyền vào
    expect(screen.getByLabelText("muc").className).toContain("flex-1");
  });
});

describe("ui/Select", () => {
  it("render option và đổi được giá trị", () => {
    render(
      <Field label="Loại" htmlFor="loai">
        <Select id="loai" defaultValue="cash">
          <option value="cash">Tiền mặt</option>
          <option value="gold">Vàng</option>
        </Select>
      </Field>,
    );
    const select = screen.getByLabelText("Loại") as HTMLSelectElement;
    expect(select.value).toBe("cash");
    fireEvent.change(select, { target: { value: "gold" } });
    expect(select.value).toBe("gold");
  });
});

describe("ui/Textarea", () => {
  it("render ô nhiều dòng", () => {
    render(
      <Field label="Ghi chú" htmlFor="ghichu">
        <Textarea id="ghichu" />
      </Field>,
    );
    expect(screen.getByLabelText("Ghi chú").tagName).toBe("TEXTAREA");
  });
});

describe("ui/DataTable", () => {
  const rows = [
    { id: "a", name: "Tiền mặt", weight: 12.5 },
    { id: "b", name: "Vàng", weight: 8.25 },
  ];
  const columns = [
    { key: "name", header: "Tài sản", render: (r: (typeof rows)[number]) => r.name },
    { key: "weight", header: "Tỷ trọng", numeric: true, render: (r: (typeof rows)[number]) => `${r.weight}%` },
  ];

  it("render tiêu đề cột và số dòng", () => {
    render(<DataTable caption="Phân bổ" rowKey={(r) => r.id} rows={rows} columns={columns} />);
    expect(screen.getByRole("columnheader", { name: "Tài sản" })).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(3); // 1 header + 2 dòng
    expect(screen.getByText("12.5%")).toBeTruthy();
  });

  it("cột số căn phải và tabular-nums", () => {
    const { container } = render(<DataTable rowKey={(r) => r.id} rows={rows} columns={columns} />);
    const cell = screen.getByText("12.5%").closest("td")!;
    expect(cell.className).toContain("text-right");
    expect(cell.className).toContain("tabular-nums");
    // bảng cuộn ngang trong khung riêng
    expect(container.querySelector("div")!.className).toContain("overflow-x-auto");
  });

  it("không có dòng thì hiện nội dung rỗng", () => {
    render(<DataTable rowKey={(r) => r.id} rows={[]} columns={columns} empty="Chưa có dữ liệu." />);
    expect(screen.getByText("Chưa có dữ liệu.")).toBeTruthy();
  });
});

describe("ui/Notice", () => {
  it("info hiện role=note; caution dùng màu cảnh báo chứ không dùng đỏ", () => {
    const { container } = render(
      <Notice tone="caution" title="Lưu ý:">
        Số liệu mô phỏng.
      </Notice>,
    );
    expect(screen.getByRole("note").textContent).toContain("Số liệu mô phỏng.");
    expect(container.innerHTML).not.toMatch(/text-(red|green|emerald|rose)-/);
  });
});

describe("ui/Disclaimer", () => {
  it("luôn hiện đầy đủ nội dung miễn trừ", () => {
    render(<Disclaimer>Công cụ tham khảo — KHÔNG phải tư vấn đầu tư.</Disclaimer>);
    expect(screen.getByRole("note").textContent).toContain("KHÔNG phải tư vấn đầu tư.");
  });
});

describe("ui/LoadState", () => {
  it("trạng thái tải: role=status + nhãn cho trình đọc màn hình", () => {
    render(<LoadState loading />);
    expect(screen.getByRole("status").textContent).toContain("Đang tải…");
  });

  it("trạng thái lỗi: role=alert + nút Thử lại gọi onRetry", () => {
    const onRetry = vi.fn();
    render(<LoadState error="Không tải được." onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain("Không tải được.");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("trạng thái rỗng: hướng dẫn + hành động gợi ý", () => {
    render(<LoadState empty emptyText="Chưa có tài sản nào." emptyAction={<Button>Thêm</Button>} />);
    expect(screen.getByText("Chưa có tài sản nào.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Thêm" })).toBeTruthy();
  });

  it("có dữ liệu thì hiện children", () => {
    render(<LoadState>Bảng dữ liệu</LoadState>);
    expect(screen.getByText("Bảng dữ liệu")).toBeTruthy();
  });
});

describe("ui/Skeleton", () => {
  it("ẩn với trình đọc màn hình (aria-hidden)", () => {
    const { container } = render(<Skeleton className="h-3 w-40" />);
    expect(container.firstElementChild!.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("ui/Tabs", () => {
  it("tablist/tab/tabpanel theo ARIA, đổi tab được", () => {
    render(
      <Tabs
        activeId="a"
        onChange={() => undefined}
        items={[
          { id: "a", label: "Tab A", content: <p>Nội dung A</p> },
          { id: "b", label: "Tab B", content: <p>Nội dung B</p> },
        ]}
      />,
    );
    expect(screen.getByRole("tablist")).toBeTruthy();
    const tabA = screen.getByRole("tab", { name: "Tab A" });
    expect(tabA.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("Nội dung A");
  });

  it("bấm tab gọi onChange", () => {
    const onChange = vi.fn();
    render(
      <Tabs
        activeId="a"
        onChange={onChange}
        items={[
          { id: "a", label: "Tab A", content: <p>A</p> },
          { id: "b", label: "Tab B", content: <p>B</p> },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Tab B" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});
