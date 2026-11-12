import { Component, type ErrorInfo, type ReactNode } from "react";

// B3-N28 fix P0 — ErrorBoundary cấp App: crash của 1 component KHÔNG unmount
// toàn app (B3-N26 regression: XrayPage throw khi 401 → màn hình đen toàn app).
// Fallback: thông báo + nút reload — KHÔNG có nội dung tư vấn đầu tư.

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(err: unknown): State {
    return {
      hasError: true,
      message: err instanceof Error ? err.message : String(err),
    };
  }

  componentDidCatch(err: Error, info: ErrorInfo): void {
    // Log console cho debug dev — KHÔNG gửi telemetry
    console.error("ErrorBoundary bắt lỗi:", err, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-2xl p-8 text-center">
          <h1 className="text-xl font-bold text-rose-300">Đã xảy ra lỗi hiển thị</h1>
          <p className="mt-2 text-sm text-slate-400">
            {this.state.message || "Lỗi không xác định"}
          </p>
          <button
            className="mt-4 rounded bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700"
            onClick={() => window.location.reload()}
          >
            Tải lại trang
          </button>
          <p className="mt-4 text-xs text-slate-500">
            Thông tin chỉ mang tính tham khảo — KHÔNG phải tư vấn mua/bán đầu tư.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
