/**
 * B3-N29 — I1 (phần 1): Parser mass-import CSV CTCK (SSI/TCBS/VNDirect).
 *
 * Input: nội dung CSV (string) + định danh nguồn → ImportResult
 * { transactions: ParsedTx[], errors: ParseError[], meta }.
 *
 * ParsedTx shape chuẩn khớp transaction DB (type buy/sell/dividend/fee, qty,
 * price, fee, date ISO, note gốc).
 *
 * Format profile: cấu trúc cột THAM CHIẾU tài liệu công khai phổ biến —
 * nếu không xác minh được với file xuất thật → ghi rõ "giả định cột theo tài
 * liệu phổ biến" + đánh dấu CẦN XÁC MINH user thật khi làm UI wizard
 * (meta.assumptions trong ImportResult).
 *
 * B3-N35 — I2: nguồn `'template'` — bảng điền tay dán từ spreadsheet:
 * TSV (tab — dán trực tiếp từ Numbers/Excel/Google Sheets) hoặc CSV phẩy,
 * header chuẩn tiếng Việt `Ngày | Loại | Mã | Số lượng | Giá | Phí` qua
 * normalizeHeader (không dấu/kh Hoa vẫn ăn). Loại map: mua→buy, bán→sell,
 * cổ tức→dividend, phí→fee. TEMPLATE_CSV là mẫu user copy về điền.
 *
 * Chống lỗi: thiếu cột bắt buộc, date sai format, qty/price không parse được
 * → ParseError {line, reason} — KHÔNG dừng toàn file (skip dòng lỗi, báo cuối).
 * Hỗ trợ BOM UTF-8 (FEFF) đầu file; header trùng tên khác thứ tự cột.
 */

// ── Types ──────────────────────────────────────────────────

export type BrokerSource = "ssi" | "tcbs" | "vndirect" | "template";

export interface ParsedTx {
  type: "buy" | "sell" | "dividend" | "fee";
  qty: number;
  price: number;
  fee: number;
  date: string; // ISO yyyy-mm-dd
  note: string;
}

export interface ParseError {
  line: number; // số dòng trong file (1 = header)
  reason: string;
}

export interface ImportMeta {
  source: BrokerSource;
  totalLines: number;
  okLines: number;
  errorLines: number;
  /** Cảnh báo giả định cột — CẦN XÁC MINH user thật khi làm UI */
  assumptions: string[];
}

export interface ImportResult {
  transactions: ParsedTx[];
  errors: ParseError[];
  meta: ImportMeta;
}

// ── Column profiles (header VN — theo tài liệu phổ biến) ─────

interface ColumnProfile {
  /** Header chuẩn của nguồn (normalized — bỏ dấu, lowercase) */
  mapping: Record<string, string>; // normalized header → canonical field
  /** Format date nguồn (dùng cho parse thủ công); "auto" = dd/mm/yyyy ưu tiên, fallback ISO */
  dateFormat: "iso" | "dd/mm/yyyy" | "dd/mm/yyyy hh:mm" | "auto";
  /** Kiểu giao dịch mặc định map từ giá trị cột type */
  typeMap: Record<string, ParsedTx["type"]>;
  /** Cảnh báo giả định */
  assumption: string;
}

const normalizeHeader = (h: string): string =>
  h
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "")
    .trim();

