/**
 * B3-N20 — R17b: Chấm sentiment cho headlines đã thu (R17a) → ghi
 * research/data/sentiment_scored.csv cột `date,channel,source,headline,link,sentiment`.
 *
 * Cách chạy: npx tsx scripts/sentiment-score.ts
 * Lexicon rule-based FREE (không LLM) — xem packages/backtest/src/sentiment-lexicon.ts
 * + hạn chế trong research/data/README.md.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scoreHeadline } from "@smart-invest/backtest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const IN_CSV = join(DATA_DIR, "sentiment_headlines.csv");
const OUT_CSV = join(DATA_DIR, "sentiment_scored.csv");

/** Parse CSV 1 dòng xử lý quoted field ("..." chứa dấu phẩy) */
function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (c === "," && !inQuote) {
      cols.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  cols.push(cur.trim());
  return cols;
}

function main(): void {
  const raw = readFileSync(IN_CSV, "utf-8").trim().split("\n");
  // Header: date,channel,source,headline,link
  const lines: string[] = ["date,channel,source,headline,link,sentiment"];
  let scored = 0;

  for (let i = 1; i < raw.length; i++) {
    const cols = parseCsvLine(raw[i]);
    if (cols.length < 5) continue;
    const [date, channel, source, headline, link] = cols;
    const sentiment = scoreHeadline(headline).toFixed(3);
    // Ghi lại với quote headline (chứa dấu phẩy)
    lines.push(
      `${date},${channel},${source},"${headline.replace(/"/g, "'")}",${link},${sentiment}`,
    );
    scored++;
  }

  writeFileSync(OUT_CSV, lines.join("\n") + "\n", "utf-8");
  console.log(
    `B3-N20: đã chấm ${scored} headlines → ${OUT_CSV} (lexicon rule-based free).`,
  );
}

main();
