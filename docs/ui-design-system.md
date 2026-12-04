# Hệ thiết kế UI — Smart Invest web

Bộ dùng chung cho **toàn bộ** trang `apps/web`. Mọi trang dùng token trong
`apps/web/src/index.css` và thành phần trong `apps/web/src/ui/`.

> Nguồn sự thật: token (`@theme` trong `index.css`) và thành phần (`src/ui/`).
> Đổi màu/bo góc = sửa `index.css`, KHÔNG sửa từng trang.

---

## 1. Quy ước màu (bắt buộc)

### 1.1 Màu TRUNG TÍNH — không dùng đỏ/xanh để ám chỉ tốt-xấu

| Token | Dùng cho |
|---|---|
| `--color-canvas` | nền app |
| `--color-panel` | thẻ, khối nội dung |
| `--color-raised` | nút thứ cấp, ô nhập, hàng bảng |
| `--color-raised-hover` | hover của nền nâng |
| `--color-line` / `--color-line-strong` | viền mảnh / viền đậm |
| `--color-ink` | chữ chính |
| `--color-ink-muted` | chữ phụ |
| `--color-ink-subtle` | chữ mờ, ghi chú |

**Cấm** dùng đỏ / xanh lá để nói "tốt" hay "xấu" — kể cả lãi/lỗ.
Thay bằng:

- dấu `+` / `−` (hoặc `▲` / `▼`) để nói chiều,
- nhãn chữ để nói trạng thái ("Trong dải", "Đủ nguyên tắc 6 tháng").

Các lớp cấm (grep được dùng để chặn trong CI):
`bg-white`, `text-red-*`, `text-green-*`, `bg-blue-*`, `emerald`, `rose-*`.

### 1.2 Một màu nhấn duy nhất (indigo)

| Token | Dùng cho | Chữ trên nền đó |
|---|---|---|
| `--color-accent` | chữ nhấn (link, nhãn), vòng focus | trên panel/canvas |
| `--color-accent-solid` | **nền** thao tác chính (nút) | `--color-on-accent` (trắng) |
| `--color-accent-solid-hover` | hover nút chính | trắng |
| `--color-on-accent` | chữ trên nền `accent-solid` | — |

Vòng focus của **mọi** control dùng `--color-accent` (xem §4).

### 1.3 Cảnh báo

| Token | Dùng cho |
|---|---|
| `--color-caution` | chữ cảnh báo |
| `--color-caution-panel` | nền hộp cảnh báo |
| `--color-caution-line` | viền hộp cảnh báo |

Cảnh báo dùng **amber**, không dùng đỏ.

### 1.4 Màu BAND GRI — một nguồn duy nhất

`apps/web/src/gri-band.ts` (dùng chung cho `GriPage`, `dashboard/GriCard`, chuông):

```ts
import { bandText, bandBadge, BAND_STYLE } from "./gri-band";
```

Band là thang **ĐỘ RỦI RO** (An toàn → Khủng hoảng), KHÔNG phải màu tốt/xấu,
nên mức nghiêm trọng nói bằng **nhãn chữ + độ đậm**, không dùng đỏ/xanh.

`packages/shared` vẫn còn `textClass`/`badgeClass`/`barClass` (bảng màu cho
nền sáng, dùng cho Telegram/bot) — web **không** dùng chúng nữa.

---

## 2. Tương phản (WCAG 2.1 AA)

Mọi cặp chữ/nền thật đều **≥ 4.5:1** trên cả `canvas`, `panel`, `raised`:

| Chữ | canvas | panel | raised |
|---|---|---|---|
| `ink` | 16.4:1 | 14.5:1 | 11.9:1 |
| `ink-muted` | 9.2:1 | 8.1:1 | 6.7:1 |
| `ink-subtle` | 6.8:1 | 6.0:1 | 5.0:1 |

Màu nhấn: `on-accent` trên `accent-solid` = 6.3:1; `caution` trên
`caution-panel` = 10.1:1.

Thanh đồ thị (đối tượng phi chữ) dùng `--color-accent`: 7.3:1 trên `raised`
(ngưỡng 3:1 của WCAG 1.4.11).

**Có test chặn hồi quy**: `e2e/contrast.spec.ts` đo tương phản THẬT trên
trình duyệt (màu chữ + màu nền pha lớp cha) cho **14 route** — 753 mẫu, tất cả
đạt AA. Chạy: `npx playwright test e2e/contrast.spec.ts`.

---

## 3. Thành phần `ui/`

