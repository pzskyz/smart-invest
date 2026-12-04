import { describe, expect, it } from "vitest";

/**
 * CHỐT MÀU SAI + QUY TẮC TÁCH TỆP (si-ui-5) — quy tắc "màu TRUNG TÍNH"
 * của plan refactor UI.
 *
 * Cấm trong `apps/web/src` (không tính test):
 *   • màu sáng nền: bg-white
 *   • đỏ / xanh lá dùng để ám chỉ tốt-xấu: text-red-*, text-green-*, emerald, rose-*
 *   • nút xanh dương cũ: bg-blue-*
 *
 * Token hợp lệ nằm trong `index.css` (@theme) — không nằm trong đây.
 *
 * Đọc bằng import.meta.glob (Vite) — không cần @types/node.
 */
const FILES = import.meta.glob("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;

const BANNED = /bg-white|text-red-\d|text-green-\d|bg-blue-\d|emerald|rose-\d/;

describe("guard màu — quy tắc màu trung tính", () => {
  it("không có lớp màu sáng / đỏ / xanh lá trong apps/web/src", () => {
    const bad: string[] = [];
    for (const [file, src] of Object.entries(FILES)) {
      if (/\.test\./.test(file)) continue;
      src.split("\n").forEach((line, i) => {
        if (BANNED.test(line)) bad.push(`${file}:${i + 1}  ${line.trim().slice(0, 100)}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it("mọi tệp nguồn ≤ 250 dòng (quy tắc tách tệp)", () => {
    const tooLong: string[] = [];
    for (const [file, src] of Object.entries(FILES)) {
      if (/\.test\./.test(file)) continue;
      // Bỏ dòng trống cuối (file kết thúc bằng \n) — đếm như `wc -l`.
      const n = src.replace(/\n$/, "").split("\n").length;
      if (n > 250) tooLong.push(`${file}: ${n} dòng`);
    }
    expect(tooLong).toEqual([]);
  });
});
