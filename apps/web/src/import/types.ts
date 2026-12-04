import type { AssetGroup } from "../api.js";

/**
 * Kiểu + hằng của wizard Nhập dữ liệu (B3-N31 — I1 phần 3).
 * Tách ra khỏi ImportWizard.tsx ở si-ui-4 để file gọn.
 */
export type BrokerSource = "ssi" | "tcbs" | "vndirect" | "template";
export type WizardStep = 1 | 2 | 3;

export interface ParsedTx {
  type: string;
  qty: number;
  price: number;
  fee: number;
  date: string;
  note: string;
}

export interface ParseError {
  line: number;
  reason: string;
}

export interface ImportMeta {
  source: string;
  totalLines: number;
  okLines: number;
  errorLines: number;
  assumptions: string[];
}

export interface PreviewResponse {
  preview: ParsedTx[];
  errors: ParseError[];
  meta: ImportMeta;
  disclaimer: string;
}

export interface CommitResponse {
  imported: number;
  skipped: number;
  errorLines: number;
  disclaimer: string;
}

export const SOURCES: Array<{ id: BrokerSource; label: string }> = [
  { id: "ssi", label: "SSI (iBoard)" },
  { id: "tcbs", label: "TCBS (iInvest)" },
  { id: "vndirect", label: "VNDirect" },
  { id: "template", label: "Template điền tay" },
];

// Mẫu template điền tay (B3-N36) — hardcode khớp hằng số TEMPLATE_CSV của
// packages/backtest/src/import-parser.ts (B3-N35, đã đối chiếu shape thật):
// cùng header + 3 dòng ví dụ mua/bán/cổ tức. apps/web không import
// @smart-invest/backtest để tránh kéo cả engine backtest vào bundle web —
// test khẳng định chuỗi này khớp đúng shape engine.
export const TEMPLATE_SAMPLE = [
  "Ngày,Loại,Mã,Số lượng,Giá,Phí",
  "01/12/2026,mua,VCB,100,88000,15000",
  "05/12/2026,bán,VCB,50,92000,8000",
  "20/12/2026,cổ tức,VCB,,120000,",
].join("\n");

export type { AssetGroup };
