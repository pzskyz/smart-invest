import { useId, type ReactNode } from "react";

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export interface TabsProps {
  items: readonly TabItem[];
  /** id của tab đang mở. */
  activeId: string;
  /** Đổi tab. */
  onChange: (id: string) => void;
  /** Nhãn nhóm tab cho trình đọc màn hình. */
  label?: string;
}

/**
 * Tabs — nhóm tab theo ARIA (role=tablist/tab/tabpanel).
 * Dùng cho tab đăng nhập/đăng ký (LoginPage) và các nhóm nội dung nhỏ.
 */
export function Tabs({ items, activeId, onChange, label = "Nhóm nội dung" }: TabsProps) {
  const base = useId();
  const active = items.find((t) => t.id === activeId) ?? items[0];

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex gap-1 border-b border-line">
        {items.map((t) => {
          const selected = t.id === active?.id;
          return (
            <button
              key={t.id}
              id={`${base}-tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                selected
                  ? "border-accent text-ink"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`.trim()}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {active ? (
        <div
          id={`${base}-panel-${active.id}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${active.id}`}
          tabIndex={0}
          className="pt-4"
        >
          {active.content}
        </div>
      ) : null}
    </div>
  );
}
