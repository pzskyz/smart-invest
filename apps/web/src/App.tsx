import { useEffect, useState } from "react";
import Dashboard from "./Dashboard";
import Assets from "./Assets";
import ModelLab from "./ModelLab";
import GoalPlanner from "./GoalPlanner";
import GriPage from "./GriPage";

const DEFAULT_USER_ID = "65804a08-9165-4d0a-a64a-920e1570493a";

type Route = "dashboard" | "assets" | "model-lab" | "goal-planner" | "gri";

function parseRoute(): Route {
  // Nhận cả #gri lẫn #/gri (hash-router chuẩn có slash — đặc tả B3-N13 ghi #/gri)
  const h = window.location.hash.replace(/^#\/?/, "");
  if (h === "assets") return "assets";
  if (h === "model-lab") return "model-lab";
  if (h === "goal-planner") return "goal-planner";
  if (h === "gri") return "gri";
  return "dashboard";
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
        <button
          className={route === "model-lab" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("model-lab")}
        >
          Model Lab
        </button>
        <button
          className={route === "goal-planner" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("goal-planner")}
        >
          Goal Planner
        </button>
        <button
          className={route === "gri" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("gri")}
        >
          GRI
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

      {route === "dashboard" ? (
        <Dashboard userId={userId} />
      ) : route === "assets" ? (
        <Assets />
      ) : route === "goal-planner" ? (
        <GoalPlanner />
      ) : route === "gri" ? (
        <GriPage />
      ) : (
        <ModelLab />
      )}
    </div>
  );
}
