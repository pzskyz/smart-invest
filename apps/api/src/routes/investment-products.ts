/**
 * si-assets-4 (D2) — GET /api/investment-products
 *
 * Dữ liệu tham chiếu chung (không theo user): danh sách sản phẩm đầu tư phổ biến tại VN kèm
 * lợi suất bình quân năm (CAGR lịch sử / lãi suất niêm yết), kỳ, nguồn, ngày, biến động, sụt giảm tối đa.
 * Cần đăng nhập (mọi route /api). Chỉ ĐỌC — không ghi, không đụng dữ liệu người dùng.
 */
import type { FastifyInstance } from "fastify";
import { buildInvestmentProducts } from "../investment-products.js";
import { dataDirFromModule } from "./portfolio-summary.js";

export function registerInvestmentProductsRoutes(app: FastifyInstance, deps: { dataDir?: string } = {}): void {
  app.get("/api/investment-products", async (request, reply) => {
    try {
      const dir = deps.dataDir ?? (await dataDirFromModule());
      return reply.send(await buildInvestmentProducts(dir));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "investment products failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
