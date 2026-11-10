/**
 * B3-N23 — Rerun backtest GRI với sentiment component thật (G1-lite, Q09).
 *
 * Đọc dataset price (factorForPillar 2 trụ chính) + sentiment_scored.csv
 * (component trụ Tâm lý 0–1 → scale 0–100) → grid weight trụ Tâm lý
 * {0, 10, 15, 25} × ngưỡng 26 (bộ 3-trụ MVP plan v0.6) → bảng f1.
 *
 * KẾT LUẬN CHỈ THEO SỐ (Q09): weight >0 có f1 cao hơn rõ (≥ +0.02) → đề
 * xuất weight mới; ngược lại → GIỮ 0 có bằng chứng.
 *
 * Cách chạy: npx tsx scripts/gri-sentiment-rerun.ts
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadCsvDir,
  findResearchDataDir,
  factorForPillar,
  scoreDaily,
  CANDIDATE_WEIGHTS,
} from "../packages/backtest/src/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

interface GridRow {
  sentimentWeight: number;
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  alerts: number;
  events: number;
}

/** Đọc sentiment_scored.csv → Map<date, avg score> (parse quoted CSV). */
function readSentimentByDate(
  dataDir: string,
): Map<string, number> {
  const byDate = new Map<string, number[]>();
  try {
    const raw = readFileSync(join(dataDir, "sentiment_scored.csv"), "utf-8");
    const lines = raw.trim().split("\n");
    for (let i = 1; i < lines.length; i++) {
      const cols: string[] = [];
      let cur = "";
      let inQuote = false;
      for (const c of lines[i]) {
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
      const date = cols[0]?.trim();
      const sentiment = Number(cols[5]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(sentiment)) continue;
      const arr = byDate.get(date) ?? [];
      arr.push(sentiment);
      byDate.set(date, arr);
    }
  } catch {
    // file thiếu → rỗng (graceful)
  }
  const out = new Map<string, number>();
  for (const [d, arr] of byDate) {
    out.set(d, arr.reduce((x, y) => x + y, 0) / arr.length);
  }
  return out;
}

/**
 * Sentiment factor daily: ngày có tin → TB; không → ffill ngày gần nhất
 * ≤7 ngày (khớp logic gri.ts computeSentimentComponent); quá 7 ngày → 50
 * (trung tính — trụ chưa có data).
 */
function sentimentDailyFactor(
  sentByDate: Map<string, number>,
  dates: string[],
): Map<string, number> {
  const out = new Map<string, number>();
  let lastDate: string | null = null;
  let lastValue = 50;
  for (const date of dates) {
    const direct = sentByDate.get(date);
    if (direct !== undefined) {
      lastDate = date;
      lastValue = direct * 100; // 0–1 → 0–100
      out.set(date, lastValue);
      continue;
    }
    // ffill chỉ trong 7 ngày kể từ ngày có tin gần nhất
    if (lastDate !== null) {
      const diffMs = Date.parse(date) - Date.parse(lastDate);
      if (diffMs <= 7 * 24 * 3600 * 1000) {
        out.set(date, lastValue);
        continue;
      }
    }
    out.set(date, 50); // quá 7 ngày / chưa có data → trung tính
  }
  return out;
}

async function main(): Promise<void> {
  const dataDir = await findResearchDataDir(__dirname);
  const priceData = await loadCsvDir(dataDir);
  const sentimentByDate = readSentimentByDate(dataDir);
  console.log(
    `sentiment_scored.csv: ${sentimentByDate.size} ngày có tin (TB score)`,
  );

  const factors = {
    market: factorForPillar(priceData, ["VNINDEX", "VN30", "GSPC", "DJI", "IXIC"]),
    macro: factorForPillar(priceData, ["DXY", "GC=F", "WTI", "BZ", "HG", "TNX", "IRX"]),
  };
  const allDates = [...factors.market.keys()].sort();
  const sentiFactor = sentimentDailyFactor(sentimentByDate, allDates);

  // Bộ 3-trụ MVP plan v0.6: market 43.75 / macro 31.25 / credit 25;
  // grid trụ Tâm lý {0, 10, 15, 25} — bù trừ credit (tổng 100)
  const MVP = CANDIDATE_WEIGHTS.find((w) => w.label.includes("3-trụ MVP"))!;
  const THRESHOLDS = [26];

  const rows: GridRow[] = [];
  for (const sentiWeight of [0, 10, 15, 25]) {
    const creditWeight = Math.max(0, 100 - MVP.market - MVP.macro - sentiWeight);
    const weights = {
      market: MVP.market,
      macro: MVP.macro,
      sentiment: sentiWeight,
      geopolitical: 0,
      credit: creditWeight,
    };
    // scoreDaily dùng trung tính 50 cho trụ có weight >0 nhưng không data —
    // sentiment factor ĐÃ có data (map đầy đủ dates) → dùng thật.
    const factorsWithSenti = {
      ...factors,
      sentiment: sentiFactor,
      geopolitical: new Map<string, number>(),
      credit: new Map<string, number>(),
    };
    const daily = scoreDaily(factorsWithSenti, weights);
    const dates = daily.map((d) => d.date);
    const gris = daily.map((d) => d.gri);

    // Ground truth trên VNINDEX (drop ≥10%/30 ngày — giống B2-N10)
    const ref = priceData.get("VNINDEX");
    if (!ref) throw new Error("VNINDEX thiếu trong dataset");
    const events: string[] = [];
    const HORIZON = 30;
    for (let i = 0; i + HORIZON < ref.rows.length; i++) {
      const cur = ref.rows[i].close;
      const fut = ref.rows[i + HORIZON].close;
      if (cur > 0 && (fut - cur) / cur <= -0.1) events.push(ref.rows[i].date);
    }

    for (const threshold of THRESHOLDS) {
      // Đánh giá precision/recall (cluster + cửa sổ 90 — logic giống B2-N10)
      const dateIdx = new Map<string, number>();
      dates.forEach((d, i) => dateIdx.set(d, i));
      const alerts: Array<{ start: number; end: number }> = [];
      for (let i = 0; i < dates.length; i++) {
        const above = gris[i] > threshold;
        const inCluster = alerts.length > 0 && alerts[alerts.length - 1].end === i - 1;
        if (above && inCluster) alerts[alerts.length - 1].end = i;
        else if (above) alerts.push({ start: i, end: i });
      }
      const sortedEvents = [...events].sort();
      const clusters: number[] = [];
      let lastIdx = -Infinity;
      for (const d of sortedEvents) {
        const idx = dateIdx.get(d);
        if (idx === undefined) continue;
        if (idx - lastIdx >= HORIZON) clusters.push(idx);
        lastIdx = idx;
      }
      let tp = 0;
      for (const a of alerts) {
        const winEnd = Math.min(dates.length - 1, a.end + 90);
        if (clusters.some((c) => c >= a.start && c <= winEnd)) tp++;
      }
      let detected = 0;
      for (const c of clusters) {
        const winStart = Math.max(0, c - 90);
        if (alerts.some((a) => a.start <= c && a.end >= winStart)) detected++;
      }
      const precision = alerts.length > 0 ? tp / alerts.length : 0;
      const recall = clusters.length > 0 ? detected / clusters.length : 0;
      const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
      rows.push({
        sentimentWeight: sentiWeight,
        threshold,
        precision,
        recall,
        f1,
        alerts: alerts.length,
        events: clusters.length,
      });
    }
  }

  console.log(`Bảng rerun — grid weight trụ Tâm lý × ngưỡng 26 (bộ 3-trụ MVP v0.6):`);
  console.log("senti_w | thresh | precision | recall | f1 | alerts | events");
  console.log("-".repeat(70));
  for (const r of rows) {
    console.log(
      `${String(r.sentimentWeight).padStart(7)} | ${String(r.threshold).padStart(6)} | ${r.precision.toFixed(3).padStart(9)} | ${r.recall.toFixed(3).padStart(6)} | ${r.f1.toFixed(3).padStart(4)} | ${String(r.alerts).padStart(6)} | ${String(r.events).padStart(6)}`,
    );
  }

  // Kết luận theo Q09: weight >0 có f1 cao hơn rõ ≥+0.02 so weight 0?
  const base = rows.find((r) => r.sentimentWeight === 0)!;
  const best = [...rows].sort((a, b) => b.f1 - a.f1)[0];
  const delta = best.f1 - base.f1;
  console.log(`\nKẾT LUẬN: weight 0 → f1=${base.f1.toFixed(3)}; best senti_w=${best.sentimentWeight} f1=${best.f1.toFixed(3)} (Δ=${delta.toFixed(3)}).`);
  if (best.sentimentWeight !== 0 && delta >= 0.02) {
    console.log(`→ ĐỀ XUẤT weight trụ Tâm lý = ${best.sentimentWeight} (Δ ≥ +0.02) — BA phát hành plan v0.8.`);
  } else {
    console.log(`→ GIỮ 0 — không có bằng chứng weight >0 tốt hơn rõ (Δ < 0.02 hoặc thấp hơn).`);
  }
}

main().catch((err) => {
  console.error("LỖI:", err);
  process.exit(1);
});
