/**
 * Bảng route DUY NHẤT của web (hash router #/id) — nav, parse URL và render đều đọc từ đây.
 * Thêm trang = thêm 1 dòng. Mỗi trang tách bundle riêng (React.lazy) — tải khi mở lần đầu.
 */
import { lazy, type ComponentType, type ReactElement } from "react";
import type { StoredUser } from "./api.js";

const Dashboard = lazy(() => import("./Dashboard"));
const Assets = lazy(() => import("./Assets"));
const ModelLab = lazy(() => import("./ModelLab"));
const StockScreenPage = lazy(() => import("./StockScreenPage"));
const StockDetailPage = lazy(() => import("./StockDetailPage"));
const WatchlistPage = lazy(() => import("./WatchlistPage"));
const GoalPlanner = lazy(() => import("./GoalPlanner"));
const GriPage = lazy(() => import("./GriPage"));
const TaxPage = lazy(() => import("./TaxPage"));
const XrayPage = lazy(() => import("./XrayPage"));
const ImportWizard = lazy(() => import("./ImportWizard"));
const InvestorProfilePage = lazy(() => import("./InvestorProfilePage"));
const MyAllocationPage = lazy(() => import("./MyAllocationPage"));
const ChannelsPage = lazy(() => import("./ChannelsPage"));
const PrivacyPage = lazy(() => import("./PrivacyPage"));

export interface RouteCtx {
  user: StoredUser;
  logout: () => void;
}

export interface RouteDef {
  id: string;
  label: string;
  /** Không hiện trên thanh điều hướng (trang con, vd #/stock/<MÃ>) */
  hidden?: boolean;
  render: (ctx: RouteCtx) => ReactElement;
}

const page = (C: ComponentType) => () => <C />;

export const ROUTES: readonly RouteDef[] = [
  { id: "dashboard", label: "Tổng quan", render: ({ user }) => <Dashboard userId={user.userId} username={user.username} /> },
  { id: "assets", label: "Tài sản", render: ({ user }) => <Assets userId={user.userId} /> },
  { id: "model-lab", label: "Model Lab", render: page(ModelLab) },
  { id: "goal-planner", label: "Goal Planner", render: ({ user }) => <GoalPlanner userId={user.userId} /> },
  { id: "gri", label: "GRI", render: page(GriPage) },
  { id: "tax", label: "Thuế", render: page(TaxPage) },
  { id: "xray", label: "Rủi ro", render: page(XrayPage) },
  { id: "import", label: "Nhập CSV", render: page(ImportWizard) },
  { id: "profile", label: "Hồ sơ", render: page(InvestorProfilePage) },
  { id: "my-allocation", label: "Phân bổ", render: page(MyAllocationPage) },
  { id: "channels", label: "Kênh", render: page(ChannelsPage) },
  { id: "stock-screen", label: "Lọc mã", render: page(StockScreenPage) },
  { id: "stock", label: "Chi tiết mã", hidden: true, render: page(StockDetailPage) },
  { id: "watchlist", label: "Theo dõi", render: page(WatchlistPage) },
  { id: "privacy", label: "Dữ liệu", render: ({ logout }) => <PrivacyPage onDeleted={logout} /> },
];

export const DEFAULT_ROUTE = "dashboard";

/** "#/gri", "#gri", "#/gri?x=1" → "gri"; không khớp → trang mặc định. */
export function routeFromHash(hash: string): RouteDef {
  const id = hash.replace(/^#\/?/, "").split(/[?/]/)[0];
  return ROUTES.find((r) => r.id === id) ?? ROUTES.find((r) => r.id === DEFAULT_ROUTE)!;
}

export function hrefOf(id: string): string {
  return `#/${id}`;
}
