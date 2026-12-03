// Dữ liệu mẫu cho test J5b (trung tính, không tên sản phẩm).
import type { InvestorProfileResponse, MyAllocationGapResponse, MyAllocationResponse } from "@smart-invest/shared";
import type { QuestionsResponse } from "./investorProfileApi.js";

export const QUESTIONS: QuestionsResponse = {
  questions: [
    {
      id: "q_muc_tieu",
      question: "Mục tiêu chính của bạn khi đầu tư là gì?",
      short: "Mục tiêu",
      options: [
        { id: "an_toan", label: "Giữ giá trị tiền", score: 1 },
        { id: "tang_deu", label: "Tăng đều theo thời gian", score: 3 },
        { id: "tang_manh", label: "Tăng trưởng dài hạn", score: 5 },
      ],
    },
    {
      id: "q_thoi_han",
      question: "Bạn giữ tiền trong bao lâu?",
      short: "Thời hạn",
      options: [
        { id: "ngan", label: "Dưới 1 năm", score: 1 },
        { id: "dai", label: "Trên 10 năm", score: 5 },
      ],
    },
    {
      id: "q_rang_buoc",
      question: "Bạn có loại tài sản nào không muốn sở hữu?",
      short: "Ràng buộc",
      options: [
        { id: "khong_crypto", label: "Không sở hữu crypto", score: 3 },
        { id: "khong_han_che", label: "Không có ràng buộc", score: 3 },
      ],
      optionConstraints: { khong_crypto: ["không crypto"], khong_han_che: [] },
    },
  ],
  bands: [
    { id: "bao_thu", label: "Bảo thủ", min: 3, max: 6 },
    { id: "can_bang", label: "Cân bằng", min: 7, max: 11 },
  ],
  disclaimer: "Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư. (từ API questions)",
};

export const PROFILE: InvestorProfileResponse = {
  band: { id: "can_bang", label: "Cân bằng" },
  score: 9,
  scoreRange: { min: 7, max: 11 },
  answers: { q_muc_tieu: "tang_deu", q_thoi_han: "dai", q_rang_buoc: "khong_crypto" },
  constraints: ["không crypto"],
  griTiltEnabled: true,
  contextTiltEnabled: false,
  createdAt: "2026-12-03T00:00:00Z",
  updatedAt: "2026-12-03T00:00:00Z",
  disclaimer: "Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư. (từ API profile)",
};

const M = { cagr: 0.13, volatility: 0.056, maxDrawdown: 0.125, sharpe: 1.01 as number | null, recoveryDays: 77 as number | null };

