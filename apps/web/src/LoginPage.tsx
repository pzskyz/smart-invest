import { useState } from "react";
import { API_BASE_URL } from "./api.js";

// B2-N16 — Frontend Login MVP: form username/password → POST /api/auth/login
// → lưu localStorage si_token + si_user (App guard). 401 → xoá token + lỗi.

interface LoginPageProps {
  onLogin: (auth: { token: string; userId: string; username: string }) => void;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Đăng ký tự phục vụ: cùng form, đổi sang /api/auth/register (server quyết định đóng/mời/mở)
  const [register, setRegister] = useState(false);
  const [inviteCode, setInviteCode] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/${register ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(register ? { username, password, ...(inviteCode ? { inviteCode } : {}) } : { username, password }),
      });
      if (res.status === 401) {
        // 401 → xoá token (nếu rớ) + hiện lỗi đăng nhập
        localStorage.removeItem("si_token");
        localStorage.removeItem("si_user");
        throw new Error("Sai username hoặc password");
      }
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error((errBody as { error?: string }).error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as { token: string; userId: string };
      localStorage.setItem("si_token", data.token);
      localStorage.setItem(
        "si_user",
        JSON.stringify({ userId: data.userId, username }),
      );
      onLogin({ token: data.token, userId: data.userId, username });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-2xl font-bold">{register ? "Tạo tài khoản" : "Đăng nhập"}</h1>
      <form onSubmit={submit} className="space-y-3" aria-label="login form">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="login-username">
            Username
          </label>
          <input
            id="login-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded border px-2 py-1 text-sm"
            autoComplete="username"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border px-2 py-1 text-sm"
            autoComplete={register ? "new-password" : "current-password"}
          />
          {register && <p className="mt-1 text-xs text-slate-500">Username: chữ thường/số/. _ - (3–32 ký tự). Mật khẩu từ 10 ký tự.</p>}
        </div>
        {register && (
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="login-invite">
              Mã mời (nếu có)
            </label>
            <input
              id="login-invite"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="w-full rounded border px-2 py-1 text-sm"
              autoComplete="off"
            />
          </div>
        )}
        <button
          type="submit"
          disabled={loading || !username || !password}
          className="w-full rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Đang xử lý…" : register ? "Tạo tài khoản" : "Đăng nhập"}
        </button>
        <button
          type="button"
          className="w-full text-center text-xs text-slate-500 underline"
          onClick={() => {
            setRegister(!register);
            setError(null);
          }}
        >
          {register ? "Đã có tài khoản? Quay lại đăng nhập" : "Chưa có tài khoản? Đăng ký"}
        </button>
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
