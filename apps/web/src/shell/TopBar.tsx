import NotificationCenter from "../NotificationCenter";
import { useBell } from "./NotificationFeed";

export interface TopBarProps {
  /** id người dùng — khoá lưu trạng thái "đã đọc" của chuông. */
  userId: string;
  /** Tên hiển thị. */
  username: string;
  onLogout: () => void;
  /** Mở/đóng menu trượt trên mobile. */
  onToggleMenu: () => void;
  /** Menu trượt đang mở — để set aria-expanded của nút menu. */
  menuOpen: boolean;
  /** Tiêu đề trang hiện tại (hiện trên mobile). */
  pageTitle?: string;
}

/**
 * TopBar — thanh trên: menu (mobile), tiêu đề trang, CHUÔNG thông báo, tài khoản.
 * Chuông nằm ở đây nên MỌI trang đều thấy (trước đó chỉ Dashboard có).
 */
export function TopBar({ userId, username, onLogout, onToggleMenu, menuOpen, pageTitle }: TopBarProps) {
  const bell = useBell();

  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-canvas/95 px-3 py-2 backdrop-blur">
      <button
        type="button"
        onClick={onToggleMenu}
        aria-expanded={menuOpen}
        aria-controls="app-sidenav"
        aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
        className="shrink-0 rounded-control border border-line-strong p-2 text-ink-muted hover:bg-raised hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
      >
        <span aria-hidden="true">☰</span>
      </button>

      {pageTitle ? (
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink md:hidden">
          {pageTitle}
        </span>
      ) : null}

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <NotificationCenter
          userId={userId}
          griHistory={bell.griHistory}
          griStale={bell.griStale}
          reminders={bell.reminders}
          digestWeekOf={bell.digestWeekOf}
          allocationGap={bell.allocationGap}
          watchEvents={bell.watchEvents}
        />

        <div className="flex items-center gap-2 text-sm text-ink-muted">
          <span aria-label="username" className="hidden max-w-[8rem] truncate sm:inline">
            {username}
          </span>
          <button
            type="button"
            onClick={onLogout}
            aria-label="logout"
            className="rounded-control px-2 py-1.5 text-sm text-ink-muted hover:bg-raised hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    </header>
  );
}
