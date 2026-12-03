/**
 * J5a — Hồ sơ nhà đầu tư + "Phân bổ của TÔI" (backend).
 *
 *   GET    /api/investor-profile/questions  bộ câu hỏi J1 + disclaimer
 *   GET    /api/investor-profile            hồ sơ hiện tại | 404
 *   PUT    /api/investor-profile            {answers, constraints?, griTiltEnabled?} → chấm + lưu + history
 *   DELETE /api/investor-profile            xoá THẬT; history 'delete' không kèm answers
 *   GET    /api/my-allocation               template J2 + nghiêng GRI J3 theo hồ sơ | 404
 *   GET    /api/my-allocation/gap           J4: gia sản thật vs phân bổ đã chọn | 404 chưa hồ sơ
 *
 * Mọi route cần auth và scope theo user trong token (authUserId) — KHÔNG nhận
 * userId từ query/body. Dùng lại engine @smart-invest/backtest (J1 scoreProfile,
 * J2 runTemplateBacktests, J3 runGriTilt), KHÔNG viết lại logic.
 * Chỉ nói về LOẠI tài sản; không tên mã/quỹ/sản phẩm, không lời khuyên giao dịch.
 */

import type { FastifyInstance, FastifyRequest } from "fastify";
import {
  ALLOCATION_TEMPLATES,
  CHANNELS_STATIC_UPDATED_AT,
  CONTEXT_DISCLAIMER,
  applyContextTilts,
  computeContextIndicators,
  K1_PRICE_FILES,
  fitChannels,
  fitProfileFromJ1,
  measureChannels,
  computeAllocationGap,
  GRI_TILT_RULES,
  INVESTOR_PROFILE_BANDS,
  INVESTOR_PROFILE_DISCLAIMER,
  INVESTOR_QUESTIONS,
  J2_BACKTEST_PERIOD,
  J2_DISCLAIMER,
  findResearchDataDir,
  loadCsvDir,
  runGriTilt,
  runTemplateBacktests,
  scoreProfile,
  type ChannelMeasure,
  type InvestorBandId,
  type J2AssetClass,
  type TemplateBacktestResult,
} from "@smart-invest/backtest";
import {
  InvestorProfileUpsertSchema,
  griBand,
  type ChannelFitResponse,
  type InvestorProfileResponse,
  type MyAllocationResponse,
  type PriceSeries,
} from "@smart-invest/shared";
import { fileURLToPath } from "node:url";
import {
  deleteInvestorProfile,
  getInvestorProfile,
  upsertInvestorProfile,
  type Db,
} from "../db/repo.js";
import { VALUATION_BASIS, VALUATION_BASIS_LABEL, computePortfolioSummary } from "./portfolio-summary.js";
import { readGriSnapshot, type GriSnapshot } from "./gri.js";
import type { InvestorProfileRow } from "../db/schema.js";

class AllocationError extends Error {}

const NO_PROFILE_BODY = {
  error: "Chưa có hồ sơ nhà đầu tư nên chưa tính được phân bổ",
  hint: "Làm bảng hỏi: GET /api/investor-profile/questions rồi PUT /api/investor-profile",
};

/** Nguồn dữ liệu có thể thay khi test (GRI cao/thấp, dataset nhỏ). */
export interface InvestorProfileDeps {
  griSnapshot?: () => Promise<GriSnapshot>;
  priceData?: () => Promise<Map<string, PriceSeries>>;
  /** K1b: dữ liệu giá cho đo 6 kênh (mặc định đọc K1_PRICE_FILES từ dataDir). */
  channelData?: () => Promise<Map<string, PriceSeries>>;
  /** Thư mục dữ liệu nghiên cứu (mặc định research/data thật) — chỉ ĐỌC. */
  dataDir?: string;
}

const J2_PRICE_FILES = ["vnindex.csv", "sp500.csv", "gold_gc.csv", "usdvnd.csv", "btc_usd.csv"];

let priceDataCache: Map<string, PriceSeries> | null = null;
async function defaultPriceData(dataDir?: string): Promise<Map<string, PriceSeries>> {
  if (!dataDir && priceDataCache) return priceDataCache;
  const dir = dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
  // CHỈ 5 file J2 cần. loadCsvDir cả thư mục sẽ để crypto_btc.csv (ticker BTC, chỉ vài
  // phiên cuối) đè btc_usd.csv → backtest 2020 thiếu giá BTC.
  const loaded = await loadCsvDir(dir, J2_PRICE_FILES);
  if (!dataDir) priceDataCache = loaded;
  return loaded;
}

