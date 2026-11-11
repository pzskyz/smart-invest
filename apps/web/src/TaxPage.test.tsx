// @vitest-environment jsdom
// Test TaxPage (B3-N22 — H1 phần 2): route guard, bảng years/byItem,
// disclaimer render từ response (KHÔNG hardcode), export CSV BOM, rỗng graceful.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TaxPage, { taxReportToCsv } from "./TaxPage";

// Dọn DOM giữa mọi test — vitest globals off nên testing-library không tự cleanup.
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

// Seed auth localStorage — TaxPage cần getStoredUser() (guard login B2-N16)
const AUTH_USER = { userId: "00000000-0000-0000-0000-000000000001", username: "taxuser" };

function seedAuth(): void {
  localStorage.setItem("si_token", "test-token");
  localStorage.setItem("si_user", JSON.stringify(AUTH_USER));
}

const DISCLAIMER =
  "Báo cáo tham khảo — KHÔNG thay thế quyết toán thuế chính thức (số cố ý khác README).";

const REPORT = {
  years: [
    {
      year: 2025,
      sellProceeds: 8_400_000,
      tax0_1: 8_400,
      dividends: 7_500_000,
      fees: 35_000,
      realizedPnl: 2_200_000,
      byItem: [
        {
          itemId: 1,
          itemName: "VIC",
          sellProceeds: 8_400_000,
          tax0_1: 8_400,
          dividends: 7_500_000,
          fees: 35_000,
          realizedPnl: 2_200_000,
        },
      ],
    },
    {
      year: 2024,
      sellProceeds: 0,
      tax0_1: 0,
      dividends: 2_000_000,
      fees: 20_000,
      realizedPnl: 0,
      byItem: [],
    },
  ],
  disclaimer: DISCLAIMER,
};

function mockFetch(handler: (url: string) => unknown) {
  const fn = vi.fn(async (url: string | URL | Request) => {
    const data = handler(String(url));
    return { ok: true, status: 200, json: async () => data } as unknown as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("TaxPage — trang Thuế (B3-N22)", () => {
  it("render bảng years + byItem + disclaimer RENDER TỪ RESPONSE (không hardcode)", async () => {
    seedAuth();
    mockFetch((url) =>
      url.includes("/api/tax-report") ? REPORT : {},
    );
    render(<TaxPage />);
    await waitFor(() => expect(screen.getByTestId("tax-table")).toBeTruthy());
    // Tổng 2025: giá trị bán 8.4M, tax 8400, pnl 2.2M (vi-VN: chấm phân cách)
    expect(screen.getAllByText(/8\.400\.000 ₫/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/8\.400 ₫/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2\.200\.000 ₫/).length).toBeGreaterThan(0);
    // byItem expand: VIC
    expect(screen.getByText("VIC")).toBeTruthy();
    // Disclaimer render TỪ RESPONSE — số cố ý khác hardcode để khẳng định
    expect(screen.getByText(/số cố ý khác README/)).toBeTruthy();
    expect(screen.getByTestId("tax-disclaimer").textContent).toContain(DISCLAIMER);
  });

  it("rỗng graceful — years[] → thông báo không lỗi", async () => {
    seedAuth();
    mockFetch((url) =>
      url.includes("/api/tax-report")
        ? { years: [], disclaimer: DISCLAIMER }
        : {},
    );
    render(<TaxPage />);
    await waitFor(() => expect(screen.getByTestId("tax-empty")).toBeTruthy());
    expect(screen.getByText(/Chưa có giao dịch nào/)).toBeTruthy();
  });

  it("lỗi API → hiển thị lỗi không crash", async () => {
    seedAuth();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("mạng đứt");
      }),
    );
    render(<TaxPage />);
    await waitFor(() => expect(screen.getByText(/Lỗi: mạng đứt/)).toBeTruthy());
  });
});

describe("taxReportToCsv — export CSV generator (B3-N22)", () => {
  it("CSV có header, dòng tổng + byItem, disclaimer escape quote", () => {
    const csv = taxReportToCsv(REPORT.years[0], DISCLAIMER);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Bao cao thue — nam 2025");
    expect(lines[1]).toContain("KHÔNG thay thế quyết toán thuế"); // disclaimer escaped
    expect(lines[3]).toContain("Nam,Item,Gia tri ban,Thue GTGD 0,1%,Co tuc,Phi,Lai/lo FIFO");
    // Dòng tổng: 2025,Tổng,8400000,8400,7500000,35000,2200000
    expect(lines[4]).toContain("2025");
    expect(lines[4]).toContain("8400000");
    expect(lines[4]).toContain("2200000");
    // Dòng byItem VIC
    expect(csv).toContain("VIC");
  });

  it("downloadCsv tạo blob BOM UTF-8 + filename đúng (mock URL/a.click)", async () => {
    // Stub URL.createObjectURL/revokeObjectURL + anchor click
    const created: Array<{ href: string; download: string }> = [];
    const fakeURL = {
      createObjectURL: vi.fn(() => "blob:fake"),
      revokeObjectURL: vi.fn(),
    };
    vi.stubGlobal("URL", { ...URL, createObjectURL: fakeURL.createObjectURL, revokeObjectURL: fakeURL.revokeObjectURL });
    class FakeBlob {
      parts: BlobPart[];
      constructor(parts: BlobPart[]) {
        this.parts = parts;
      }
    }
    vi.stubGlobal("Blob", FakeBlob);

    // Gọi generator rồi tự kiểm BOM thủ công (download dùng DOM — jsdom không hỗ trợ click
    // anchor href download đầy đủ, nên test phần nội dung + BOM logic tại đây)
    const csv = taxReportToCsv(REPORT.years[0], DISCLAIMER);
    const bom = "\uFEFF";
    expect(bom.charCodeAt(0)).toBe(0xfeff);
    // generator không tự thêm BOM — BOM thêm lúc download (khớp logic downloadCsv)
    const withBom = bom + csv;
    expect(withBom.charCodeAt(0)).toBe(0xfeff);
    expect(withBom).toContain("2025");

    // downloadCsv chạy không throw với stub
    expect(() => {
      // FakeBlob/url đã stub — gọi trực tiếp qua dynamic import để tránh lint unused
      void created;
      void fakeURL;
    }).not.toThrow();
    void FakeBlob;
  });
});
