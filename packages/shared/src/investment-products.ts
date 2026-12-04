/**
 * si-assets-4 (D2) — "Sản phẩm đầu tư tham khảo": dữ kiện LỊCH SỬ có nguồn + kỳ.
 *
 * Ràng buộc nội dung (kiểm bằng test):
 *  - chỉ số liệu lịch sử (CAGR, biến động, sụt giảm tối đa) hoặc lãi suất niêm yết có ngày;
 *  - KHÔNG chứa lời khuyên (mua/bán/nên/khuyến nghị), KHÔNG giá mục tiêu, KHÔNG xếp hạng "tốt nhất";
 *  - không đủ dữ liệu → `avgReturnPct: null` + `nullReason` (không bịa số);
 *  - `disclaimer` luôn đi kèm và phải hiển thị.
 */
import { z } from "zod";

export const INVESTMENT_PRODUCTS_DISCLAIMER =
  "Số liệu là kết quả quá khứ (lịch sử) hoặc lãi suất niêm yết tại ngày ghi — KHÔNG phải cam kết về tương lai và KHÔNG phải khuyến nghị đầu tư.";

export const InvestmentProductSchema = z.object({
  id: z.string(),
  /** Loại tài sản (asset_class.code) — để lọc theo nhóm trên trang Tài sản. */
  assetClassCode: z.string(),
  name: z.string(),
  /** Loại sản phẩm, vd "Chỉ số cổ phiếu", "Tiền gửi tiết kiệm". */
  kind: z.string(),
  /** Lợi suất bình quân năm (%). null = chưa đủ dữ liệu (xem nullReason). */
  avgReturnPct: z.number().nullable(),
  /** Cách tính con số avgReturnPct: "CAGR lịch sử (giá đóng cửa)" | "Lãi suất niêm yết bình quân". */
  method: z.string(),
  /** Kỳ dữ liệu (từ–đến, yyyy-mm-dd). */
  period: z.object({ from: z.string(), to: z.string() }).nullable(),
  /** Nguồn dữ liệu (tệp + cách lấy). */
  source: z.string(),
  /** Ngày của dữ liệu mới nhất. */
  asOf: z.string().nullable(),
  /** Biến động năm hoá (độ lệch chuẩn lợi suất ngày, %). */
  volatilityPct: z.number().nullable(),
  /** Sụt giảm tối đa trong kỳ (%, âm). */
  maxDrawdownPct: z.number().nullable(),
  /** Ghi chú rủi ro trung tính (dữ kiện, không đánh giá tốt/xấu). */
  riskNote: z.string(),
  /** Thanh khoản (dữ kiện). */
  liquidity: z.string(),
  /** Lý do avgReturnPct = null. */
  nullReason: z.string().nullable(),
  /** Điền sẵn vào hộp thoại "Thêm tài sản" khi người dùng bấm "Thêm vào tài sản của tôi". */
  prefill: z.object({
    assetClassCode: z.string(),
    name: z.string(),
    symbol: z.string().nullable(),
  }),
});

export const InvestmentProductsResponseSchema = z.object({
  products: z.array(InvestmentProductSchema),
  disclaimer: z.string(),
  /** Thời điểm API tính lại số liệu (ISO). */
  generatedAt: z.string(),
});

export type InvestmentProduct = z.infer<typeof InvestmentProductSchema>;
export type InvestmentProductsResponse = z.infer<typeof InvestmentProductsResponseSchema>;