// K1b: measureChannels cache theo nguồn dữ liệu (dataDir; mặc định thư mục thật) — chạy 4 backtest đơn lớp.
const channelDataCache = new Map<string, Map<string, PriceSeries>>();
const channelMeasureCache = new WeakMap<Map<string, PriceSeries>, ChannelMeasure[]>();
async function defaultChannelData(dataDir?: string): Promise<Map<string, PriceSeries>> {
  const dir = dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
  let hit = channelDataCache.get(dir);
  if (!hit) {
    // Danh sách file TƯỜNG MINH (không quét cả thư mục: crypto_btc.csv trùng ticker BTC).
    hit = await loadCsvDir(dir, K1_PRICE_FILES);
    channelDataCache.set(dir, hit);
  }
  return hit;
}
function channelsFor(priceData: Map<string, PriceSeries>): ChannelMeasure[] {
  let hit = channelMeasureCache.get(priceData);
  if (!hit) {
    hit = measureChannels(priceData);
    channelMeasureCache.set(priceData, hit);
  }
  return hit;
}

// Chỉ báo bối cảnh: VIX + VN-Index + USD/VND (đọc lại khi file đổi mtime — rẻ, 3 file nhỏ)
const contextDataCache = new Map<string, Map<string, PriceSeries>>();
async function contextData(dataDir?: string): Promise<Map<string, PriceSeries>> {
  const dir = dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
  const key = dir + "|" + new Date().toISOString().slice(0, 10);
  let hit = contextDataCache.get(key);
  if (!hit) {
    hit = await loadCsvDir(dir, ["vix.csv", "vnindex.csv", "usdvnd.csv"]);
    contextDataCache.clear();
    contextDataCache.set(key, hit);
  }
  return hit;
}

// runTemplateBacktests chạy 10 backtest — cache theo (nguồn dữ liệu, ràng buộc).
const templateCache = new WeakMap<Map<string, PriceSeries>, Map<string, TemplateBacktestResult[]>>();
function templatesFor(
  priceData: Map<string, PriceSeries>,
  constraints: string[],
): TemplateBacktestResult[] {
  let perData = templateCache.get(priceData);
  if (!perData) {
    perData = new Map();
    templateCache.set(priceData, perData);
  }
  const key = [...constraints].sort().join("|");
  let hit = perData.get(key);
  if (!hit) {
    hit = runTemplateBacktests(priceData, constraints);
    perData.set(key, hit);
  }
  return hit;
}

/** Ràng buộc hợp lệ = tập mọi optionConstraints của bảng hỏi J1. */
const ALLOWED_CONSTRAINTS = new Set(
  INVESTOR_QUESTIONS.flatMap((q) => Object.values(q.optionConstraints ?? {}).flat()),
);

function authUserId(request: FastifyRequest): string | null {
  return (request as FastifyRequest & { authUserId?: string }).authUserId ?? null;
}

function bandRange(bandId: string): { min: number; max: number; label: string } | null {
  const b = INVESTOR_PROFILE_BANDS.find((x) => x.id === bandId);
  return b ? { min: b.min, max: b.max, label: b.label } : null;
}

function profileResponse(row: InvestorProfileRow): InvestorProfileResponse | null {
  const band = bandRange(row.bandId);
  if (!band) return null;
  return {
    band: { id: row.bandId, label: band.label },
    score: row.score,
    scoreRange: { min: band.min, max: band.max },
    answers: row.answers,
    constraints: row.constraints,
    griTiltEnabled: row.griTiltEnabled,
    contextTiltEnabled: row.contextTiltEnabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    disclaimer: INVESTOR_PROFILE_DISCLAIMER,
  };
}

const pct = (x: number): string => (x * 100).toFixed(2) + "%";

