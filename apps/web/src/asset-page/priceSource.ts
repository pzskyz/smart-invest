/**
 * Nhãn tiếng Việt cho `source` của giá tự động (price_snapshot.source) — si-assets-3 (D3).
 * Mọi giá tự động đều hiển thị NGUỒN + THỜI ĐIỂM; chuỗi lạ thì hiện nguyên văn.
 */
const DATE = /(\d{4}-\d{2}-\d{2})/g;

/** "2026-12-03" → "03/12/2026" */
export function formatDateVi(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function priceSourceLabel(source: string | null | undefined): string {
  if (!source) return "";
  if (source === "fireant") return "FireAnt";
  if (source === "cafef") return "CafeF";
  if (source === "coingecko") return "CoinGecko";
  if (source.startsWith("coingecko×usdvnd@")) return `CoinGecko × tỷ giá USD/VND (${source.split("@")[1]?.replace(/-/g, "/")})`;
  if (source.startsWith("gc-futures×usdvnd@")) {
    const [gold, fx] = (source.split("@")[1] ?? "").split("/");
    return `Vàng kỳ hạn thế giới GC=F (${gold?.replace(/-/g, "/")}) × tỷ giá USD/VND (${fx?.replace(/-/g, "/")})`;
  }
  if (source.startsWith("gc-futures@")) return `Vàng kỳ hạn thế giới GC=F (${source.split("@")[1]?.replace(/-/g, "/")})`;
  return source.replace(DATE, (d) => formatDateVi(d));
}

/** Giá tự động của VÀNG luôn thiếu chênh lệch giá trong nước — nhắc ngay tại dòng giá. */
export const GOLD_CAVEAT = "chưa gồm chênh lệch giá vàng trong nước (SJC, DOJI…)";
