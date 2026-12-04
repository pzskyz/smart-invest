import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import type { HealthResponse } from "@smart-invest/shared";
import { registerModuleARoutes } from "./routes/moduleA.js";
import { registerBacktestRoutes } from "./routes/backtest.js";
import { registerGoalPlanRoutes } from "./routes/goal-plan.js";
import { registerGriRoutes } from "./routes/gri.js";
import { registerTaxReportRoutes } from "./routes/tax-report.js";
import { registerImportRoutes } from "./routes/import.js";
import { registerStressTestRoutes } from "./routes/stress-test.js";
import { registerRiskXrayRoutes } from "./routes/risk-xray.js";
import { registerPortfolioSummaryRoutes } from "./routes/portfolio-summary.js";
import { registerSavingsCompareRoutes } from "./routes/savings-compare.js";
import { registerInvestmentProductsRoutes } from "./routes/investment-products.js";
import { registerValuationReminderRoutes } from "./routes/valuation-reminders.js";
import { registerLifeStageRoutes } from "./routes/life-stage.js";
import { registerWeeklyDigestRoutes } from "./routes/weekly-digest.js";
import { registerInvestorProfileRoutes, type InvestorProfileDeps } from "./routes/investor-profile.js";
import { registerStockScreenRoutes } from "./routes/stock-screen.js";
import { registerAuth } from "./auth.js";
import type { AutoPriceFetcher } from "./auto-price.js";
import { registerAudit } from "./audit.js";
import { registerMeRoutes } from "./routes/me.js";
import { createDb, type Db } from "./db/repo.js";

/** si-P0-idor: danh sách route đã đăng ký ("METHOD /url") — test ma trận IDOR dùng để
 * khẳng định MỌI route đều có trong ma trận (route mới thêm mà quên phân loại → test đỏ). */
export const registeredRoutes = new WeakMap<FastifyInstance, string[]>();