export function registerInvestorProfileRoutes(
  app: FastifyInstance,
  db: Db,
  deps: InvestorProfileDeps = {},
): void {
  const getPriceData = deps.priceData ?? (() => defaultPriceData(deps.dataDir));
  const getGri = deps.griSnapshot ?? (() => readGriSnapshot(deps.dataDir));
  const getChannelData = deps.channelData ?? (() => defaultChannelData(deps.dataDir));

  app.get("/api/investor-profile/questions", async () => ({
    questions: INVESTOR_QUESTIONS,
    bands: INVESTOR_PROFILE_BANDS,
    disclaimer: INVESTOR_PROFILE_DISCLAIMER,
  }));

  app.get("/api/investor-profile", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const row = await getInvestorProfile(db, userId);
    if (!row) {
      return reply.status(404).send({
        error: "Chưa có hồ sơ nhà đầu tư",
        hint: "GET /api/investor-profile/questions rồi PUT /api/investor-profile",
      });
    }
    const body = profileResponse(row);
    if (!body) return reply.status(500).send({ error: "Hồ sơ lưu bậc không hợp lệ" });
    return body;
  });

  app.put("/api/investor-profile", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });

    const parsed = InvestorProfileUpsertSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Body không hợp lệ", issues: parsed.error.issues });
    }
    const { answers, constraints: extra = [] } = parsed.data;

    // Đáp án phải đúng bộ câu hỏi: đủ câu, không câu lạ, option có thật.
    const problems: string[] = [];
    const known = new Set(INVESTOR_QUESTIONS.map((q) => q.id));
    for (const key of Object.keys(answers)) {
      if (!known.has(key)) problems.push(`Câu hỏi không tồn tại: ${key}`);
    }
    for (const q of INVESTOR_QUESTIONS) {
      const a = answers[q.id];
      if (a === undefined) problems.push(`Thiếu câu trả lời: ${q.id}`);
      else if (!q.options.some((o) => o.id === a)) {
        problems.push(`Lựa chọn không hợp lệ cho "${q.id}": ${a}`);
      }
    }
    for (const c of extra) {
      if (!ALLOWED_CONSTRAINTS.has(c)) problems.push(`Ràng buộc không hợp lệ: ${c}`);
    }
    if (problems.length > 0) {
      return reply.status(400).send({ error: "Đáp án không hợp lệ", problems });
    }

    const scored = scoreProfile(answers);
    const constraints = [...new Set([...scored.constraints, ...extra])];
    // Không gửi griTiltEnabled → giữ lựa chọn đã lưu; hồ sơ MỚI mặc định TẮT nghiêng tự động
    // (nghiên cứu 03/12: nghiêng GRI hằng tháng nhiễu, turnover ~4×, ngoài mẫu kém hơn).
    const existing = await getInvestorProfile(db, userId);
    const griTiltEnabled = parsed.data.griTiltEnabled ?? existing?.griTiltEnabled ?? false;
    const contextTiltEnabled = parsed.data.contextTiltEnabled ?? existing?.contextTiltEnabled ?? false;
    const row = await upsertInvestorProfile(db, {
      userId,
      answers,
      bandId: scored.band.id,
      score: scored.totalScore,
      constraints,
      griTiltEnabled,
      contextTiltEnabled,
    });
    const body = profileResponse(row);
    if (!body) return reply.status(500).send({ error: "Hồ sơ lưu bậc không hợp lệ" });
    return body;
  });

  app.delete("/api/investor-profile", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const deleted = await deleteInvestorProfile(db, userId);
    if (!deleted) return reply.status(404).send({ error: "Không có hồ sơ để xoá" });
    return { deleted: true };
  });

  /** Dựng "Phân bổ của TÔI" từ hồ sơ đã lưu — dùng chung cho /api/my-allocation và J4 gap. */
  async function buildMyAllocation(row: InvestorProfileRow): Promise<MyAllocationResponse> {
    const band = bandRange(row.bandId);
    const template = ALLOCATION_TEMPLATES.find((t) => t.bandId === row.bandId);
    if (!band || !template) throw new AllocationError("Hồ sơ lưu bậc không hợp lệ");
    const bandId = row.bandId as InvestorBandId;
    const priceData = await getPriceData();
    const tpl = templatesFor(priceData, row.constraints).find((t) => t.bandId === bandId);
    if (!tpl) throw new AllocationError("Không dựng được template cho bậc này");

    // GRI hiện tại — null (không có dữ liệu) coi như stale để KHÔNG nghiêng.
    const snap = await getGri();
    const griKnown = snap.gri !== null && snap.gri !== undefined;
    const griBandInfo = griKnown ? griBand(snap.gri as number) : null;
    const stale = !griKnown || snap.stale === true;
    const tilt = runGriTilt({
      bandId,
      griBandId: griBandInfo?.id ?? "canh_giac",
      stale,
      enabled: row.griTiltEnabled,
      constraints: row.constraints,
      priceData,
    });

    const labelOf = (ac: string): string =>
      template.ranges.find((r) => r.assetClass === ac)?.label ?? ac;
    const withLabel = (w: Array<{ assetClass: string; weight: number }>) =>
      w.map((x) => ({ assetClass: x.assetClass, label: labelOf(x.assetClass), weight: x.weight }));

    const adjustments = tilt.applied
      ? GRI_TILT_RULES.filter(
          (r) =>
            r.bandId === tilt.griBandId &&
            tilt.adjustedWeights.some((w) => w.assetClass === r.assetClass),
        ).map((r) => ({
          assetClass: r.assetClass,
          label: labelOf(r.assetClass),
          delta: r.delta,
          reason: r.reason,
        }))
      : [];

    const cap = (() => {
      try {
        return scoreProfile(row.answers).horizonCap;
      } catch {
        return undefined;
      }
    })();
    const why: Array<{ subject: string; text: string }> = [
      {
        subject: "Bậc hồ sơ",
        text:
          cap && cap.to === row.bandId
            ? `Tổng điểm tự đánh giá ${row.score}. ${cap.reason}`
            : `Tổng điểm tự đánh giá ${row.score} nằm trong dải [${band.min}, ${band.max}] của bậc ${band.label} (bảng hỏi J1, mỗi câu 1–5 điểm minh bạch).`,
      },
      ...tpl.ranges.map((r) => ({
        subject: `Dải ${r.label}`,
        text: `${r.min}–${r.max}%: dải cấu trúc của template "${tpl.name}" cho bậc ${band.label}; mang tính tham khảo, cần cân đối hoàn cảnh cá nhân.`,
      })),
      {
        subject: "Trọng số template",
        text:
          "Mỗi trọng số = trung điểm dải (min+max)/2, loại lớp bị ràng buộc rồi chuẩn hoá lại để tổng = 100%." +
          (tpl.excludedClasses.length > 0
            ? ` Lớp bị loại do ràng buộc của bạn: ${tpl.excludedClasses.map(labelOf).join(", ")}.`
            : " Hồ sơ của bạn không loại lớp nào."),
      },
      {
        subject: "CAGR / biến động / sụt giảm tối đa / Sharpe",
        text: `Backtest thật ${J2_BACKTEST_PERIOD.startDate} → ${J2_BACKTEST_PERIOD.endDate} trên dữ liệu hiện có, cân bằng lại hằng năm, phí 0,15%: CAGR ${pct(tpl.metrics.cagr)}, biến động ${pct(tpl.metrics.volatility)}, sụt giảm tối đa ${pct(tpl.metrics.maxDrawdown)}, Sharpe ${tpl.metrics.sharpe === null ? "không áp dụng (không biến động)" : tpl.metrics.sharpe.toFixed(2)}. ${tpl.pastLabel}`,
      },
      {
        subject: "Số phiên hồi phục",
        text:
          tpl.metrics.recoveryDays === null
            ? "Chưa hồi phục về đỉnh cũ trong cửa sổ backtest."
            : `${tpl.metrics.recoveryDays} phiên từ đáy sụt giảm tối đa tới khi vượt lại đỉnh cũ trong cửa sổ backtest.`,
      },
      {
        subject: "Chỉ số từng lớp",
        text: "Mỗi lớp được backtest riêng 100% cùng cửa sổ để thấy đóng góp rủi ro/lợi nhuận của lớp đó.",
      },
      {
        subject: "Nghiêng theo GRI",
        text: tilt.applied
          ? `GRI hiện tại ${snap.gri} (${griBandInfo?.label}) vào band có quy tắc nghiêng; mỗi điều chỉnh có lý do riêng ở mục adjustments. Tổng trọng số vẫn = 100%.`
          : tilt.reasons.join(" "),
      },
      {
        subject: "So sánh có/không nghiêng",
        text: `Backtest cùng cửa sổ: không nghiêng CAGR ${pct(tilt.backtestWithout.cagr)} / sụt giảm tối đa ${pct(tilt.backtestWithout.maxDrawdown)}; có nghiêng CAGR ${pct(tilt.backtestWith.cagr)} / sụt giảm tối đa ${pct(tilt.backtestWith.maxDrawdown)}. ${tilt.pastLabel}`,
      },
    ];

    const body: MyAllocationResponse = {
      profile: {
        band: { id: row.bandId, label: band.label },
        score: row.score,
        constraints: row.constraints,
        griTiltEnabled: row.griTiltEnabled,
        updatedAt: row.updatedAt.toISOString(),
      },
      template: {
        name: tpl.name,
        ranges: tpl.ranges,
        weights: tpl.weights,
        metrics: tpl.metrics,
        perClass: tpl.perClass.map((c) => ({
          assetClass: c.assetClass,
          label: c.label,
          metrics: c.metrics,
        })),
        period: J2_BACKTEST_PERIOD,
        assumptions: tpl.assumptions,
        limitations: tpl.limitations,
        pastLabel: tpl.pastLabel,
      },
      tilt: {
        enabled: row.griTiltEnabled,
        applied: tilt.applied,
        gri: {
          value: griKnown ? (snap.gri as number) : null,
          date: snap.date ?? null,
          stale,
          bandId: griBandInfo?.id ?? null,
          bandLabel: griBandInfo?.label ?? null,
        },
        originalWeights: withLabel(tilt.originalWeights),
        adjustedWeights: withLabel(tilt.adjustedWeights),
        adjustments,
        reasons: tilt.reasons,
        backtestWithout: tilt.backtestWithout,
        backtestWith: tilt.backtestWith,
      },
      context: await (async () => {
        try {
          const indicators = computeContextIndicators(await contextData(deps.dataDir));
          const preview = applyContextTilts(tilt.adjustedWeights, indicators, template.ranges);
          const activeCount = indicators.filter((i) => i.active).length;
          return {
            indicators: indicators.map(({ id, label, value, threshold, asOf, active, stale, text, evidence }) => ({
              id,
              label,
              value,
              threshold,
              asOf,
              active,
              stale,
              text,
              evidence,
            })),
            previewWeights: withLabel(preview),
            activeCount,
            enabled: row.contextTiltEnabled,
            applied: row.contextTiltEnabled && activeCount > 0,
            disclaimer: CONTEXT_DISCLAIMER,
          };
        } catch {
          return undefined; // thiếu file dữ liệu → bỏ phần bối cảnh, không chặn phân bổ
        }
      })(),
      excludedClasses: tpl.excludedClasses,
      constraintNotes: tpl.constraintNotes,
      why,
      disclaimer: `${J2_DISCLAIMER} ${INVESTOR_PROFILE_DISCLAIMER}`,
    };
    return body;
  }

  app.get("/api/my-allocation", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const row = await getInvestorProfile(db, userId);
    if (!row) return reply.status(404).send(NO_PROFILE_BODY);
    try {
      return await buildMyAllocation(row);
    } catch (err) {
      if (err instanceof AllocationError) return reply.status(500).send({ error: err.message });
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "my-allocation failed");
      return reply.status(500).send({ error: "Không tính được phân bổ" });
    }
  });

  /** K1b — 6 loại kênh × hồ sơ đã lưu. 404 + hướng dẫn khi chưa có hồ sơ. */
  app.get("/api/channel-fit", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const row = await getInvestorProfile(db, userId);
    if (!row) {
      return reply.status(404).send({
        error: "Chưa có hồ sơ nhà đầu tư nên chưa so được đặc tính từng loại kênh",
        hint: "Làm bảng hỏi tại #/profile (GET /api/investor-profile/questions rồi PUT /api/investor-profile)",
      });
    }
    const band = bandRange(row.bandId);
    if (!band) return reply.status(500).send({ error: "Hồ sơ lưu bậc không hợp lệ" });
    try {
      const bandId = row.bandId as InvestorBandId;
      // Đọc đúng câu trả lời đã lưu; bậc cuối = bậc lưu (kể cả người dùng tự chọn bậc khác).
      const fp = { ...fitProfileFromJ1(scoreProfile(row.answers, bandId)), constraints: [...row.constraints] };
      const measured = channelsFor(await getChannelData());

      // GRI chỉ là NGỮ CẢNH: thiếu/stale/tắt cờ → không thêm, ghi lý do.
      const snap = await getGri();
      const griKnown = snap.gri !== null && snap.gri !== undefined;
      const info = griKnown ? griBand(snap.gri as number) : null;
      const stale = !griKnown || snap.stale === true;
      let note: string | null = null;
      if (!row.griTiltEnabled) note = "Bạn đã tắt điều chỉnh theo GRI trong hồ sơ — không thêm ngữ cảnh GRI.";
      else if (!griKnown) note = "Chưa có dữ liệu GRI — không thêm ngữ cảnh GRI.";
      else if (stale) note = "Dữ liệu GRI đã cũ — không thêm ngữ cảnh GRI.";
      const useGri = note === null && info !== null;
      const res = fitChannels({
        profile: fp,
        channels: measured,
        griBand: useGri ? { id: info!.id, label: info!.label } : null,
        griTiltEnabled: useGri,
      });
      const body: ChannelFitResponse = {
        profile: {
          band: { id: row.bandId, label: band.label },
          volTolerance: fp.volTolerance,
          constraints: row.constraints,
          griTiltEnabled: row.griTiltEnabled,
        },
        limits: { drawdownLimit: res.drawdownLimit, volLimit: res.volLimit },
        gri: {
          value: griKnown ? (snap.gri as number) : null,
          date: snap.date ?? null,
          bandId: info?.id ?? null,
          bandLabel: info?.label ?? null,
          stale,
          contextApplied: useGri,
          note,
        },
        items: res.items.map((i) => ({
          id: i.id,
          label: i.label,
          fit: i.fit,
          fitLabel: i.fitLabel,
          reasons: i.reasons,
          context: i.context,
          measure: {
            measured: i.measure.measured,
            volAnn: i.measure.volAnn,
            maxDrawdown: i.measure.maxDrawdown,
            worstYear: i.measure.worstYear,
            cagr: i.measure.cagr,
            period: i.measure.period,
            measureSource: i.measure.measureSource,
            notes: i.measure.notes,
            liquidity: i.measure.liquidity,
            typicalCost: i.measure.typicalCost,
            staticSource: i.measure.staticSource,
            lockedTerm: i.measure.lockedTerm,
            pastLabel: i.measure.pastLabel,
          },
        })),
        staticUpdatedAt: CHANNELS_STATIC_UPDATED_AT,
        pastLabel: res.pastLabel,
        disclaimer: res.disclaimer,
      };
      return body;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "channel-fit failed");
      return reply.status(500).send({ error: "Không tính được đặc tính các loại kênh" });
    }
  });

  app.get("/api/my-allocation/gap", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const row = await getInvestorProfile(db, userId);
    if (!row) return reply.status(404).send(NO_PROFILE_BODY);
    try {
      const alloc = await buildMyAllocation(row);
      const summary = await computePortfolioSummary(db, userId, deps.dataDir);
      const tilt = alloc.tilt;
      const gap = computeAllocationGap({
        holdings: summary.holdings,
        template: {
          ranges: alloc.template.ranges.map((r) => ({ ...r, assetClass: r.assetClass as J2AssetClass })),
          weights: alloc.template.weights.map((w) => ({ assetClass: w.assetClass as J2AssetClass, weight: w.weight })),
        },
        tilt: {
          // Chỉ báo bối cảnh đã áp (hồ sơ bật + có chỉ báo vượt ngưỡng) → so với trọng số sau chỉ báo
          applied: tilt.applied || alloc.context?.applied === true,
          originalWeights: tilt.originalWeights.map((w) => ({ assetClass: w.assetClass as J2AssetClass, weight: w.weight })),
          adjustedWeights: (alloc.context?.applied ? alloc.context.previewWeights : tilt.adjustedWeights).map((w) => ({
            assetClass: w.assetClass as J2AssetClass,
            weight: w.weight,
          })),
        },
        unpriced:
          summary.unpriced.length > 0
            ? { count: summary.unpriced.length, reason: "chưa có tỷ giá / tiền tệ chưa hỗ trợ quy đổi VND" }
            : undefined,
      });
      return {
        ...gap,
        profile: { band: alloc.profile.band, griTiltEnabled: alloc.profile.griTiltEnabled },
        gri: tilt.gri,
        totalVND: summary.totalVND,
        valuationBasis: VALUATION_BASIS,
        valuationBasisLabel: VALUATION_BASIS_LABEL,
        warnings: summary.warnings,
        importHint: gap.state === "empty" ? "Chưa có tài sản — nhập tài sản hoặc giao dịch tại #/import để so sánh." : null,
      };
    } catch (err) {
      if (err instanceof AllocationError) return reply.status(500).send({ error: err.message });
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "my-allocation gap failed");
      return reply.status(500).send({ error: "Không tính được so sánh phân bổ" });
    }
  });
}
