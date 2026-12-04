import { useEffect, useState, type ReactNode } from "react";
import { SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import { BellProvider } from "./NotificationFeed";

export interface AppShellProps {
  userId: string;
  username: string;
  onLogout: () => void;
  /** Nội dung trang. */
  children: ReactNode;
  /** id route hiện tại — dùng cho aria-current và tiêu đề tab. */
  routeId: string;
  /** Nhãn trang hiện tại — dùng cho document.title. */
  pageTitle: string;
}

/**
 * AppShell — khung ứng dụng: thanh bên điều hướng + thanh trên + nội dung.
 *
 * • Desktop (≥ md): thanh bên dọc bên trái, cuộn riêng; nội dung bên phải.
 * • Mobile (< md): thanh bên trượt (menu), nút ☰ trong TopBar mở/đóng.
 * • Skip-link "Bỏ qua tới nội dung chính" — bàn phím vào nội dung được ngay.
 * • document.title đổi theo trang.
 */
export function AppShell({ userId, username, onLogout, children, routeId, pageTitle }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Đổi trang → đóng menu trượt (mobile).
  useEffect(() => {
    setMenuOpen(false);
  }, [routeId]);

  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · smart-invest` : "smart-invest";
  }, [pageTitle]);

  // Esc đóng menu trượt.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <BellProvider userId={userId}>
      <div className="min-h-screen bg-canvas text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-accent-strong focus:px-3 focus:py-2 focus:text-sm focus:text-accent-ink"
        >
          Bỏ qua tới nội dung chính
        </a>

        <TopBar
          userId={userId}
          username={username}
          onLogout={onLogout}
          onToggleMenu={() => setMenuOpen((o) => !o)}
          menuOpen={menuOpen}
          pageTitle={pageTitle}
        />

        <div className="flex">
          {/* Lớp phủ khi menu trượt mở (mobile) */}
          {menuOpen ? (
            <div
              className="fixed inset-0 z-40 bg-black/60 md:hidden"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
          ) : null}

          <div
            id="app-sidenav"
            className={`fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto border-r border-line bg-panel transition-transform md:sticky md:top-14 md:z-0 md:h-[calc(100vh-3.5rem)] md:w-60 md:translate-x-0 ${
              menuOpen ? "translate-x-0" : "-translate-x-full"
            }`.trim()}
          >
            <SideNav currentRouteId={routeId} onNavigate={() => setMenuOpen(false)} />
          </div>

          <div id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
            {children}
          </div>
        </div>
      </div>
    </BellProvider>
  );
}
