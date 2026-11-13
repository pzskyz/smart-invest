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
 * Chống lỗi: thiếu cột bắt buộc, date sai format, qty/price không parse được
 * → ParseError {line, reason} — KHÔNG dừng toàn file (skip dòng lỗi, báo cuối).
 * Hỗ trợ BOM UTF-8 (FEFF) đầu file; header trùng tên khác thứ tự cột.
 */

// ── Types ──────────────────────────────────────────────────

export type BrokerSource = "ssi" | "tcbs" | "vndirect";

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
  /** Format date nguồn (dùng cho parse thủ công) */
  dateFormat: "iso" | "dd/mm/yyyy" | "dd/mm/yyyy hh:mm";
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
};

export const SUPPORTED_SOURCES: BrokerSource[] = ["ssi", "tcbs", "vndirect"];

/** typeMap đã normalize keys qua normalizeHeader — lookup 1 lần không fail */
const NORMALIZED_TYPE_MAPS: Record<BrokerSource, Record<string, ParsedTx["type"]>> = {
  ssi: Object.fromEntries(
    Object.entries(PROFILES.ssi.typeMap).map(([k, v]) => [normalizeHeader(k), v]),
  ),
  tcbs: Object.fromEntries(
    Object.entries(PROFILES.tcbs.typeMap).map(([k, v]) => [normalizeHeader(k), v]),
  ),
  vndirect: Object.fromEntries(
    Object.entries(PROFILES.vndirect.typeMap).map(([k, v]) => [normalizeHeader(k), v]),
  ),
};

// ── Parsers ──────────────────────────────────────────────────

/** Parse date theo format profile → ISO yyyy-mm-dd hoặc null */
function parseDate(raw: string, format: ColumnProfile["dateFormat"]): string | null {
  const v = raw.trim();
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

/**
 * parseBrokerCsv — parse nội dung CSV của 1 nguồn CTCK.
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

  // Header — map theo normalized tên (không phụ thuộc thứ tự cột)
  const headerCols = parseCsvLine(lines[0]);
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
    const cols = parseCsvLine(lines[i]);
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
