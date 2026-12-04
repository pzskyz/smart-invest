import type { InvestorProfileResponse } from "@smart-invest/shared";
import type { InvestorQuestion } from "../investorProfileApi.js";

export default function ResultView(props: {
  profile: InvestorProfileResponse;
  qs: InvestorQuestion[];
  confirmingDelete: boolean;
  deleting: boolean;
  onEdit: () => void;
  onToggleTilt: () => void;
  onToggleContext: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const { profile, qs } = props;
  return (
    <section aria-label="Hồ sơ hiện tại" className="space-y-4">
      <div className="rounded-lg bg-panel text-ink p-6" data-testid="profile-result">
        <p className="text-sm text-ink-muted">Bậc hồ sơ theo tự đánh giá</p>
        <p className="mt-1 text-4xl font-bold text-ink" data-testid="profile-band">
          {profile.band.label}
        </p>
        <p className="mt-2 text-sm text-ink-muted">
          Tổng điểm <span className="font-semibold text-ink">{profile.score}</span> — nằm trong dải{" "}
          {profile.scoreRange.min}–{profile.scoreRange.max} của bậc này.
        </p>
        {profile.constraints.length > 0 && (
          <p className="mt-2 text-sm text-ink" data-testid="profile-constraints">
            Ràng buộc đã ghi nhận: {profile.constraints.join("; ")}
          </p>
        )}
        <p className="mt-3 text-sm">
          <a className="text-accent underline" href="#/my-allocation">
            Xem phân bổ của TÔI →
          </a>
        </p>
      </div>

      <div className="rounded-lg bg-panel text-ink p-4">
        <h2 className="mb-2 text-lg font-semibold">Điểm từng câu</h2>
        <table className="w-full text-sm" data-testid="score-table">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1">Câu hỏi</th>
              <th className="py-1">Bạn chọn</th>
              <th className="py-1 text-right">Điểm</th>
            </tr>
          </thead>
          <tbody>
            {qs.map((q) => {
              const opt = q.options.find((o) => o.id === profile.answers[q.id]);
              return (
                <tr key={q.id} className="border-t border-line">
                  <td className="py-1.5 pr-2 text-ink-muted">{q.short}</td>
                  <td className="py-1.5 pr-2">{opt?.label ?? "—"}</td>
                  <td className="py-1.5 text-right tabular-nums">{opt?.score ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-panel text-ink p-4">
        <div>
          <p className="font-medium">Nghiêng theo GRI</p>
          <p className="text-xs text-ink-muted">
            Khi bật, phân bổ của bạn được điều chỉnh theo mức rủi ro toàn cầu hiện tại (có lý do cho từng điều chỉnh).
          </p>
        </div>
        <button
          role="switch"
          aria-checked={profile.griTiltEnabled}
          aria-label="Nghiêng theo GRI"
          onClick={props.onToggleTilt}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            profile.griTiltEnabled ? "bg-accent-strong" : "bg-raised-hover"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-ink transition-all ${
              profile.griTiltEnabled ? "left-5" : "left-0.5"
            }`}
          />
        </button>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-panel text-ink p-4">
        <div>
          <p className="font-medium">Áp chỉ báo bối cảnh</p>
          <p className="text-xs text-ink-muted">
            Khi bật, VIX &gt; 25 / VN-Index dưới trung bình 200 phiên / USD-VND tăng &gt; 2% trong 6 tháng sẽ dịch tối đa 5 điểm % mỗi chỉ báo, luôn trong dải bậc của bạn.
          </p>
        </div>
        <button
          role="switch"
          aria-checked={profile.contextTiltEnabled ?? false}
          aria-label="Áp chỉ báo bối cảnh"
          onClick={props.onToggleContext}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            profile.contextTiltEnabled ? "bg-accent-strong" : "bg-raised-hover"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-ink transition-all ${
              profile.contextTiltEnabled ? "left-5" : "left-0.5"
            }`}
          />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="rounded bg-raised px-3 py-1.5 text-sm hover:bg-raised-hover" onClick={props.onEdit}>
          Sửa hồ sơ
        </button>
        {!props.confirmingDelete ? (
          <button
            className="rounded bg-caution-panel px-3 py-1.5 text-sm text-caution hover:bg-caution-panel"
            onClick={props.onAskDelete}
          >
            Xoá hồ sơ
          </button>
        ) : (
          <div
            role="alertdialog"
            aria-label="Xác nhận xoá hồ sơ"
            className="flex flex-wrap items-center gap-2 rounded border border-caution-line bg-caution-panel px-3 py-2 text-sm"
          >
            <span>Xoá hồ sơ và toàn bộ đáp án của bạn? Không thể hoàn tác.</span>
            <button
              className="rounded-control bg-accent-strong px-3 py-1 font-medium text-accent-ink disabled:opacity-40"
              disabled={props.deleting}
              onClick={props.onConfirmDelete}
            >
              {props.deleting ? "Đang xoá…" : "Xác nhận xoá"}
            </button>
            <button className="rounded bg-raised px-3 py-1" onClick={props.onCancelDelete}>
              Huỷ
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
