import { useEffect, useState } from "react";
import Dashboard from "./Dashboard";
import Assets from "./Assets";
import ModelLab from "./ModelLab";
import GoalPlanner from "./GoalPlanner";
import GriPage from "./GriPage";
import XrayPage from "./XrayPage";
import TaxPage from "./TaxPage";
import ImportWizard from "./ImportWizard";
import InvestorProfilePage from "./InvestorProfilePage";
import MyAllocationPage from "./MyAllocationPage";
import ChannelsPage from "./ChannelsPage";
import PrivacyPage from "./PrivacyPage";
import LoginPage from "./LoginPage";
import { clearAuth, getStoredUser, getToken, type StoredUser } from "./api.js";

type Route = "dashboard" | "assets" | "model-lab" | "goal-planner" | "gri" | "tax" | "xray" | "import" | "profile" | "my-allocation" | "channels" | "privacy";

function parseRoute(): Route {
  // Nhận cả #gri lẫn #/gri (hash-router chuẩn có slash — đặc tả B3-N13 ghi #/gri)
  const h = window.location.hash.replace(/^#\/?/, "");
  if (h === "assets") return "assets";
  if (h === "model-lab") return "model-lab";
  if (h === "goal-planner") return "goal-planner";
  if (h === "gri") return "gri";
  if (h === "xray") return "xray";
  if (h === "tax") return "tax";
  if (h === "import") return "import";
  if (h === "profile") return "profile";
  if (h === "my-allocation") return "my-allocation";
  if (h === "channels") return "channels";
  if (h === "privacy") return "privacy";
  return "dashboard";
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseRoute);
  // B2-N16: user đăng nhập — guard route (chưa login → LoginPage)
  const [user, setUser] = useState<StoredUser | null>(() =>
    getToken() && getStoredUser() ? getStoredUser() : null,
  );

  const handleLogout = () => {
    clearAuth();
    setUser(null);
  };

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = (r: Route) => {
    window.location.hash = r;
    setRoute(r);
  };

  // Guard: chưa đăng nhập → trang login (B2-N16)
  if (!user) {
    return (
      <LoginPage
        onLogin={(auth) =>
          setUser({ userId: auth.userId, username: auth.username })
        }
      />
    );
  }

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
        <button
          className={route === "tax" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("tax")}
        >
          Thuế
        </button>
        <button
          className={route === "xray" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("xray")}
        >
          Rủi ro
        </button>
        <button
          className={route === "import" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("import")}
        >
          Nhập CSV
        </button>
        <button
          className={route === "profile" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("profile")}
        >
          Hồ sơ
        </button>
        <button
          className={route === "my-allocation" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("my-allocation")}
        >
          Phân bổ
        </button>
        <button
          className={route === "channels" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("channels")}
        >
          Kênh
        </button>
        <button
          className={route === "privacy" ? "font-semibold text-emerald-400" : "text-slate-300 hover:text-slate-100"}
          onClick={() => go("privacy")}
        >
          Dữ liệu
        </button>
        <span className="ml-auto text-xs text-slate-500">
          Xin chào,
          <span className="ml-1 font-medium text-slate-300" aria-label="username">
            {user?.username}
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

      {route === "dashboard" ? (
        <Dashboard userId={user!.userId} username={user!.username} />
      ) : route === "assets" ? (
        <Assets userId={user!.userId} />
      ) : route === "goal-planner" ? (
        <GoalPlanner userId={user!.userId} />
      ) : route === "gri" ? (
        <GriPage />
      ) : route === "tax" ? (
        <TaxPage />
      ) : route === "xray" ? (
        <XrayPage />
      ) : route === "import" ? (
        <ImportWizard />
      ) : route === "profile" ? (
        <InvestorProfilePage />
      ) : route === "my-allocation" ? (
        <MyAllocationPage />
      ) : route === "channels" ? (
        <ChannelsPage />
      ) : route === "privacy" ? (
        <PrivacyPage onDeleted={handleLogout} />
      ) : (
        <ModelLab />
      )}
    </div>
  );
}
