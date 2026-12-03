// Dữ liệu mẫu cho test J5b (trung tính, không tên sản phẩm).
import type { InvestorProfileResponse, MyAllocationResponse } from "@smart-invest/shared";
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
