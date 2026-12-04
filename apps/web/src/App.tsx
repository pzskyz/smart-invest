import { Suspense, useEffect, useState } from "react";
import LoginPage from "./LoginPage";
import { clearAuth, getStoredUser, getToken, type StoredUser } from "./api.js";
import { routeFromHash } from "./routes";
import { AppShell } from "./shell/AppShell";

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
    <AppShell
      userId={user.userId}
      username={user.username}
      onLogout={handleLogout}
      routeId={route.id}
      pageTitle={route.label}
    >
      <Suspense fallback={<p className="p-6 text-sm text-ink-muted">Đang tải…</p>}>
        {route.render({ user, logout: handleLogout })}
      </Suspense>
    </AppShell>
  );
}
