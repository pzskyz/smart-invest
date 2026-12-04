import { useState } from "react";
import { NAV_GROUPS, routeLabel } from "./nav-config";

export interface SideNavProps {
  /** id route hiện tại — dùng cho aria-current và mở nhóm đang chứa. */
  currentRouteId: string;
  /** Gọi khi người dùng chọn một trang (dùng để đóng menu trượt trên mobile). */
  onNavigate?: () => void;
  /** id phần tử nav — dùng cho aria-controls của nút menu. */
  id?: string;
}

/**
 * SideNav — thanh điều hướng nhóm theo nhiệm vụ.
 *
 * • Nhóm đang chứa trang hiện tại LUÔN mở.
 * • Trang hiện tại có `aria-current="page"`.
 * • Trên mobile nằm trong khung trượt (AppShell điều khiển hiện/ẩn).
 */
export function SideNav({ currentRouteId, onNavigate, id }: SideNavProps) {
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const activeGroup = NAV_GROUPS.find((g) => g.routeIds.includes(currentRouteId));

  return (
    <nav id={id} aria-label="Điều hướng chính" className="space-y-4 p-3">
      {NAV_GROUPS.map((group) => {
        const isActiveGroup = group.id === activeGroup?.id;
        // Nhóm chứa trang hiện tại luôn mở — không thể thu gọn.
        const open = isActiveGroup || !collapsed.includes(group.id);
        const panelId = `nav-group-${group.id}`;
        return (
          <div key={group.id}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-disabled={isActiveGroup || undefined}
              onClick={() => {
                // Nhóm chứa trang hiện tại luôn mở — không thu gọn được.
                if (isActiveGroup) return;
                setCollapsed((c) =>
                  c.includes(group.id) ? c.filter((x) => x !== group.id) : [...c, group.id],
                );
              }}
              className="flex w-full items-center justify-between gap-2 rounded-control px-2 py-1 text-left text-xs font-semibold uppercase tracking-wide text-ink-subtle hover:text-ink aria-disabled:cursor-default aria-disabled:hover:text-ink-subtle"
            >
              <span>{group.label}</span>
              {!isActiveGroup ? <span aria-hidden="true">{open ? "−" : "+"}</span> : null}
            </button>
            <ul id={panelId} hidden={!open} className="mt-1 space-y-0.5">
              {group.routeIds.map((routeId) => {
                const current = routeId === currentRouteId;
                return (
                  <li key={routeId}>
                    <a
                      href={`#/${routeId}`}
                      aria-current={current ? "page" : undefined}
                      onClick={onNavigate}
                      className={`block rounded-control px-3 py-1.5 text-sm ${
                        current
                          ? "bg-accent-strong/20 font-medium text-accent"
                          : "text-ink-muted hover:bg-raised hover:text-ink"
                      }`.trim()}
                    >
                      {routeLabel(routeId)}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
