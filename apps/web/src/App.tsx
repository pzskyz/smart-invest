import { Suspense, useEffect, useState } from "react";
import LoginPage from "./LoginPage";
import { clearAuth, getStoredUser, getToken, type StoredUser } from "./api.js";
import { ROUTES, hrefOf, routeFromHash } from "./routes";

export default function App() {
  const [route, setRoute] = useState(() => routeFromHash(window.location.hash));
  // B2-N16: user đăng nhập — guard route (chưa login → LoginPage)
  const [user, setUser] = useState<StoredUser | null>(() =>
    getToken() && getStoredUser() ? getStoredUser() : null,
  );

  const handleLogout = () => {
    clearAuth();
    setUser(null);
  };

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Guard: chưa đăng nhập → trang login (B2-N16)
  if (!user) {
    return <LoginPage onLogin={(auth) => setUser({ userId: auth.userId, username: auth.username })} />;
  }

  return (
    <div>
      <nav className="sticky top-0 z-10 flex items-center gap-4 border-b border-slate-800 bg-slate-950/95 px-4 py-2 text-sm">
        {ROUTES.filter((r) => !r.hidden).map((r) => (
          <button
            key={r.id}
            className={route.id === r.id ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
            aria-current={route.id === r.id ? "page" : undefined}
            onClick={() => {
              window.location.hash = hrefOf(r.id);
              setRoute(r);
            }}
          >
            {r.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-500">
          Xin chào,
          <span className="ml-1 font-medium text-slate-300" aria-label="username">
            {user.username}
          </span>
          <button
            className="ml-3 rounded bg-slate-800 px-2 py-0.5 text-xs hover:bg-slate-700"
            onClick={handleLogout}
            aria-label="logout"
          >
            Đăng xuất
          </button>
        </span>
      </nav>

      <Suspense fallback={<p className="p-6 text-sm text-slate-400">Đang tải…</p>}>
        {route.render({ user, logout: handleLogout })}
      </Suspense>
    </div>
  );
}