export const ALLOCATION: MyAllocationResponse = {
  profile: { band: { id: "can_bang", label: "Cân bằng" }, score: 30, constraints: [], griTiltEnabled: true, updatedAt: "2026-12-03T00:00:00Z" },
  template: {
    name: "Sinh lời ổn định",
    ranges: [
      { assetClass: "tien_gui", label: "tiền gửi", min: 40, max: 55 },
      { assetClass: "vang", label: "vàng", min: 10, max: 20 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 15, max: 30 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 10, max: 20 },
      { assetClass: "crypto", label: "crypto", min: 0, max: 5 },
    ],
    weights: [
      { assetClass: "tien_gui", label: "tiền gửi", weight: 46.3415 },
      { assetClass: "vang", label: "vàng", weight: 14.6341 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", weight: 21.9512 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", weight: 14.6341 },
      { assetClass: "crypto", label: "crypto", weight: 2.439 },
    ],
    metrics: { ...M },
    perClass: [
      { assetClass: "tien_gui", label: "tiền gửi", metrics: { cagr: 0.06, volatility: 2e-15, maxDrawdown: 0, sharpe: null, recoveryDays: null } },
      { assetClass: "vang", label: "vàng", metrics: { cagr: 0.12, volatility: 0.15, maxDrawdown: 0.2, sharpe: 0.6, recoveryDays: 300 } },
    ],
    period: { startDate: "2020-01-02", endDate: "2025-12-31" },
    assumptions: ["Tiền gửi là lãi cố định giả định 6%/năm.", "Chưa tính phí giao dịch/thuế."],
    limitations: ["Dải % là tham khảo cấu trúc.", "Dataset chỉ phủ 1 chu kỳ thị trường."],
    pastLabel: "Kết quả quá khứ — không cam kết kết quả tương lai.",
  },
  tilt: {
    enabled: true,
    applied: false,
    gri: { value: 20, date: "2026-12-02", stale: false, bandId: "an_toan", bandLabel: "An toàn" },
    originalWeights: [
      { assetClass: "tien_gui", label: "tiền gửi", weight: 46.3415 },
      { assetClass: "vang", label: "vàng", weight: 14.6341 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", weight: 21.9512 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", weight: 14.6341 },
      { assetClass: "crypto", label: "crypto", weight: 2.439 },
    ],
    adjustedWeights: [
      { assetClass: "tien_gui", label: "tiền gửi", weight: 46.3415 },
      { assetClass: "vang", label: "vàng", weight: 14.6341 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", weight: 21.9512 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", weight: 14.6341 },
      { assetClass: "crypto", label: "crypto", weight: 2.439 },
    ],
    adjustments: [],
    reasons: ["GRI band an_toan (An toàn/Cảnh giác) — không quy tắc nghiêng, giữ template gốc."],
    backtestWithout: { cagr: 0.13, volatility: 0.056, maxDrawdown: 0.125, sharpe: 1.01 },
    backtestWith: { cagr: 0.13, volatility: 0.056, maxDrawdown: 0.125, sharpe: 1.01 },
  },
  excludedClasses: [],
  constraintNotes: [],
  why: [
    { subject: "Bậc hồ sơ", text: "Tổng điểm 30 nằm trong dải [27, 34] của bậc Cân bằng." },
    { subject: "Dải tiền gửi", text: "40–55%: dải cấu trúc của mẫu cho bậc Cân bằng." },
    { subject: "CAGR / biến động", text: "Backtest thật 2020-01-02 → 2025-12-31." },
  ],
  disclaimer: "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo. Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư. (từ API)",
};

/** Bản có nghiêng áp dụng: GRI cao, giảm cổ phiếu, tăng tiền gửi/vàng. */
export const ALLOCATION_TILTED: MyAllocationResponse = {
  ...ALLOCATION,
  tilt: {
    ...ALLOCATION.tilt,
    applied: true,
    gri: { value: 80, date: "2026-12-02", stale: false, bandId: "khung_hoang", bandLabel: "Khủng hoảng" },
    adjustedWeights: [
      { assetClass: "tien_gui", label: "tiền gửi", weight: 58.3415 },
      { assetClass: "vang", label: "vàng", weight: 22.6341 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", weight: 11.9512 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", weight: 4.6341 },
      { assetClass: "crypto", label: "crypto", weight: 2.439 },
    ],
    adjustments: [
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", delta: -10, reason: "GRI band Khủng hoảng: giảm cổ phiếu VN 10 điểm % — phòng thủ mạnh hơn." },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", delta: -10, reason: "GRI band Khủng hoảng: giảm cổ phiếu Mỹ 10 điểm % — phòng thủ trên cả 2 trụ." },
      { assetClass: "tien_gui", label: "tiền gửi", delta: 12, reason: "GRI band Khủng hoảng: tăng tiền gửi 12 điểm % — ưu tiên thanh khoản." },
      { assetClass: "vang", label: "vàng", delta: 8, reason: "GRI band Khủng hoảng: tăng vàng 8 điểm % — lớp trú ẩn." },
    ],
    reasons: ["quy tắc đã áp"],
    backtestWith: { cagr: 0.12, volatility: 0.05, maxDrawdown: 0.1, sharpe: 1.1 },
  },
};