const PROFILES: Record<BrokerSource, ColumnProfile> = {
  ssi: {
    mapping: {
      // SSI iBoard "Lịch sử giao dịch" xuất CSV — THAM CHIẾU phổ biến

      ngaylenhlenh: "date",
      ngaygiaodich: "date",
      khoiluongkhop: "qty",
      khoiluongkho: "qty",
      malenhdaily: "note",
      malenh: "note",
      lenh: "type",
      loailenh: "type",
      macp: "note",
      gia: "price",
      khomoikhop: "qty",
      klkhop: "qty",
      khoiluong: "qty",
      phigiaodich: "fee",
      phi: "fee",
      sotien: "amount",
    },
    dateFormat: "dd/mm/yyyy",
    typeMap: {
      "mua": "buy",
      "khop lenh mua": "buy",
      "mua vqch": "buy",
      "ban": "sell",
      "khop lenh ban": "sell",
      "mua ban lai co phieu": "dividend",
      "co tuc tien": "dividend",
      "co tuc": "dividend",
      "phi quan ly": "fee",
      "phi luu ky": "fee",
      "phi": "fee",
    },
    assumption:
      "SSI: giả định cột theo file xuất iBoard 'Lịch sử giao dịch' phổ biến (Ngày giao dịch/Lệnh/Giá/Khối lượng khớ/Phí giao dịch) — CẦN XÁC MINH với file thật khi làm UI.",
  },
  tcbs: {
    mapping: {
      // TCBS iInvest "Lịch sử giao dịch" — THAM CHIẾU phổ biến
      ngay: "date",
      ngaythangnam: "date",
      ngaygd: "date",
      macp: "note",
      co_phieu: "note",
      giakhop: "price",
      gia: "price",
      khoiluongkhop: "qty",
      khop: "qty",
      soluong: "qty",
      phi: "fee",
      phigiaodich: "fee",
      loaigiaodich: "type",
      giaodich: "type",
    },
    dateFormat: "dd/mm/yyyy",
    typeMap: {
      "mua": "buy",
      "mua ck": "buy",
      "ban": "sell",
      "ban ck": "sell",
      "co tuc tien": "dividend",
      "co tuc": "dividend",
      "dividend": "dividend",
      "phi": "fee",
      "phi giao dich": "fee",
      "phi quan ly ho so": "fee",
    },
    assumption:
      "TCBS: giả định cột theo file xuất iInvest 'Lịch sử giao dịch' phổ biến (Ngày/Mã CP/Giá khớp/Khối lượng khớp/Loại giao dịch) — CẦN XÁC MINH với file thật khi làm UI.",
  },
  vndirect: {
    mapping: {
      // VNDirect "Lịch sử giao dịch" — THAM CHIẾU phổ biến
      ngaylenh: "date",
      ngaykhop: "date",
      ngaygd: "date",
      symbol: "note",
      macp: "note",
      gia: "price",
      giakhop: "price",
      khoiluong: "qty",
      klkhop: "qty",
      soluong: "qty",
      phi: "fee",
      phigiaodich: "fee",
      lenh: "type",
      loailenh: "type",
      phuongthuc: "type",
    },
    dateFormat: "iso",
    typeMap: {
      "mua": "buy",
      "buy": "buy",
      "ban": "sell",
      "sell": "sell",
      "co tuc": "dividend",
      "dividend": "dividend",
      "phi": "fee",
      "fee": "fee",
    },
    assumption:
      "VNDirect: giả định cột theo file xuất 'Lịch sử giao dịch' phổ biến (Ngày khớp/Symbol/Giá/Khối lượng/Lệnh) + date ISO — CẦN XÁC MINH với file thật khi làm UI.",
  },
  template: {
    // B3-N35 — bảng điền tay: header chuẩn tiếng Việt, user tự điền
    mapping: {
      ngay: "date",
      loai: "type",
      ma: "note",
      macp: "note",
      soluong: "qty",
      khoiluong: "qty",
      gia: "price",
      phi: "fee",
    },
    dateFormat: "auto",
    typeMap: {
      "mua": "buy",
      "ban": "sell",
      "co tuc": "dividend",
      "co tuc tien": "dividend",
      "co tuc co phieu": "dividend",
      "dividend": "dividend",
      "phi": "fee",
      "phi giao dich": "fee",
      "fee": "fee",
    },
    assumption:
      "Template điền tay: cột chuẩn Ngày|Loại|Mã|Số lượng|Giá|Phí — Loại nhận mua/bán/cổ tức/phí; cổ tức/phí điền giá trị vào cột Giá. Date ăn cả dd/mm/yyyy và yyyy-mm-dd.",
  },
};

export const SUPPORTED_SOURCES: BrokerSource[] = ["ssi", "tcbs", "vndirect", "template"];

/**
 * Template mẫu (B3-N35) — user copy về Numbers/Excel/Google Sheets điền rồi
 * dán lại vào wizard (TSV giữ nguyên khi dán, file CSV phẩy cũng ăn).
 */
export const TEMPLATE_CSV = [
  "Ngày,Loại,Mã,Số lượng,Giá,Phí",
  "01/12/2026,mua,VCB,100,88000,15000",
  "05/12/2026,bán,VCB,50,92000,8000",
  "20/12/2026,cổ tức,VCB,,120000,",
  "",
].join("\n");

/** typeMap đã normalize keys qua normalizeHeader — lookup 1 lần không fail */
const NORMALIZED_TYPE_MAPS = Object.fromEntries(
  (Object.keys(PROFILES) as BrokerSource[]).map((src) => [
    src,
    Object.fromEntries(
      Object.entries(PROFILES[src].typeMap).map(([k, v]) => [normalizeHeader(k), v]),
    ),
  ]),
) as Record<BrokerSource, Record<string, ParsedTx["type"]>>;

// ── Parsers ──────────────────────────────────────────────────

