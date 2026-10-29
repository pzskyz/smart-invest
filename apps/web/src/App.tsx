import { useEffect, useState } from "react";
import Dashboard from "./Dashboard";
import Assets from "./Assets";

const DEFAULT_USER_ID = "00000000-0000-0000-0000-000000000001";

type Route = "dashboard" | "assets";

function parseRoute(): Route {
  const h = window.location.hash.replace(/^#/, "");
  return h === "assets" ? "assets" : "dashboard";
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseRoute);
  const [userId, setUserId] = useState(DEFAULT_USER_ID);

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = (r: Route) => {
    window.location.hash = r;
    setRoute(r);
  };

  return (
    <div>
      <nav className="sticky top-0 z-10 flex items-center gap-4 border-b border-slate-800 bg-slate-950/95 px-4 py-2 text-sm">
        <button
          className={route === "dashboard" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("dashboard")}
        >
          Tổng quan
        </button>
        <button
          className={route === "assets" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("assets")}
        >
          Tài sản
        </button>
        <span className="ml-auto text-xs text-slate-500">
          UUID:
          <input
            className="ml-2 rounded bg-slate-800 px-2 py-0.5 font-mono text-xs"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            aria-label="user id"
          />
        </span>
      </nav>

      {route === "dashboard" ? <Dashboard userId={userId} /> : <Assets />}
    </div>
  );
}
