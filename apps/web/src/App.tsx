import { useEffect, useState } from "react";
import {
  APP_NAME,
  HealthResponseSchema,
  type HealthResponse,
} from "@smart-invest/shared";

type ApiState =
  | { status: "loading" }
  | { status: "ok"; health: HealthResponse }
  | { status: "error"; message: string };

export default function App() {
  const [api, setApi] = useState<ApiState>({ status: "loading" });

  useEffect(() => {
    fetch("/health")
      .then((res) => res.json())
      .then((data) => setApi({ status: "ok", health: HealthResponseSchema.parse(data) }))
      .catch((err: unknown) =>
        setApi({ status: "error", message: err instanceof Error ? err.message : String(err) }),
      );
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-slate-100">
      <h1 className="text-4xl font-bold tracking-tight">{APP_NAME}</h1>
      {api.status === "loading" && <p className="text-slate-400">Đang kết nối API…</p>}
      {api.status === "ok" && (
        <p className="rounded-lg bg-emerald-900/40 px-4 py-2 text-emerald-300">
          API ok {api.health.ok ? "✓" : "✗"}
        </p>
      )}
      {api.status === "error" && (
        <p className="rounded-lg bg-rose-900/40 px-4 py-2 text-rose-300">API lỗi: {api.message}</p>
      )}
    </main>
  );
}
