/**
 * B3-N39 — N7 phần 1: Life-stage timeline — data + engine gợi ý mục tiêu.
 *
 * Dữ liệu chuẩn các mốc sống VN (cưới ~27-30, sinh con, mua nhà ~30-35, con
 * vào lớp 1, con đại học ~48-50, nghỉ hưu ~60...) + engine suggestLifeStage
 * Goals(currentAge, dependents?) trả mốc đang đến/đã qua + goals gợi ý cho
 * 5 năm tới.
 *
 * Chỉ MỤC TIÊU TÀI CHÍNH (quỹ/dự phòng/tích lũy) — KHÔNG khuyến nghị sản
 * phẩm đầu tư (cổ phiếu/quỹ/bảo hiểm/crypto...). Số liệu là chuẩn văn hóa VN
 * THAM KHẢO — user tự chỉnh theo hoàn cảnh.
 */

export interface LifeStageGoal {
  /** Mã mục tiêu tài chính — thuộc FINANCIAL_TARGET_TYPES, không phải sản phẩm */
  targetType: string;
  /** Số năm dự kiến tới mục tiêu (1-30) */
  horizonYears: number;
  /** Mô tả mục tiêu — không nêu sản phẩm */
  note: string;
}

export interface LifeStage {
  id: string;
  label: string;
  /** Khoảng tuổi chuẩn văn hóa VN (start < end, inclusive) */
  ageRange: [number, number];
  suggestGoals: LifeStageGoal[];
}

export interface LifeStageSuggestions {
  currentAge: number;
  dependents: number;
  /** Mốc đang diễn ra (currentAge trong ageRange) — hoặc null */
  current: LifeStage | null;
  /** Mốc chưa tới, gần nhất trước */
  upcoming: LifeStage[];
  /** Mốc đã qua, gần nhất trước */
  passed: LifeStage[];
  /** Goals gợi ý cho 5 năm tới (mốc hiện tại + mốc start ≤ currentAge+5) */
  goals: LifeStageGoal[];
  disclaimer: string;
  source: string;
}

/** Nguồn dữ liệu — ghi rõ THAM KHẢO, user tự chỉnh */
export const LIFE_STAGE_SOURCE =
  "Chuẩn văn hóa VN tham khảo — user tự chỉnh theo hoàn cảnh.";

export const LIFE_STAGE_DISCLAIMER =
  "Chỉ mục tiêu tài chính theo mốc sống — KHÔNG khuyến nghị sản phẩm đầu tư.";

/** Danh sách targetType cho phép — mọi goal phải thuộc đây (AC3: không sản phẩm) */
export const FINANCIAL_TARGET_TYPES = [
  "emergency_fund",
  "wedding_fund",
  "child_birth_fund",
  "home_down_payment",
  "education_primary",
  "education_university",
  "retirement_fund",
  "financial_independence",
  "dependents_fund",
] as const;

const BASE_LIFE_STAGES: LifeStage[] = [
  {
    id: "career_start",
    label: "Bắt đầu đi làm",
    ageRange: [23, 25],
    suggestGoals: [
      {
        targetType: "emergency_fund",
        horizonYears: 1,
        note: "Quỹ dự phòng 3-6 tháng chi tiêu trước khi tích lũy lâu dài.",
      },
    ],
  },
  {
    id: "marriage",
    label: "Cưới",
    ageRange: [27, 30],
    suggestGoals: [
      {
        targetType: "wedding_fund",
        horizonYears: 2,
        note: "Quỹ cưới theo khả năng chi — đặt trần tránh nợ lãi cao.",
      },
    ],
  },
  {
    id: "first_child",
    label: "Sinh con đầu lòng",
    ageRange: [28, 32],
    suggestGoals: [
      {
        targetType: "child_birth_fund",
        horizonYears: 2,
        note: "Quỹ chi phí sinh con + dự phòng tháng nghỉ thai sản.",
      },
    ],
  },
  {
    id: "home_purchase",
    label: "Mua nhà",
    ageRange: [30, 35],
    suggestGoals: [
      {
        targetType: "home_down_payment",
        horizonYears: 5,
        note: "Quỹ trả trước nhà (tối thiểu 20-30% giá trị dự kiến).",
      },
    ],
  },
  {
    id: "child_primary_school",
    label: "Con vào lớp 1",
    ageRange: [32, 40],
    suggestGoals: [
      {
        targetType: "education_primary",
        horizonYears: 5,
        note: "Quỹ giáo dục phổ thông cho con khi vào lớp 1.",
      },
    ],
  },
  {
    id: "financial_independence",
    label: "Giai đoạn tích lũy tự do tài chính",
    ageRange: [45, 55],
    suggestGoals: [
      {
        targetType: "financial_independence",
        horizonYears: 10,
        note: "Tích lũy tài sản để dòng thu nhập thụ động bao chi tiêu hằng năm.",
      },
    ],
  },
  {
    id: "child_university",
    label: "Con vào đại học",
    ageRange: [46, 52],
    suggestGoals: [
      {
        targetType: "education_university",
        horizonYears: 5,
        note: "Quỹ học phí + sinh hoạt đại học cho con (~4-5 năm).",
      },
    ],
  },
  {
    id: "retirement",
    label: "Nghỉ hưu",
    ageRange: [58, 62],
    suggestGoals: [
      {
        targetType: "retirement_fund",
        horizonYears: 5,
        note: "Quỹ hưu trí đủ chi tiêu sau khi dừng thu nhập chính.",
      },
    ],
  },
];

