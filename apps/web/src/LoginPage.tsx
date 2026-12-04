import { useState } from "react";
import { API_BASE_URL } from "./api.js";
import { Button, Card, Field, Input, Notice, PageHeader, Tabs } from "./ui";

// B2-N16 — Frontend Login MVP: form username/password → POST /api/auth/login
// → lưu localStorage si_token + si_user (App guard). 401 → xoá token + lỗi.
//
// si-ui-2: dùng bộ ui/ — nền tối thống nhất với app, màu nhấn duy nhất
// (accent), lỗi hiện bằng màu cảnh báo trung tính (KHÔNG đỏ).
// Tab "Đăng nhập" / "Đăng ký" rõ ràng; ô "Mã mời (nếu có)" giữ nguyên.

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

  const form = (
    <form onSubmit={submit} className="space-y-4" aria-label="login form">
      <Field label="Username" htmlFor="login-username">
        <Input
          id="login-username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
        />
      </Field>
      <Field
        label="Password"
        htmlFor="login-password"
        hint={register ? "Username: chữ thường/số/. _ - (3–32 ký tự). Mật khẩu từ 10 ký tự." : undefined}
      >
        <Input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={register ? "new-password" : "current-password"}
        />
      </Field>
      {register ? (
        <Field label="Mã mời (nếu có)" htmlFor="login-invite">
          <Input
            id="login-invite"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            autoComplete="off"
          />
        </Field>
      ) : null}
      <Button
        type="submit"
        variant="primary"
        disabled={loading || !username || !password}
        className="w-full"
      >
        {loading ? "Đang xử lý…" : register ? "Tạo tài khoản" : "Đăng nhập"}
      </Button>
      {error ? (
        // KHÔNG đặt title "Lỗi:" — thông điệp đã nói rõ nguyên nhân
        // ("Sai username hoặc password") và test cũ khớp đúng chuỗi này.
        <Notice tone="caution" role="alert">
          {error}
        </Notice>
      ) : null}
    </form>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4 text-ink">
      <Card className="w-full max-w-sm p-6">
        <PageHeader
          title={register ? "Tạo tài khoản" : "Đăng nhập"}
          description="Smart Invest — công cụ tự đánh giá danh mục tài sản."
        />
        <div className="mt-5">
          <Tabs
            label="Đăng nhập hoặc đăng ký"
            activeId={register ? "register" : "login"}
            onChange={(id) => {
              setRegister(id === "register");
              setError(null);
            }}
            items={[
              {
                id: "login",
                label: "Đăng nhập",
                content: (
                  <div className="space-y-4">
                    {form}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setRegister(true);
                        setError(null);
                      }}
                    >
                      Chưa có tài khoản? Đăng ký
                    </Button>
                  </div>
                ),
              },
              {
                id: "register",
                label: "Đăng ký",
                content: (
                  <div className="space-y-4">
                    {form}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setRegister(false);
                        setError(null);
                      }}
                    >
                      Đã có tài khoản? Quay lại đăng nhập
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </Card>
    </div>
  );
}