| Thành phần | Dùng khi nào | Props chính |
|---|---|---|
| `Card` | Khối nội dung có nền | `className` |
| `Section` | Nhóm nội dung trong trang dài (tiêu đề h2 + `aria-labelledby`) | `title`, `description`, `actions` |
| `PageHeader` | Đầu mỗi trang — **h1 duy nhất** của trang | `title`, `description`, `actions`, `eyebrow` |
| `Stat` | Một số liệu | `label`, `value`, `hint`, `delta` (dùng ▲▼ + chữ, không màu tốt/xấu) |
| `Badge` | Nhãn nhỏ cạnh tiêu đề | `tone`: `neutral` \| `accent` \| `caution` \| `outline` |
| `Button` | Thao tác | `variant`: `primary` \| `secondary` \| `ghost`; `size`: `sm` \| `md` |
| `LinkButton` | Điều hướng (dùng `href`) | như `Button` |
| `Field` | Nhãn + control + gợi ý/lỗi — tự gắn `aria-describedby`/`aria-invalid`/`required` | `label`, `htmlFor`, `hint`, `error`, `required` |
| `Input` / `Select` / `Textarea` | Ô nhập — luôn đặt trong `Field` | `invalid` |
| `DataTable` | Bảng dữ liệu — cuộn ngang **trong khung riêng**, cột số căn phải + `tabular-nums` | `columns`, `rows`, `rowKey`, `caption`, `empty` |
| `Notice` | Thông báo trong trang | `tone`: `info` \| `caution`; `role="alert"` khi là LỖI |
| `Disclaimer` | Ghi chú pháp lý cuối trang — **luôn hiện**, không gập/ẩn sau tab | (nhận mọi attr HTML) |
| `LoadState` | 3 trạng thái chuẩn: đang tải / lỗi (có "Thử lại") / rỗng | `loading`, `error`, `onRetry`, `empty`, `emptyText`, `emptyAction` |
| `Skeleton` | Khối xám nhấp nháy chờ dữ liệu (luôn `aria-hidden`) | `className` |
| `Tabs` | Nhóm tab theo ARIA (`tablist`/`tab`/`tabpanel`) | `items`, `activeId`, `onChange` |

### Ví dụ

```tsx
import { Button, Card, Field, Input, LoadState, Notice, PageHeader } from "./ui";

export default function Example() {
  const [data, setData] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <PageHeader title="Ví dụ" description="Mô tả ngắn." actions={<Button variant="primary">Làm mới</Button>} />

      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}

      <LoadState loading={!data && !error} error={error} onRetry={reload} />

      <Card className="p-4">
        <Field label="Tên" htmlFor="ten" error={err} hint="Tối đa 200 ký tự">
          <Input id="ten" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </Card>
    </div>
  );
}
```

---

## 4. Quy tắc chung

### 4.1 Trạng thái

- **Đang tải / Lỗi / Rỗng** — dùng `LoadState` ở MỌI trang. Không tự viết
  `"Đang tải…"` trần, không tự chế hộp lỗi.
- Lỗi dùng `Notice` với `role="alert"` (đọc ngay bằng trình đọc màn hình).
- Rỗng dùng `LoadState empty` + hướng dẫn + hành động gợi ý.

**Đã rà — không trang nào còn trạng thái tự chế:**

| Trang | Đang tải | Lỗi | Rỗng |
|---|---|---|---|
| `#/dashboard` | `LoadState` (qua `useDashboardData`) | `Notice role=alert` | `LoadState empty` ở từng card |
| `#/assets` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/import` | `LoadState` | `Notice role=alert` (Step1/Step3) | `LoadState empty` |
| `#/my-allocation` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/xray` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/tax` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/profile` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/goal-planner` | `LoadState` | `Notice role=alert` | — (form) |
| `#/model-lab` | `LoadState` | `Notice role=alert` | — (form) |
| `#/channels` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/stock-screen` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/watchlist` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/gri` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/privacy` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| `#/stock/<MÃ>` | `LoadState` | `Notice role=alert` | `LoadState empty` |
| Đăng nhập | — | `Notice role=alert` | — |

### 4.2 Trạng thái focus

`index.css` đặt vòng focus cho **mọi** control:

```css
:where(a, button, input, select, textarea, summary, [tabindex]):focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
```

Dùng `:where()` (độ ưu tiên 0) nên lớp utility riêng của thành phần vẫn thắng.

### 4.3 Điều hướng

- Bảng: dùng `DataTable` (cuộn ngang trong khung riêng, **không** kéo dài trang).
- Tiêu đề: mỗi trang có **đúng một** `h1` → `PageHeader`.
- Nhóm nội dung: `Section` (h2) — `aria-labelledby` gắn tự động.
- Menu: `SideNav` dùng `<a href="#/id">` (mở được bằng chuột phải / giữa), `aria-current="page"`.