/** Bảng mốc sống VN — ≥7 mốc (AC1). Copy defensive: caller không sửa được data gốc. */
export const LIFE_STAGES: LifeStage[] = BASE_LIFE_STAGES.map((s) => ({
  ...s,
  ageRange: [s.ageRange[0], s.ageRange[1]] as [number, number],
  suggestGoals: s.suggestGoals.map((g) => ({ ...g })),
}));

/**
 * Engine gợi ý mục tiêu theo mốc sống (B3-N39 — AC2).
 *
 * Trả: mốc đang diễn ra (current), mốc chưa tới (upcoming gần nhất trước),
 * mốc đã qua (passed gần nhất trước) + goals gợi ý cho 5 năm tới (goals của
 * mốc current + các mốc upcoming có start ≤ currentAge+5). dependents ≥ 1 →
 * thêm mục tiêu quỹ dự phòng cho người phụ thuộc (targetType dependents_fund).
 * Idempotent — cùng input luôn trả cùng output; KHÔNG khuyến nghị sản phẩm.
 */
export function suggestLifeStageGoals(
  currentAge: number,
  dependents = 0,
): LifeStageSuggestions {
  if (!Number.isFinite(currentAge) || currentAge < 0 || currentAge > 120) {
    throw new Error("currentAge phải là số 0-120");
  }

  const current =
    LIFE_STAGES.find((s) => currentAge >= s.ageRange[0] && currentAge <= s.ageRange[1]) ??
    null;
  const upcoming = LIFE_STAGES.filter((s) => s.ageRange[0] > currentAge).sort(
    (a, b) => a.ageRange[0] - b.ageRange[0],
  );
  const passed = LIFE_STAGES.filter((s) => s.ageRange[1] < currentAge).sort(
    (a, b) => b.ageRange[0] - a.ageRange[0],
  );

  // Goals 5 năm tới: mốc hiện tại + mốc upcoming có start ≤ currentAge+5,
  // theo thứ tự mốc (current trước rồi upcoming gần nhất trước)
  const stagesWithGoals: LifeStage[] = [];
  if (current) stagesWithGoals.push(current);
  for (const s of upcoming) {
    if (s.ageRange[0] <= currentAge + 5) stagesWithGoals.push(s);
  }

  const goals: LifeStageGoal[] = stagesWithGoals.flatMap((s) =>
    s.suggestGoals.map((g) => ({ ...g })),
  );

  // Có người phụ thuộc → thêm mục tiêu quỹ dự phòng cho họ (nếu chưa có)
  if (dependents >= 1 && !goals.some((g) => g.targetType === "dependents_fund")) {
    goals.push({
      targetType: "dependents_fund",
      horizonYears: 1,
      note: `Quỹ dự phòng cho ${dependents} người phụ thuộc hiện có.`,
    });
  }

  return {
    currentAge,
    dependents,
    current,
    upcoming,
    passed,
    goals,
    disclaimer: LIFE_STAGE_DISCLAIMER,
    source: LIFE_STAGE_SOURCE,
  };
}
