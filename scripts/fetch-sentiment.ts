/**
 * R17a — Thu data trụ Tâm lý GRI (Phase 1 thuần thu, KHÔNG LLM).
 *
 * Cách dùng:
 *   npx tsx scripts/fetch-sentiment.ts
 *
 * Sinh 2 file CSV trong research/data/:
 *   1. sentiment_headlines.csv — headlines tin tức tài chính/chứng khoán VN
 *      từ RSS công khai (Vietnamnet tài chính, VnExpress kinh doanh + tin mới
 *      nhất, Tuổi Trẻ chứng khoán + kinh doanh). Cột: date,channel,source,
 *      headline,link. KHÔNG LLM scoring — chỉ thu raw (R17b sẽ scoring khi
 *      được duyệt chi phí).
 *   2. foreign_flow.csv — dòng khối ngoại HOSE từ CafeF bangGia JSON
 *      (realtime snapshot). Lịch sử khối ngoại KHÔNG tìm được nguồn công khai
 *      truy cập được (7 nguồn đã thử — xem research/data/README.md bảng thử
 *      R17a) → mệnh đề ngoại lệ: file hiện chỉ có snapshot hôm nay (nếu có
 *      giao dịch); đề xuất cron daily accretion để tích lũy ≥400 phiên.
 *
 * KHÔNG credential, KHÔNG API trả phí, KHÔNG thêm dependency (parse XML bằng
 * regex — feeds đầu vào do chính ta kiểm soát, đủ dùng cho RSS chuẩn).
 */

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");

const UA = "Mozilla/5.0";

// Feed RSS: [url, source, channel]. CafeF RSS đã 404 toàn bộ biến thể (probe
// 2026-10-30) → thay bằng 4 nguồn VN còn sống. Vietnamnet "chung-khoan" bị bỏ
// vì feed stale (142 tin 2021–2025, không cập nhật).
const FEEDS: Array<{ url: string; source: string; channel: string }> = [
  { url: "https://vietnamnet.vn/rss/tai-chinh.rss", source: "vietnamnet", channel: "tai-chinh" },
  { url: "https://vnexpress.net/rss/kinh-doanh.rss", source: "vnexpress", channel: "kinh-doanh" },
  { url: "https://vnexpress.net/rss/tin-moi-nhat.rss", source: "vnexpress", channel: "tin-moi" },
  { url: "https://tuoitre.vn/rss/chung-khoan.rss", source: "tuoitre", channel: "chung-khoan" },
  { url: "https://tuoitre.vn/rss/kinh-doanh.rss", source: "tuoitre", channel: "kinh-doanh" },
];

interface Headline {
  date: string; // YYYY-MM-DD theo giờ VN (+07:00)
  source: string;
  channel: string;
  headline: string;
  link: string;
}

/** Decode các HTML entity phổ biến trong title/link của RSS. */
function decodeEntities(s: string): string {
  return s
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&#39;", "'");
}

/** Escape 1 field CSV: bọc quote nếu chứa , " hoặc xuống dòng; " → "". */
function csvEscape(s: string): string {
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

/** Đổi Date → YYYY-MM-DD theo giờ Việt Nam (+07:00). */
function vnDate(d: Date): string {
  return new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Parse pubDate: RFC822 chuẩn hoặc format "M/D/YYYY h:mm:ss AM" (Tuổi Trẻ). */
function parsePubDate(raw: string): Date | null {
  const trimmed = raw.trim();
  const rfc = new Date(trimmed);
  if (!Number.isNaN(rfc.getTime())) return rfc;
  const m = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return null;
  let hour = Number(m[4]);
  const ampm = m[7]?.toUpperCase();
  if (ampm === "PM" && hour < 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), hour, Number(m[5]), Number(m[6])));
}

/** Cắt CDATA hoặc text thuần. */
function unwrap(s: string): string {
  const m = s.match(/^\s*<!\[CDATA\[(.*)\]\]>\s*$/s);
  return decodeEntities(m ? m[1] : s).trim();
}

