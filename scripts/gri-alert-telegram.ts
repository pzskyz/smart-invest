/**
 * B3-N19 — GRI Alert qua Telegram (N1/F2, plan v0.7 mục 15).
 *
 * Đọc gri_daily.csv → GRI mới vs snapshot trước → điều kiện:
 *   - GRI vượt 76 (RED cao)
 *   - GRI vượt 51 (AMBER/ORANGE ranh cảnh báo)
 *   - Δ ≥ 10 điểm so với phiên trước (nhảy nhanh bất thường)
 * Thỏa → POST sendMessage Telegram (chat_id từ env). Wording bắt buộc có
 * disclaimer KHÔNG tư vấn đầu tư.
 *
 * KHÔNG TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID → skip im lặng exit 0
 * (giống FireAnt fallback — không fail pipeline cron).
 * Idempotent: state /tmp/gri-alert-last.json — cùng ngày + cùng lý do đã
 * gửi → không gửi lại (cron chạy nhiều lần/ngày không spam).
 *
 * Cách chạy: npx tsx scripts/gri-alert-telegram.ts
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const GRI_CSV = join(DATA_DIR, "gri_daily.csv");
const STATE_FILE = "/tmp/gri-alert-last.json";

export interface AlertDecision {
  /** Có gửi alert không */
  shouldAlert: boolean;
  /** Lý do (ngưỡng vượt) — hiển thị trong tin */
  reason: string;
  /** GRI phiên mới nhất */
  current: number;
  /** GRI phiên trước (so Δ) */
  previous: number;
  /** Δ = current - previous */
  delta: number;
}

/**
 * Đánh giá điều kiện alert — export cho test.
 * Điều kiện: GRI > 76 | GRI > 51 | Δ ≥ 10 (so phiên trước).
 */
export function evaluateAlert(
  current: number,
  previous: number,
): AlertDecision {
  const delta = Number((current - previous).toFixed(2));
  let reason: string | null = null;
  if (current > 76) reason = "76";
  else if (current > 51) reason = "51";
  else if (Math.abs(delta) >= 10) reason = `nhảy ≥10 điểm/24h`;

  if (!reason) {
    return { shouldAlert: false, reason: "", current, previous, delta };
  }
  return { shouldAlert: true, reason, current, previous, delta };
}

/** Đọc 2 giá trị GRI cuối từ gri_daily.csv → [current, previous, date] */
export function readLastTwoGri(
  csvPath = GRI_CSV,
): [number, number, string] | null {
  if (!existsSync(csvPath)) return null;
  const lines = readFileSync(csvPath, "utf-8").trim().split("\n");
  const rows: Array<{ date: string; gri: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, griStr] = lines[i].split(",");
    const gri = Number(griStr);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(gri)) {
      rows.push({ date, gri });
    }
  }
  if (rows.length < 2) return null;
  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  return [last.gri, prev.gri, last.date];
}

function stateKey(date: string, reason: string): string {
  return `${date}|${reason}`;
}

/** Đọc state đã-gửi (idempotent) */
function readSentState(): Set<string> {
  try {
    const raw = JSON.parse(readFileSync(STATE_FILE, "utf-8")) as {
      sent: string[];
    };
    return new Set(raw.sent ?? []);
  } catch {
    return new Set();
  }
}

function writeSentState(sent: Set<string>): void {
  writeFileSync(
    STATE_FILE,
    JSON.stringify({ sent: Array.from(sent) }, null, 2),
    { mode: 0o600 },
  );
}

async function main(): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    // Skip im lặng — không fail pipeline (giống FireAnt fallback B3-N17)
    console.log("B3-N19: TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID chưa set — skip alert.");
    process.exit(0);
  }

  const pair = readLastTwoGri();
  if (!pair) {
    console.log("B3-N19: gri_daily.csv thiếu ≥2 phiên — skip alert.");
    process.exit(0);
  }
  const [current, previous, date] = pair;
  const decision = evaluateAlert(current, previous);
  if (!decision.shouldAlert) {
    console.log(
      `B3-N19: GRI ${date} = ${current} (Δ ${decision.delta}) — không vượt ngưỡng, không gửi.`,
    );
    process.exit(0);
  }

  // Idempotent: cùng ngày + cùng lý do đã gửi → skip
  const sent = readSentState();
  const key = stateKey(date, decision.reason);
  if (sent.has(key)) {
    console.log(`B3-N19: alert ${key} đã gửi trước đó — skip (idempotent).`);
    process.exit(0);
  }

  const sign = decision.delta >= 0 ? `+${decision.delta.toFixed(1)}` : decision.delta.toFixed(1);
  const text =
    `⚠️ GRI hôm nay ${decision.current.toFixed(1)} (${sign} so phiên trước) — vượt ngưỡng ${decision.reason}. ` +
    `Xem chi tiết: #/gri\n\n` +
    `Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, KHÔNG phải tư vấn mua/bán đầu tư.`;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) {
    console.error(`B3-N19: Telegram sendMessage HTTP ${res.status} — gửi thất bại.`);
    process.exit(1);
  }
  sent.add(key);
  writeSentState(sent);
  console.log(
    `B3-N19: đã gửi alert Telegram — GRI ${date} = ${decision.current.toFixed(1)} (${sign}), ngưỡng ${decision.reason}.`,
  );
}

// Cho phép test import logic mà không chạy main
if (process.env.GRI_ALERT_NO_MAIN !== "1") {
  main().catch((err) => {
    console.error("B3-N19 LỖI:", err);
    process.exit(1);
  });
}
