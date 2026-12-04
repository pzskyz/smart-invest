import { useCallback, useEffect, useState } from "react";
import type { AuditLogResponse } from "@smart-invest/shared";
import { HttpError, privacyApi } from "./api.js";
import { Card, PageHeader } from "./ui";
import ChangePasswordCard from "./privacy/ChangePasswordCard";

// ── A7 — Trang #/privacy "Dữ liệu của TÔI": nhật ký thao tác, xuất JSON, xoá tài khoản ──
// Nhật ký chỉ ghi TÊN trường đã đổi (không giá trị). Xoá tài khoản = 2 bước (mở khung xác nhận → gõ lại
// mật khẩu + tick hiểu không hoàn tác) và không thể hoàn tác.

type Row = AuditLogResponse["items"][number];

const ACTION_LABEL: Record<string, string> = {
  "POST /api/auth/login": "Đăng nhập",
  "POST /api/asset-groups": "Tạo nhóm tài sản",
  "DELETE /api/asset-groups/:id": "Xoá nhóm tài sản",
  "POST /api/asset-items": "Tạo khoản tài sản",
  "POST /api/asset-items/quick": "Tạo khoản tài sản (nhập nhanh)",
  "PATCH /api/asset-items/:id": "Sửa khoản tài sản",
  "DELETE /api/asset-items/:id": "Xoá khoản tài sản",
  "POST /api/asset-items/:id/transactions": "Thêm giao dịch",
  "PATCH /api/transactions/:id": "Sửa giao dịch",
  "DELETE /api/transactions/:id": "Xoá giao dịch",
  "POST /api/price-snapshots": "Ghi giá",
  "POST /api/import/commit": "Nhập CSV",
  "PUT /api/investor-profile": "Lưu hồ sơ nhà đầu tư",
  "DELETE /api/investor-profile": "Xoá hồ sơ nhà đầu tư",
};

function detail(r: Row): string {
  const s = r.summary as { fields?: string[]; type?: string; result?: string; reason?: string };
  const parts: string[] = [];
  if (s.result) parts.push(s.result === "success" ? "thành công" : `thất bại${s.reason ? ` (${s.reason})` : ""}`);
  if (s.type) parts.push(`loại: ${s.type}`);
  if (s.fields?.length) parts.push(`trường: ${s.fields.join(", ")}`);
  if (r.entityId) parts.push(`#${r.entityId}`);
  return parts.join(" · ") || "—";
}

const fmtAt = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("vi-VN");
};

export default function PrivacyPage({ onDeleted }: { onDeleted?: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async (from: number | null) => {
    setLoading(true);
    try {
      const d = await privacyApi.auditLog(from);
      setRows((prev) => (from ? [...prev, ...d.items] : d.items));
      setCursor(d.nextCursor);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(null);
  }, [load]);

  async function doExport() {
    setExportMsg(null);
    try {
      const { blob, filename } = await privacyApi.exportData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportMsg(`Đã tải ${filename}`);
    } catch (e) {
      setExportMsg(`Lỗi: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function doDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await privacyApi.deleteAccount(password);
      onDeleted?.();
    } catch (e) {
      setDeleteError(e instanceof HttpError || e instanceof Error ? e.message : String(e));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <PageHeader title="Dữ liệu của TÔI" />

      <Card className="p-4" data-testid="privacy-audit">
        <h2 className="text-lg font-semibold">Nhật ký thao tác</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Mọi thao tác ghi dữ liệu của bạn (và lần đăng nhập) được ghi lại. Nhật ký chỉ lưu tên trường đã đổi, không lưu giá trị.
        </p>
        {error && (
          <p role="alert" className="mt-2 rounded-control bg-raised px-3 py-2 text-caution">
            Lỗi: {error}
          </p>
        )}
        <table className="mt-3 w-full text-sm" data-testid="audit-table">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1">Thời điểm</th>
              <th className="py-1">Thao tác</th>
              <th className="py-1">Chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line" data-testid="audit-row">
                <td className="py-1.5 pr-3 tabular-nums text-ink">{fmtAt(r.at)}</td>
                <td className="py-1.5 pr-3">{ACTION_LABEL[r.action] ?? r.action}</td>
                <td className="py-1.5 text-ink">{detail(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && !error && (
          <p className="mt-2 text-sm text-ink-muted" data-testid="audit-empty">
            Chưa có thao tác nào được ghi.
          </p>
        )}
        {loading && <p className="mt-2 text-sm text-ink-muted">Đang tải…</p>}
        {cursor !== null && !loading && (
          <button
            className="mt-3 rounded-control bg-raised px-3 py-1 text-sm text-ink hover:bg-raised-hover"
            data-testid="audit-more"
            onClick={() => void load(cursor)}
          >
            Xem thêm
          </button>
        )}
      </Card>

      <Card className="p-4" data-testid="privacy-export">
        <h2 className="text-lg font-semibold">Xuất dữ liệu của tôi</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Một tệp JSON gồm nhóm, khoản, giao dịch, hồ sơ nhà đầu tư, lịch sử hồ sơ và nhật ký thao tác (không gồm mật khẩu).
        </p>
        <button className="mt-3 rounded-control bg-raised px-3 py-1.5 text-sm text-ink hover:bg-raised-hover" data-testid="export-btn" onClick={() => void doExport()}>
          Tải dữ liệu (JSON)
        </button>
        {exportMsg && <p className="mt-2 text-sm text-ink" data-testid="export-msg">{exportMsg}</p>}
      </Card>

      <ChangePasswordCard />

      <Card className="border-caution-line p-4" data-testid="privacy-delete">
        <h2 className="text-lg font-semibold">Xoá tài khoản</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Xoá vĩnh viễn tài khoản và toàn bộ dữ liệu: nhóm, khoản, giao dịch, hồ sơ, lịch sử và nhật ký. Không thể hoàn tác.
        </p>
        {!confirmOpen ? (
          <button
            className="mt-3 rounded-control border border-caution-line px-3 py-1.5 text-sm text-caution hover:bg-raised"
            data-testid="delete-open"
            onClick={() => setConfirmOpen(true)}
          >
            Xoá tài khoản…
          </button>
        ) : (
          <div className="mt-3 space-y-3 rounded-control bg-raised p-3" data-testid="delete-confirm">
            <p className="text-sm text-caution">Bước xác nhận cuối: nhập lại mật khẩu và tick xác nhận.</p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} data-testid="delete-understood" />
              <span>Tôi hiểu toàn bộ dữ liệu sẽ bị xoá vĩnh viễn và không khôi phục được.</span>
            </label>
            <label className="block text-sm">
              Mật khẩu
              <input
                type="password"
                className="mt-1 block w-full rounded-control bg-canvas px-2 py-1"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="delete-password"
                autoComplete="current-password"
              />
            </label>
            {deleteError && (
              <p role="alert" className="rounded-control bg-canvas px-3 py-2 text-sm text-caution" data-testid="delete-error">
                {deleteError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                className="rounded bg-amber-700 px-3 py-1.5 text-sm font-medium text-slate-100 disabled:opacity-40"
                data-testid="delete-submit"
                disabled={!understood || password.length === 0 || deleting}
                onClick={() => void doDelete()}
              >
                {deleting ? "Đang xoá…" : "Xoá vĩnh viễn"}
              </button>
              <button
                className="rounded bg-slate-700 px-3 py-1.5 text-sm"
                data-testid="delete-cancel"
                onClick={() => {
                  setConfirmOpen(false);
                  setUnderstood(false);
                  setPassword("");
                  setDeleteError(null);
                }}
              >
                Huỷ
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