async function fetchFeed(feed: { url: string; source: string; channel: string }): Promise<Headline[]> {
  const res = await fetch(feed.url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${feed.url}`);
  const xml = await res.text();
  const out: Headline[] = [];
  // Regex khối <item>...</item> — RSS chuẩn của 3 nguồn đều dạng phẳng.
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const item of items) {
    const title = unwrap(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
    const link = unwrap(item.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "");
    const pubRaw = unwrap(item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "");
    if (!title || !link) continue;
    const d = pubRaw ? parsePubDate(pubRaw) : null;
    out.push({
      date: d ? vnDate(d) : "",
      source: feed.source,
      channel: feed.channel,
      headline: title.replaceAll("\n", " "),
      link,
    });
  }
  return out;
}

// ── Foreign flow (CafeF bangGia realtime snapshot) ──────────

interface BangGiaRow {
  a: string; // symbol
  tb: number; // trường khối ngoại 1 (ngữ nghĩa chưa kiểm chứng — xem README)
  ts: number;
  totalvolume: number;
  Time: string;
}

/**
 * Lấy snapshot khối ngoại HOSE từ CafeF bangGia JSON. Trả về 1 dòng aggregate
 * (date, buy, sell, net) hoặc null nếu toàn 0 (không có giao dịch khối ngoại
 * lúc lấy — snapshot realtime, không phải lịch sử).
 */
async function fetchForeignSnapshot(): Promise<{ row: [string, string, string, string] | null; tickers: number; at: string } | null> {
  const url = "https://banggia.cafef.vn/stockhandler.ashx?center=1&index=false";
  const res = await fetch(url, { headers: { "User-Agent": UA, Referer: "https://cafef.vn/" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} bangGia`);
  const arr = (await res.json()) as BangGiaRow[];
  if (!Array.isArray(arr) || arr.length === 0) return null;
  let buy = 0;
  let sell = 0;
  for (const r of arr) {
    buy += Number(r.tb) || 0;
    sell += Number(r.ts) || 0;
  }
  const at = arr[0]?.Time ?? "";
  const date = vnDate(new Date());
  if (buy === 0 && sell === 0) return { row: null, tickers: arr.length, at };
  return { row: [date, String(buy), String(sell), String(buy - sell)], tickers: arr.length, at };
}

// ── Main ───────────────────────────────────────────────────

async function main(): Promise<void> {
  // 1. Headlines
  const all: Headline[] = [];
  const perFeed: string[] = [];
  for (const feed of FEEDS) {
    try {
      const items = await fetchFeed(feed);
      all.push(...items);
      const dates = items.map((i) => i.date).filter(Boolean).sort();
      perFeed.push(
        `${feed.source}/${feed.channel}: ${items.length} tin (${dates[0] ?? "?"} → ${dates[dates.length - 1] ?? "?"})`,
      );
    } catch (e) {
      perFeed.push(`${feed.source}/${feed.channel}: FAIL ${(e as Error).message}`);
    }
  }
  // Dedupe theo link (tin-moi-nhat trùng kinh-doanh).
  const seen = new Set<string>();
  const unique = all.filter((h) => {
    if (seen.has(h.link)) return false;
    seen.add(h.link);
    return true;
  });
  unique.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); // mới nhất lên đầu
  const hlRows = [
    "date,channel,source,headline,link",
    ...unique.map((h) =>
      [h.date, h.channel, h.source, csvEscape(h.headline), csvEscape(h.link)].join(","),
    ),
  ];
  const hlPath = join(DATA_DIR, "sentiment_headlines.csv");
  writeFileSync(hlPath, hlRows.join("\n") + "\n", "utf8");
  console.log(`sentiment_headlines.csv: ${unique.length} dòng (dedupe từ ${all.length})`);
  for (const line of perFeed) console.log(`  ${line}`);

  // 2. Foreign flow snapshot
  const ffPath = join(DATA_DIR, "foreign_flow.csv");
  try {
    const snap = await fetchForeignSnapshot();
    if (snap === null) {
      writeFileSync(ffPath, "date,foreign_buy_vnd,foreign_sell_vnd,net_foreign_vnd\n", "utf8");
      console.log("foreign_flow.csv: chỉ header — bangGia unreachable");
    } else if (snap.row === null) {
      writeFileSync(ffPath, "date,foreign_buy_vnd,foreign_sell_vnd,net_foreign_vnd\n", "utf8");
      console.log(
        `foreign_flow.csv: chỉ header — snapshot ${snap.tickers} ticker (${snap.at}) toàn 0 tb/ts (không có giao dịch khối ngoại lúc lấy; history không có nguồn — xem README)`,
      );
    } else {
      writeFileSync(
        ffPath,
        "date,foreign_buy_vnd,foreign_sell_vnd,net_foreign_vnd\n" +
          snap.row.join(",") +
          "\n",
        "utf8",
      );
      console.log(
        `foreign_flow.csv: 1 dòng snapshot ${snap.row[0]} buy=${snap.row[1]} sell=${snap.row[2]} (${snap.tickers} ticker, ${snap.at})`,
      );
    }
  } catch (e) {
    writeFileSync(ffPath, "date,foreign_buy_vnd,foreign_sell_vnd,net_foreign_vnd\n", "utf8");
    console.log(`foreign_flow.csv: chỉ header — lỗi ${(e as Error).message}`);
  }
}

const isMain =
  typeof process !== "undefined" &&
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  void main();
}
