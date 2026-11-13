// Test import-parser (B3-N29 — I1): 3 format CTCK + BOM + header thứ tự + lỗi.
import { describe, expect, it } from "vitest";
import {
  parseBrokerCsv,
  parseCsvLine,
  SUPPORTED_SOURCES,
  TEMPLATE_CSV,
} from "../src/import-parser.js";

// ── Fixtures tự tạo (CẦN XÁC MINH user thật khi làm UI — ghi trong meta) ──

const SSI_CSV = `Ngày giao dịch,Lệnh,Mã CP,Giá,Khối lượng khớ,Phí giao dịch
01/02/2024,Khớp lệnh mua,VCB,88000,100,5000
05/02/2024,Khớp lệnh bán,VCB,92000,50,3000
10/02/2024,Cổ tức tiền,VCB,2000,,0`;

const TCBS_CSV = `Ngày,Mã CP,Giá khớp,Khối lượng khớp,Phí,Loại giao dịch
15/03/2024,FPT,120000,200,10000,Mua CK
20/03/2024,FPT,125000,100,5000,Bán CK
25/03/2024,FPT,3000,,0,Cổ tức tiền`;

const VNDIRECT_CSV = `Ngày khớp,Symbol,Giá,Khối lượng,Lệnh,Phí giao dịch
2024-04-01,VNM,65000,300,BUY,8000
2024-04-05,VNM,68000,150,SELL,4000`;

describe("parseBrokerCsv — 3 format CTCK (B3-N29)", () => {
  it("AC1: SSI happy path — dd/mm/yyyy + typeMap khớp lệnh mua/bán + cổ tức", () => {
    const r = parseBrokerCsv(SSI_CSV, "ssi");
    expect(r.transactions).toHaveLength(3);
    expect(r.errors).toHaveLength(0);
    const [buy, sell, div] = r.transactions;
    expect(buy.type).toBe("buy");
    expect(buy.date).toBe("2024-02-01");
    expect(buy.qty).toBe(100);
    expect(buy.price).toBe(88000);
    expect(buy.fee).toBe(5000);
    expect(buy.note).toContain("SSI");
    expect(sell.type).toBe("sell");
    expect(sell.date).toBe("2024-02-05");
    expect(div.type).toBe("dividend");
    expect(div.price).toBe(2000);
    expect(r.meta.assumptions[0]).toContain("CẦN XÁC MINH");
  });

  it("TCBS happy path — header thứ tự khác vẫn parse (map theo tên)", () => {
    const r = parseBrokerCsv(TCBS_CSV, "tcbs");
    expect(r.transactions).toHaveLength(3);
    expect(r.errors).toHaveLength(0);
    expect(r.transactions[0].type).toBe("buy");
    expect(r.transactions[0].qty).toBe(200);
    expect(r.transactions[2].type).toBe("dividend");
  });

  it("VNDirect happy path — date ISO", () => {
    const r = parseBrokerCsv(VNDIRECT_CSV, "vndirect");
    expect(r.transactions).toHaveLength(2);
    expect(r.transactions[0].date).toBe("2024-04-01");
    expect(r.transactions[1].type).toBe("sell");
  });

  it("AC2: ParsedTx shape khớp transaction DB (type/qty/price/fee/date/note)", () => {
    const r = parseBrokerCsv(SSI_CSV, "ssi");
    const tx = r.transactions[0];
    expect(Object.keys(tx).sort()).toEqual(
      ["date", "fee", "note", "price", "qty", "type"].sort(),
    );
    expect(["buy", "sell", "dividend", "fee"]).toContain(tx.type);
    expect(typeof tx.qty).toBe("number");
    expect(typeof tx.price).toBe("number");
    expect(typeof tx.fee).toBe("number");
  });

  it("AC3: ghép lỗi — date sai + type lạ + qty hỏng → skip dòng, không dừng file", () => {
    const csv = `Ngày giao dịch,Lệnh,Mã CP,Giá,Khối lượng khớ,Phí giao dịch
01/02/2024,Khớp lệnh mua,VCB,88000,100,5000
31/02/2024,Khớp lệnh mua,VCB,88000,100,5000
02/02/2024,Lệnh lạ hoàn toàn,VCB,88000,100,0
03/02/2024,Khớp lệnh mua,VCB,không-số,100,0
04/02/2024,Khớp lệnh bán,VCB,90000,50,2000`;
    const r = parseBrokerCsv(csv, "ssi");
    // 2 dòng OK (đầu + cuối)
    expect(r.transactions).toHaveLength(2);
    expect(r.errors).toHaveLength(3);
    expect(r.errors[0].line).toBe(3); // date sai (31/02)
    expect(r.errors[1].line).toBe(4); // type lạ
    expect(r.errors[2].line).toBe(5); // qty hỏng
    // Dòng cuối vẫn parse được
    expect(r.transactions[1].qty).toBe(50);
    expect(r.meta.okLines).toBe(2);
    expect(r.meta.errorLines).toBe(3);
  });

  it("BOM UTF-8 đầu file — parse vẫn OK", () => {
    const r = parseBrokerCsv("\uFEFF" + SSI_CSV, "ssi");
    expect(r.transactions).toHaveLength(3);
    expect(r.errors).toHaveLength(0);
  });

  it("header trùng tên khác thứ tự cột — vẫn map đúng theo tên", () => {
    const reordered = `Phí giao dịch,Lệnh,Giá,Khối lượng khớ,Ngày giao dịch,Mã CP
1000,Khớp lệnh mua,88000,100,01/02/2024,VCB`;
    const r = parseBrokerCsv(reordered, "ssi");
    expect(r.transactions).toHaveLength(1);
    expect(r.transactions[0].type).toBe("buy");
    expect(r.transactions[0].qty).toBe(100);
    expect(r.transactions[0].price).toBe(88000);
    expect(r.transactions[0].date).toBe("2024-02-01");
    expect(r.transactions[0].fee).toBe(1000);
  });

  it("header thiếu cột bắt buộc (date/type) → error line 1, không crash", () => {
    const bad = `Mã CP,Giá,Khối lượng
VCB,88000,100`;
    const r = parseBrokerCsv(bad, "ssi");
    expect(r.transactions).toHaveLength(0);
    expect(r.errors[0].line).toBe(1);
    expect(r.errors[0].reason).toContain("Header thiếu cột bắt buộc");
  });

  it("file rỗng/chỉ header → error 'File rỗng' + assumptions vẫn trả", () => {
    const r1 = parseBrokerCsv("", "tcbs");
    expect(r1.errors[0].reason).toContain("File rỗng");
    const r2 = parseBrokerCsv("Ngày,Mã CP", "tcbs");
    expect(r2.meta.assumptions[0]).toContain("CẦN XÁC MINH");
  });

  it("SUPPORTED_SOURCES ≥3 (ssi/tcbs/vndirect + template B3-N35)", () => {
    expect(SUPPORTED_SOURCES).toEqual(["ssi", "tcbs", "vndirect", "template"]);
  });
});