const GAP_WHY = [
  { subject: "Mẫu số", text: "Mẫu số là tổng giá trị 5 lớp trong phạm vi." },
  { subject: "Chứng khoán VND / USD", text: "GIẢ ĐỊNH theo tiền tệ: chứng khoán VND tính vào lớp cổ phiếu VN, chứng khoán USD tính vào lớp cổ phiếu Mỹ." },
];
const GAP_MAPPING = [
  { assetClassCode: "cash", currency: "*", to: "tien_gui", note: "Tiền mặt / tiết kiệm tính vào lớp tiền gửi." },
  { assetClassCode: "real_estate", currency: "*", to: "ngoài phạm vi: bất động sản", note: "Bất động sản nằm ngoài phạm vi phân bổ." },
];
const GAP_BASE = {
  threshold: 5,
  tiltApplied: false,
  mapping: GAP_MAPPING,
  why: GAP_WHY,
  disclaimer: "So sánh tham khảo dựa trên số liệu bạn nhập — KHÔNG phải tư vấn đầu tư.",
  profile: { band: { id: "can_bang", label: "Cân bằng" }, griTiltEnabled: true },
  gri: { value: 20, date: "2026-12-02", stale: false, bandId: "binh_thuong", bandLabel: "Bình thường" },
  unpriced: null,
  importHint: null,
  valuationBasis: "net_invested",
  valuationBasisLabel: "Theo vốn đã bỏ vào (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), chưa theo giá thị trường.",
  warnings: [] as MyAllocationGapResponse["warnings"],
} as const;

const L = (assetClass: string, label: string, amountVND: number, currentPct: number, min: number, max: number) => {
  const status = currentPct > max ? "above" : currentPct < min ? "below" : "in_band";
  const gapPoints = status === "above" ? currentPct - max : status === "below" ? currentPct - min : 0;
  return {
    assetClass, label, amountVND, currentPct, range: { min, max }, targetPct: (min + max) / 2, excluded: false,
    status, gapPoints, adjustVND: 0, flagged: Math.abs(gapPoints) > 5,
    message: Math.abs(gapPoints) > 5
      ? "Loại " + label + ": " + currentPct.toFixed(1) + "% — " + (status === "above" ? "trên" : "dưới") + " dải " + min + "–" + max + "% (lệch so với phân bổ BẠN chọn: " + Math.abs(gapPoints).toFixed(1) + " điểm %). Để về trong dải cần " + (status === "above" ? "bớt" : "thêm") + " khoảng 250.000.000 VND ở loại này."
      : "Loại " + label + ": trong dải.",
  } as const;
};

/** Có tài sản: tiền gửi 70% (trên dải 40–55), vàng 12% (trong dải), VN 18% (trong dải 15–30), Mỹ 0 (dưới dải 10–20), crypto 0. */
export const GAP_OK: MyAllocationGapResponse = {
  ...GAP_BASE,
  state: "ok",
  denominatorVND: 1_000_000_000,
  totalVND: 4_030_000_000,
  flaggedCount: 2,
  layers: [
    L("tien_gui", "tiền gửi", 700_000_000, 70, 40, 55),
    L("vang", "vàng", 120_000_000, 12, 10, 20),
    L("co_phieu_vn", "cổ phiếu VN", 180_000_000, 18, 15, 30),
    L("co_phieu_my", "cổ phiếu Mỹ", 0, 0, 10, 20),
    L("crypto", "crypto", 0, 0, 0, 5),
  ].map((l) => ({ ...l })),
  outside: [{ group: "bat_dong_san", label: "bất động sản", amountVND: 3_000_000_000 }],
  liabilities: { amountVND: 30_000_000 },
  unpriced: { count: 2, reason: "chưa có tỷ giá / tiền tệ chưa hỗ trợ quy đổi VND" },
};

export const GAP_EMPTY: MyAllocationGapResponse = {
  ...GAP_BASE,
  state: "empty",
  denominatorVND: 0,
  totalVND: 0,
  flaggedCount: 0,
  layers: [L("tien_gui", "tiền gửi", 0, 0, 40, 55)].map((l) => ({ ...l })),
  outside: [],
  liabilities: { amountVND: 0 },
  importHint: "Chưa có tài sản — nhập tài sản hoặc giao dịch tại #/import để so sánh.",
};

export const GAP_ONLY_OUTSIDE: MyAllocationGapResponse = {
  ...GAP_OK,
  state: "no_in_scope",
  denominatorVND: 0,
  flaggedCount: 0,
  layers: GAP_EMPTY.layers,
  liabilities: { amountVND: 0 },
  unpriced: null,
};