### 4.4 Tách tệp

- **Mỗi tệp ≤ 250 dòng** (không tính test).
- Trang lớn → tách phần trình bày ra thư mục riêng (`dashboard/`, `import/`, `tax/`, `xray/`, `stock/`, `notification/`, `privacy/`, `allocation/`, `investor/`, `goal/`, `modellab/`), giữ tệp trang chỉ còn logic + lắp ghép.
- Không có tệp nào > 250 dòng — kiểm bằng:
  `find apps/web/src -name "*.tsx" -not -name "*.test.tsx" | xargs wc -l | sort -rn | head`

---

## 5. Thêm trang mới

1. **Thêm route** — `apps/web/src/routes.tsx` là bảng route DUY NHẤT:

```tsx
const MyNewPage = lazy(() => import("./MyNewPage"));
// …
{ id: "my-new", label: "Trang mới", render: page(MyNewPage) },
```

2. **Thêm vào nhóm nav** — `apps/web/src/shell/nav-config.ts`:

```tsx
{ id: "tai-san", label: "Tài sản", routeIds: ["assets", "import", "my-new"] },
```

Mỗi route hiển thị phải thuộc **đúng một** nhóm — có test chặn
(`src/routes.test.ts`).

3. **Dùng bộ `ui/`** — không tự viết lại `rounded-lg bg-slate-900 p-4`:
   dùng `Card`, `PageHeader`, `LoadState`, `Notice`, `Disclaimer`, `DataTable`.

4. **Chạy gate**:

```bash
npx tsc --noEmit -p apps/web    # typecheck
npm run lint                     # lint (root)
npx vitest run (apps/web)        # test web
npm run build -w apps/web        # build
npm run e2e                      # e2e (Playwright + API + Postgres)
```

---

## 6. Kết quả refactor (số liệu)

So với trước refactor (commit `58f555b`):

| Chỉ số | Trước | Sau |
|---|---|---|
| `apps/web/src` (không tính test) | 7.720 dòng / 40 tệp | 9.857 dòng / 91 tệp¹ |
| Lớp lặp `rounded-lg bg-slate-900` | 52 | 0 |
| Lớp lặp `rounded-lg` | 86 | 8 |
| Lớp lặp `text-slate-400` | 114 | 0 |
| Lớp lặp `text-slate-500` | 70 | 0 |
| Lớp lặp `text-slate-300` | 55 | 0 |
| Lớp lặp `bg-slate-800` | 82 | 0 |
| Lớp lặp `rounded bg-slate-700` | 15 | 0 |
| Tệp vượt 250 dòng | có | 0 |

¹ Dòng tăng do tách file + thêm `src/ui/`, `src/shell/` + comment giải thích; số
tệp tăng vì 1 tệp lớn được tách thành nhiều tệp nhỏ (≤ 250 dòng). Đổi lại: mọi
trang dùng chung **1 bộ token + 1 bộ thành phần**, và **không còn** lớp màu viết
tay lặp lại.

Có **test chặn hồi quy** (`src/style-guard.test.ts`): cấm lớp màu sáng/đỏ/xanh
và chặn tệp > 250 dòng — sai là CI đỏ ngay.

---

## 7. Ảnh chụp mobile 375 px

Kiểm tra bằng script (ảnh KHÔNG commit — chỉ ghi nhận xét):

```bash
npx playwright test e2e/mobile375.spec.ts
```

Xét đã ghi nhận sau đợt refactor:

- **16 route** đều **không tràn ngang** ở 375 px (gồm `#/stock/FPT`,
  `#/stock/VCB`): `#/dashboard`, `#/assets`, `#/import`, `#/my-allocation`,
  `#/xray`, `#/tax`, `#/profile`, `#/goal-planner`, `#/channels`,
  `#/stock-screen`, `#/watchlist`, `#/gri`, `#/model-lab`, `#/privacy`,
  `#/stock/FPT`, `#/stock/VCB`.
- `#/assets`: dòng lịch sử giao dịch và dòng tóm tắt tài sản trước đây
  không xuống dòng → kéo rộng trang ~225 px. Đã sửa bằng `flex-wrap` +
  `min-w-0` trên `asset-page/AssetGroupPanel.tsx`.
- Bảng có số cột nhiều dùng `DataTable` → cuộn ngang **trong khung bảng**,
  trang không tràn.
- Menu trượt mở/đóng được ở 375 px; nội dung cuộn dọc, không cuộn ngang.
