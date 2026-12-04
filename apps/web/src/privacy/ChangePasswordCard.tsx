import { useState } from "react";
import { privacyApi } from "../api.js";
import { Button, Card, Field, Input, Notice } from "../ui";

/** Độ dài mật khẩu mới — khớp ràng buộc server (PASSWORD_MIN–MAX). */
const MIN_LEN = 10;
const MAX_LEN = 128;

/**
 * ChangePasswordCard — đổi mật khẩu tài khoản (POST /api/me/password).
 *
 * • 3 ô: hiện tại · mới · nhập lại mới — kiểm khớp PHÍA CLIENT (mới == nhập lại).
 * • Mật khẩu hiện tại sai → server trả 403 → hiện "Mật khẩu hiện tại không đúng".
 * • KHÔNG lưu mật khẩu vào localStorage; sau khi gửi thành công xoá hết 3 ô.
 */
export default function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  // Kiểm khớp phía client — mới phải bằng nhập lại.
  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const tooShort = newPassword.length > 0 && newPassword.length < MIN_LEN;
  const tooLong = newPassword.length > MAX_LEN;
  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length >= MIN_LEN &&
    newPassword.length <= MAX_LEN &&
    newPassword === confirmPassword &&
    !busy;

  async function submit() {
    setError(null);
    setDone(false);
    setBusy(true);
    try {
      await privacyApi.changePassword(currentPassword, newPassword);
      // Xoá ngay — không giữ mật khẩu trong state sau khi gửi.
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-4" data-testid="privacy-password">
      <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>
      <p className="mt-1 text-xs text-ink-muted">
        Mật khẩu mới dài {MIN_LEN}–{MAX_LEN} ký tự. Mật khẩu không được lưu trong trình duyệt.
      </p>

      <form
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) void submit();
        }}
      >
        <Field label="Mật khẩu hiện tại" htmlFor="pw-current">
          <Input
            id="pw-current"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            data-testid="pw-current"
            autoComplete="current-password"
          />
        </Field>

        <Field
          label="Mật khẩu mới"
          htmlFor="pw-new"
          error={tooShort ? `Mật khẩu mới cần ít nhất ${MIN_LEN} ký tự.` : tooLong ? "Mật khẩu mới quá dài." : null}
        >
          <Input
            id="pw-new"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            invalid={tooShort || tooLong}
            data-testid="pw-new"
            autoComplete="new-password"
          />
        </Field>

        <Field
          label="Nhập lại mật khẩu mới"
          htmlFor="pw-confirm"
          error={mismatch ? "Hai mật khẩu mới không khớp." : null}
        >
          <Input
            id="pw-confirm"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            invalid={mismatch}
            data-testid="pw-confirm"
            autoComplete="new-password"
          />
        </Field>

        {error ? (
          <Notice tone="caution" role="alert" title="Lỗi:" data-testid="pw-error">
            {error}
          </Notice>
        ) : null}
        {done ? (
          <Notice tone="info" data-testid="pw-done">
            Đã đổi mật khẩu thành công.
          </Notice>
        ) : null}

        <Button type="submit" variant="primary" disabled={!canSubmit} data-testid="pw-submit">
          {busy ? "Đang đổi…" : "Đổi mật khẩu"}
        </Button>
      </form>
    </Card>
  );
}
