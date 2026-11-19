/**
 * B3-N19 — GRI Alert qua Telegram (N1/F2, plan v0.7 mục 15).
 *
 * B3-N45 L5: đọc gri_daily.csv → lịch sử GRI → SỰ KIỆN (evaluateLatestEvents
 * theo griEventAlerts từ shared — L4 band một nguồn): vượt LÊN band /
 * Δ≥10/phiên / |Δ|≥20/7 phiên. GRI đứng yên trong band → KHÔNG gửi (bắt lỗi
 * nhiễu E6). Id sự kiện `gri-<kind>-<date>` idempotent.
 * Thỏa → POST sendMessage Telegram (chat_id từ env). Wording bắt buộc có
 * disclaimer KHÔNG tư vấn đầu tư.
 *
 * KHÔNG TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID → skip im lặng exit 0
 * (giống FireAnt fallback — không fail pipeline cron).
 * Idempotent: state /tmp/gri-alert-last.json — id sự kiện đã gửi → không
 * gửi lại (cron chạy nhiều lần/ngày không spam).
 *
 * Cách chạy: npx tsx scripts/gri-alert-telegram.ts
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { griBand, griEventAlerts, type GriEventAlert } from "@smart-invest/shared";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const GRI_CSV = join(DATA_DIR, "gri_daily.csv");
const STATE_FILE = "/tmp/gri-alert-last.json";

/**
 * B3-N45 L5 — alert THEO SỰ KIỆN (không theo trạng thái): sự kiện từ
 * griEventAlerts (packages/shared) — vượt LÊN band / Δ≥10 / Δ≥20-7 phiên;
 * band từ griBand một nguồn (L4). Id = sự kiện → idempotent tự nhiên.
 */

export interface AlertDecision {
  shouldAlert: boolean;
  /** Các sự kiện của phiên mới nhất (id theo sự kiện) */
  events: GriEventAlert[];
  /** GRI phiên mới nhất */
  current: number;
  date: string;
}

/** Chọn sự kiện của PHIÊN MỚI NHẤT từ lịch sử GRI — export cho test */
export function evaluateLatestEvents(
  history: Array<{ date: string; gri: number }>,
): AlertDecision {
  const sorted = [...history].sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = sorted[sorted.length - 1];
  if (!last) return { shouldAlert: false, events: [], current: 0, date: "" };
  const events = griEventAlerts(sorted).filter((e) => e.date === last.date);
  return { shouldAlert: events.length > 0, events, current: last.gri, date: last.date };
}

/** Đọc lịch sử GRI từ gri_daily.csv (sorted ascending) */
export function readGriHistory(csvPath = GRI_CSV): Array<{ date: string; gri: number }> {
  if (!existsSync(csvPath)) return [];
  const lines = readFileSync(csvPath, "utf-8").trim().split("\n");
  const rows: Array<{ date: string; gri: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, griStr] = lines[i].split(",");
    const gri = Number(griStr);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(gri)) {
      rows.push({ date, gri });
    }
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
  return rows;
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

  const history = readGriHistory();
  if (history.length < 2) {
    console.log("B3-N19: gri_daily.csv thiếu ≥2 phiên — skip alert.");
    process.exit(0);
  }
  const decision = evaluateLatestEvents(history);
  if (!decision.shouldAlert) {
    console.log(
      `B3-N19: GRI ${decision.date} = ${decision.current.toFixed(1)} — không có sự kiện mới (đứng yên band, Δ nhỏ), không gửi.`,
    );
    process.exit(0);
  }

  // Idempotent: id sự kiện đã gửi → skip
  const sent = readSentState();
  const newEvents = decision.events.filter((e) => !sent.has(e.id));
  if (newEvents.length === 0) {
    console.log("B3-N19: sự kiện đã gửi trước đó — skip (idempotent).");
    process.exit(0);
  }

  const bandLabel = griBand(decision.current).label;
  const reasons = newEvents.map((e) => e.label).join("; ");
  const staleNote = decision.events.some((e) => e.kind === "band_up")
    ? ""
    : ""; // stale hiển thị ở digest/chuông web — Telegram giữ tin gọn
  const text =
    `⚠️ GRI phiên ${decision.date} = ${decision.current.toFixed(1)} — band ${bandLabel}. ` +
    `Sự kiện: ${reasons}.${staleNote} Xem chi tiết: #/gri\n\n` +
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
  for (const e of newEvents) sent.add(e.id);
  writeSentState(sent);
  console.log(
    `B3-N19: đã gửi alert Telegram — GRI ${decision.date} = ${decision.current.toFixed(1)}, band ${bandLabel}, sự kiện: ${reasons}.`,
  );
}

// Cho phép test import logic mà không chạy main
if (process.env.GRI_ALERT_NO_MAIN !== "1") {
  main().catch((err) => {
    console.error("B3-N19 LỖI:", err);
    process.exit(1);
  });
}