/** Parse date theo format profile → ISO yyyy-mm-dd hoặc null */
function parseDate(raw: string, format: ColumnProfile["dateFormat"]): string | null {
  const v = raw.trim();
  if (format === "auto") {
    // Template điền tay: dd/mm/yyyy quen thuộc VN ưu tiên, fallback ISO
    return parseDate(v, "dd/mm/yyyy") ?? parseDate(v, "iso");
  }
  if (format === "iso") {
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    // ISO đầy đủ có giờ
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return null;
  }
  // dd/mm/yyyy (có thể kèm hh:mm:ss) — validate ngày thật (31/02 sai)
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const dt = new Date(Number(y), Number(mo) - 1, Number(d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== Number(y) ||
    dt.getMonth() !== Number(mo) - 1 ||
    dt.getDate() !== Number(d)
  ) {
    return null; // ngày không tồn tại (31/02...)
  }
  return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function parseNumber(raw: string): number | null {
  // Bỏ dấu chấm nghìn VN (1.234.567) và thay phẩy thập phân (1234,56) nếu có
  let v = raw.trim().replace(/,/g, ".");
  // Nếu nhiều dấu chấm → coi là phân tách nghìn (VN format)
  const dots = (v.match(/\./g) ?? []).length;
  if (dots > 1) v = v.replace(/\./g, "");
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Parse 1 dòng CSV xử lý quoted field */
export function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuote = false;
  for (const c of line) {
    if (c === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (c === "," && !inQuote) {
      cols.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  cols.push(cur);
  return cols.map((c) => c.trim());
}

// ── Main parser ──────────────────────────────────────────────

/** Tách 1 dòng TSV (dán từ spreadsheet — tab phân cột, không cần quoted) */
function parseTsvLine(line: string): string[] {
  return line.split("\t").map((c) => c.trim());
}

/**
 * parseBrokerCsv — parse nội dung CSV của 1 nguồn CTCK.
 * Nguồn 'template' (B3-N35): tự nhận delimiter — header có TAB → TSV
 * (dán từ spreadsheet), không TAB → CSV phẩy. Cùng engine phía sau.
 * Dòng lỗi skip + ghi ParseError {line, reason}; KHÔNG dừng file.
 */
export function parseBrokerCsv(content: string, source: BrokerSource): ImportResult {
  const profile = PROFILES[source];
  const errors: ParseError[] = [];
  const transactions: ParsedTx[] = [];

  // BOM UTF-8
  const clean = content.replace(/^\uFEFF/, "");
  const lines = clean.trim().split("\n");
  if (lines.length < 2) {
    return {
      transactions: [],
      errors: [{ line: 0, reason: "File rỗng hoặc chỉ có header" }],
      meta: {
        source,
        totalLines: lines.length,
        okLines: 0,
        errorLines: 0,
        assumptions: [profile.assumption],
      },
    };
  }

  // Delimiter: template ưu tiên TSV khi có TAB ở header (dán spreadsheet);
  // các nguồn CTCK file xuất luôn CSV phẩy.
  const isTsv = source === "template" && lines[0].includes("\t");
  const splitLine = (l: string): string[] => (isTsv ? parseTsvLine(l) : parseCsvLine(l));

  // Header — map theo normalized tên (không phụ thuộc thứ tự cột)
  const headerCols = splitLine(lines[0]);
  const colFields: Array<string | null> = headerCols.map((h) => {
    const norm = normalizeHeader(h);
    return profile.mapping[norm] ?? null;
  });

  const missingRequired = ["date", "type"].filter(
    (f) => !colFields.includes(f),
  );
  if (missingRequired.length > 0) {
    return {
      transactions: [],
      errors: [
        {
          line: 1,
          reason: `Header thiếu cột bắt buộc: ${missingRequired.join(", ")} — kiểm tra nguồn xuất ${source.toUpperCase()}`,
        },
      ],
      meta: {
        source,
        totalLines: lines.length,
        okLines: 0,
        errorLines: lines.length - 1,
        assumptions: [profile.assumption],
      },
    };
  }

  for (let i = 1; i < lines.length; i++) {
    const lineNo = i + 1;
    const cols = splitLine(lines[i]);
    if (cols.every((c) => c === "")) continue; // dòng trống

    const values: Record<string, string> = {};
    colFields.forEach((field, idx) => {
      if (field) values[field] = cols[idx] ?? "";
    });

    // Date
    const date = values.date ? parseDate(values.date, profile.dateFormat) : null;
    if (!date) {
      errors.push({ line: lineNo, reason: `Date sai format: "${values.date ?? ""}"` });
      continue;
    }

    // Type qua typeMap
    const rawType = (values.type ?? "").toLowerCase().trim();
    const type = NORMALIZED_TYPE_MAPS[source][normalizeHeader(rawType)];
    if (!type) {
      errors.push({ line: lineNo, reason: `Loại giao dịch không nhận ra: "${rawType}"` });
      continue;
    }

    // qty/price/fee
    const qty = values.qty !== undefined ? parseNumber(values.qty) : null;
    const price = values.price !== undefined ? parseNumber(values.price) : null;
    const fee = values.fee !== undefined ? parseNumber(values.fee) : 0;

    if (type === "buy" || type === "sell") {
      if (qty === null || qty <= 0) {
        errors.push({ line: lineNo, reason: `Qty không parse được: "${values.qty ?? ""}"` });
        continue;
      }
      if (price === null || price <= 0) {
        errors.push({ line: lineNo, reason: `Price không parse được: "${values.price ?? ""}"` });
        continue;
      }
    } else if (type === "dividend") {
      if (price === null) {
        errors.push({ line: lineNo, reason: `Dividend thiếu giá trị: "${values.price ?? ""}"` });
        continue;
      }
    }

    transactions.push({
      type,
      qty: qty ?? 0,
      price: price ?? 0,
      fee: fee ?? 0,
      date,
      note: `${source.toUpperCase()}: ${values.note ?? rawType}`.slice(0, 200),
    });
  }

  return {
    transactions,
    errors,
    meta: {
      source,
      totalLines: lines.length - 1,
      okLines: transactions.length,
      errorLines: errors.length,
      assumptions: [profile.assumption],
    },
  };
}
