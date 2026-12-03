/**
 * B3-N41 — N6/F3: Weekly digest in-app — engine THUẦN (không DB, không I/O).
 *
 * Input: các mảnh data Dashboard đã có (portfolioSummary / griCurrent /
 * reminders / savingsBest) → sinh digest tuần dạng sections text để render
 * card "Tổng hợp tuần" trên Dashboard. KHÔNG gửi email — in-app only.
 *
 * Pure: `now` truyền vào được (mặc định new Date()) → weekOf = thứ Hai của
 * tuần chứa `now` (ISO yyyy-mm-dd). Input thiếu → section tương ứng bị bỏ
 * qua/giữ 1 dòng graceful — không crash.
 *
 * Deny-list R13: chỉ TỔNG HỢP thông tin có sẵn — KHÔNG sinh chữ khuyến nghị
 * (disclaimer "Tổng hợp thông tin — KHÔNG phải khuyến nghị đầu tư.").
 */

import { griBand } from "@smart-invest/shared";

export interface DigestPortfolioSummary {
  totalVND: number;
  byCurrency?: Array<{
    currency: string;
    amount: number;
    rate?: number;
    rateDate?: string;
    amountVND?: number;
  }>;
}

export interface DigestGriCurrent {
  value: number | null;
  date?: string | null;
  /** B3-N45: nhãn độ tươi B3-N43 pass-through — stale → dòng "dữ liệu cũ N phiên" */
  stale?: boolean;
  staleDays?: number;
  stalePillars?: string[];
}

export interface DigestReminder {
  itemId: number;
  name: string;
  daysSince: number | null;
  overdue: boolean;
}

export interface DigestSavingsBest {
  bank: string;
  term: string;
  rate: number;
}

export interface DigestInput {
  portfolioSummary?: DigestPortfolioSummary | null;
  griCurrent?: DigestGriCurrent | null;
  reminders?: DigestReminder[] | null;
  savingsBest?: DigestSavingsBest | null;
  /** Override mốc tuần (ISO) — mặc định tính từ now */
  weekOf?: string;
}

export interface DigestSection {
  title: string;
  lines: string[];
}

export interface WeeklyDigest {
  /** Thứ Hai của tuần (ISO yyyy-mm-dd) */
  weekOf: string;
  sections: DigestSection[];
  disclaimer: string;
}

export const WEEKLY_DIGEST_DISCLAIMER =
  "Tổng hợp thông tin — KHÔNG phải khuyến nghị đầu tư.";

const fmtVND = (v: number): string => Math.round(v).toLocaleString("vi-VN");

/** Thứ Hai của tuần chứa d (ISO yyyy-mm-dd) — format thủ công theo LOCAL date,
 * tránh toISOString dịch về UTC làm lệch ngày (múi giờ +7). */
export function mondayOf(d: Date): string {
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - day);
  const mo = String(m.getMonth() + 1).padStart(2, "0");
  const dd = String(m.getDate()).padStart(2, "0");
  return `${m.getFullYear()}-${mo}-${dd}`;
}

/**
 * buildWeeklyDigest — pure, không DB. Input thiếu → section tương ứng bị bỏ
 * qua (không sinh dòng rỗng/vô nghĩa).
 */
export function buildWeeklyDigest(input: DigestInput, now: Date = new Date()): WeeklyDigest {
  const sections: DigestSection[] = [];

  if (input.portfolioSummary && Number.isFinite(input.portfolioSummary.totalVND)) {
    const lines = [`Tổng giá trị quy đổi VND (theo vốn đã bỏ vào, chưa theo giá thị trường): ${fmtVND(input.portfolioSummary.totalVND)} ₫`];
    for (const c of input.portfolioSummary.byCurrency ?? []) {
      const amountVND = c.amountVND ?? c.amount;
      const ratePart = c.rate !== undefined ? ` (tỷ giá ${c.rate})` : "";
      lines.push(`${c.currency}: ${fmtVND(amountVND)} ₫${ratePart}`);
    }
    sections.push({ title: "Danh mục", lines });
  }

  if (input.griCurrent) {
    const { value, date, stale, staleDays, stalePillars } = input.griCurrent;
    const lines =
      value === null || value === undefined || !Number.isFinite(value)
        ? ["Chưa có dữ liệu GRI phiên gần nhất."]
        : [
            `GRI ${Math.round(value * 10) / 10}${date ? ` (phiên ${date})` : ""} — band ${griBand(value).label}.`,
          ];
    // B3-N45: nhãn độ tươi B3-N43 vào digest
    if (stale === true) {
      lines.push(
        `⚠️ dữ liệu cũ ${staleDays ?? "?"} phiên — ${(stalePillars ?? []).join(", ")}.`,
      );
    }
    sections.push({ title: "GRI hiện tại", lines });
  }

  if (input.reminders) {
    const overdue = input.reminders.filter((r) => r.overdue);
    sections.push({
      title: "Định giá lại",
      lines: [
        overdue.length === 0
          ? "Không có tài sản định giá tay nào quá hạn."
          : `${overdue.length} tài sản quá hạn định giá: ${overdue
              .map((r) => r.name)
              .join(", ")}.`,
      ],
    });
  }

  if (input.savingsBest) {
    sections.push({
      title: "Lãi suất tiết kiệm tham chiếu",
      lines: [
        `Cao nhất bảng upkeep: ${input.savingsBest.bank} kỳ hạn ${input.savingsBest.term} — ${input.savingsBest.rate}%/năm (tham khảo, có thể lỗi thời).`,
      ],
    });
  }

  return {
    weekOf: input.weekOf ?? mondayOf(now),
    sections,
    disclaimer: WEEKLY_DIGEST_DISCLAIMER,
  };
}