export function buildApp(
  db: Db = createDb().db,
  deps: {
    investorProfile?: InvestorProfileDeps;
    /** Thư mục dữ liệu nghiên cứu cho các route ĐỌC research/data (gri, stress-test, portfolio…).
     * Mặc định research/data thật; test PHẢI truyền thư mục tạm (mkdtemp). */
    dataDir?: string;
    /** Nguồn giá cho làm mới định giá thị trường (theo loại tài sản) — test truyền hàm giả (không gọi mạng). */
    fetchAutoPrice?: AutoPriceFetcher;
  } = {},
): FastifyInstance {
  // TRUST_PROXY=1 (chạy sau nginx/tunnel): rate-limit theo IP thật của từng người dùng, không dồn chung IP của proxy.
  // Chỉ tin hop riêng tư/loopback — client giả X-Forwarded-For từ ngoài không đổi được IP bị tính.
  const app = Fastify({
    logger: true,
    ...(process.env.TRUST_PROXY === "1" ? { trustProxy: "loopback,linklocal,uniquelocal" } : {}),
  });

  // B3-N34: AUTH_DISABLED=1 → cảnh báo lớn khi khởi động — dev fallback dễ
  // quên unset khi deploy; log cả 2 kênh (pino + stderr) cho khó bỏ lỡ.
  if (process.env.AUTH_DISABLED === "1") {
    const warn =
      "[AUTH DISABLED] Chế độ dev không xác thực — KHÔNG chạy lên prod";
    app.log.error(warn);
    console.error(warn);
  }

  app.register(rateLimit, {
    global: true,
    // Mặc định 100 request/phút mỗi IP. RATE_LIMIT_MAX chỉ để e2e nới lên
    // (bộ kiểm thử gọi nhiều route liên tiếp) — mặc định không đổi.
    max: Number(process.env.RATE_LIMIT_MAX ?? 100),
    timeWindow: "1 minute",
  });

  // B3-N16: CORS thu APP_ORIGIN (thay origin: true — mọi origin đều qua)
  app.register(cors, {
    origin: process.env.APP_ORIGIN ?? "http://127.0.0.1:5173",
    methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    // A7: trình duyệt chỉ đọc được header Content-Disposition (tên file export) từ origin khác khi được expose
    exposedHeaders: ["Content-Disposition"],
  });

  // Tất cả route + middleware auth bọc trong 1 sub-plugin đăng ký SAU
  // rate-limit/cors — routes thuộc scope plugin để hook rate-limit áp đúng
  // (plugin register không await nhưng route sync trên root nằm ngoài scope
  // plugin — thực nghiệm cho thấy login không bị limit nếu không bọc).
  const routeList: string[] = [];
  registeredRoutes.set(app, routeList);
  app.register(async function routes(instance) {
    instance.addHook("onRoute", (r) => {
      for (const m of [r.method].flat()) if (m !== "HEAD") routeList.push(`${m} ${r.url}`);
    });
    instance.get("/health", async (): Promise<HealthResponse> => ({ ok: true }));

    // B3-N16: Auth — login + middleware bảo vệ mọi /api (trừ health/login).
    // AUTH_DISABLED=1 → bỏ qua middleware (dev fallback; prod phải unset).
    registerAuth(instance, db);

    // A7: nhật ký mọi thao tác ghi (hook onSend) + /api/me/{audit,export} + DELETE /api/me
    registerAudit(instance, db);
    registerMeRoutes(instance, db);

    registerModuleARoutes(instance, db);

    // B3-N09: Model Lab — backtest API (gọi engine @smart-invest/backtest)
    registerBacktestRoutes(instance);

    // B3-N10: Goal Planner — Monte Carlo goal planning API (R13)
    registerGoalPlanRoutes(instance);

    // B3-N12: GRI hằng ngày — GET /api/gri/current (CONTRACT B2-N14 phụ thuộc)
    registerGriRoutes(instance, deps.dataDir);

    // B3-N21: báo cáo thuế theo năm — GET /api/tax-report (FIFO, disclaimer)
    registerTaxReportRoutes(instance, db);

    // B3-N30: mass-import CSV CTCK — POST /api/import/preview + commit
    registerImportRoutes(instance, db);

    // B3-N37: H2 so lãi suất sổ tiết kiệm — GET /api/savings-compare
    registerSavingsCompareRoutes(instance, db);

    // si-assets-4 (D2): sản phẩm đầu tư tham khảo + lợi suất bình quân (dữ liệu tham chiếu chung, chỉ đọc)
    registerInvestmentProductsRoutes(instance, { dataDir: deps.dataDir });

    // B3-N38: H3 nhắc định giá lại tài sản manual — GET /api/valuation-reminders
    registerValuationReminderRoutes(instance, db);

    // B3-N40: N7 p2 life-stage gợi ý mục tiêu theo mốc sống — GET /api/life-stage
    registerLifeStageRoutes(instance);

    // B3-N41: N6/F3 weekly digest in-app — POST /api/weekly-digest (route mỏng,
    // KHÔNG query DB — Postgres chết do disk)
    registerWeeklyDigestRoutes(instance);

    // J5a: hồ sơ nhà đầu tư + "Phân bổ của TÔI" — /api/investor-profile, /api/my-allocation
    registerInvestorProfileRoutes(instance, db, { dataDir: deps.dataDir, ...deps.investorProfile });

    // K3: lọc VN30 theo hồ sơ — GET /api/stock-screen
    registerStockScreenRoutes(instance, db, { dataDir: deps.dataDir });

    // B3-N27: G3 stress test theo trụ GRI — GET /api/stress-test (Bộ G cuối)
    registerStressTestRoutes(instance, db, { dataDir: deps.dataDir });

    // B3-N25: G2 phần 1 — GET /api/risk-xray (exposure theo factor + overlap)
    registerRiskXrayRoutes(instance, db, { dataDir: deps.dataDir });

    // B3-N32: P0 multi-currency — GET /api/portfolio/summary (quy đổi VND)
    registerPortfolioSummaryRoutes(instance, db, { dataDir: deps.dataDir, fetchAutoPrice: deps.fetchAutoPrice });
  });

  return app;
}