describe("parseCsvLine — quoted field", () => {
  it("quote chứa dấu phẩy không tách sai", () => {
    const cols = parseCsvLine('2024-01-01,buy,"Ghi chú, có dấu phẩy",88000');
    expect(cols).toHaveLength(4);
    expect(cols[2]).toBe("Ghi chú, có dấu phẩy");
  });
});

// ── B3-N35 — I2: Template điền tay (TSV dán spreadsheet + CSV phẩy) ──────

// Dán từ Numbers/Excel/Google Sheets → tab-separated, header có dấu
const TEMPLATE_TSV = [
  "Ngày\tLoại\tMã\tSố lượng\tGiá\tPhí",
  "01/12/2026\tmua\tVCB\t100\t88000\t15000",
  "05/12/2026\tbán\tVCB\t50\t92000\t8000",
  "20/12/2026\tcổ tức\tVCB\t\t120000\t",
  "22/12/2026\tphí\tVCB\t\t\t50000",
].join("\n");

describe("template source (B3-N35)", () => {
  it("TSV dán spreadsheet chuẩn — 4 dòng ăn, map đủ buy/sell/dividend/fee", () => {
    const r = parseBrokerCsv(TEMPLATE_TSV, "template");
    expect(r.errors).toEqual([]);
    expect(r.transactions).toHaveLength(4);
    expect(r.transactions.map((t) => t.type)).toEqual([
      "buy",
      "sell",
      "dividend",
      "fee",
    ]);
    expect(r.transactions[0]).toMatchObject({
      type: "buy",
      qty: 100,
      price: 88000,
      fee: 15000,
      date: "2026-12-01",
      note: expect.stringContaining("VCB"),
    });
    // dividend: giá trị cổ tức ở cột Giá
    expect(r.transactions[2]).toMatchObject({ type: "dividend", price: 120000 });
    // meta nguồn template
    expect(r.meta.source).toBe("template");
    expect(r.meta.okLines).toBe(4);
  });

  it("CSV phẩy cùng engine — header biến thể không dấu/kh hoa vẫn ăn", () => {
    const csv = [
      "ngay,loai,ma,so luong,gia,phi",
      "02/12/2026,MUA,fpt,10,120000,5000",
      "03/12/2026,BAN,fpt,5,125000,3000",
    ].join("\n");
    const r = parseBrokerCsv(csv, "template");
    expect(r.errors).toEqual([]);
    expect(r.transactions).toHaveLength(2);
    expect(r.transactions[0]).toMatchObject({ type: "buy", qty: 10, price: 120000 });
    expect(r.transactions[1]).toMatchObject({ type: "sell", qty: 5 });
  });

  it("map Loại tiếng Việt đủ: mua/bán/cổ tức/phí (+ biến thể có dấu khác vị trí)", () => {
    const csv = [
      "Ngày,Loại,Mã,Số lượng,Giá,Phí",
      "01/12/2026,Mua,VCB,1,88000,0",
      "02/12/2026,Bán,VCB,1,88000,0",
      "03/12/2026,Cổ tức tiền,VCB,,1000,0",
      "04/12/2026,Cổ tức cổ phiếu,VCB,,2000,0",
      "05/12/2026,Phí giao dịch,VCB,,,10000",
      "06/12/2026,Dividend,VCB,,3000,0",
    ].join("\n");
    const r = parseBrokerCsv(csv, "template");
    expect(r.errors).toEqual([]);
    expect(r.transactions.map((t) => t.type)).toEqual([
      "buy",
      "sell",
      "dividend",
      "dividend",
      "fee",
      "dividend",
    ]);
  });

  it("lỗi dòng: Loại lạ + Ngày sai → ParseError có line, dòng tốt vẫn ăn", () => {
    const csv = [
      "Ngày,Loại,Mã,Số lượng,Giá,Phí",
      "01/12/2026,chuyển khoản,VCB,1,88000,0",
      "02/12/2026,mua,VCB,2,90000,0",
      "31/02/2026,mua,VCB,3,90000,0",
    ].join("\n");
    const r = parseBrokerCsv(csv, "template");
    expect(r.transactions).toHaveLength(1);
    expect(r.transactions[0]?.qty).toBe(2);
    expect(r.errors).toHaveLength(2);
    expect(r.errors[0]).toMatchObject({ line: 2, reason: expect.stringContaining("Loại") });
    expect(r.errors[1]).toMatchObject({ line: 4, reason: expect.stringContaining("Date") });
  });

  it("date ISO yyyy-mm-dd cũng ăn (auto: dd/mm/yyyy ưu tiên, fallback ISO)", () => {
    const csv = [
      "Ngày,Loại,Mã,Số lượng,Giá,Phí",
      "2026-12-01,mua,VCB,1,88000,0",
    ].join("\n");
    const r = parseBrokerCsv(csv, "template");
    expect(r.errors).toEqual([]);
    expect(r.transactions[0]?.date).toBe("2026-12-01");
  });

  it("rỗng / chỉ header → ParseError line 0, không crash", () => {
    for (const content of ["", "Ngày,Loại,Mã,Số lượng,Giá,Phí"]) {
      const r = parseBrokerCsv(content, "template");
      expect(r.transactions).toEqual([]);
      expect(r.errors[0]?.line).toBe(0);
      expect(r.errors[0]?.reason).toContain("rỗng hoặc chỉ có header");
    }
  });

  it("TEMPLATE_CSV mẫu tự parse được — 3 giao dịch mẫu", () => {
    expect(SUPPORTED_SOURCES).toContain("template");
    const r = parseBrokerCsv(TEMPLATE_CSV, "template");
    expect(r.errors).toEqual([]);
    expect(r.transactions).toHaveLength(3);
    expect(r.transactions.map((t) => t.type)).toEqual(["buy", "sell", "dividend"]);
  });

  it("header thiếu cột bắt buộc (thiếu Loại) → lỗi header rõ ràng", () => {
    const csv = ["Ngày,Mã,Số lượng,Giá,Phí", "01/12/2026,VCB,1,88000,0"].join("\n");
    const r = parseBrokerCsv(csv, "template");
    expect(r.transactions).toEqual([]);
    expect(r.errors[0]?.reason).toContain("Header thiếu cột bắt buộc");
    expect(r.errors[0]?.reason).toContain("type");
  });
});
