import { useEffect, useState } from "react";
import { investorApi } from "./investorProfileApi.js";
import { Card } from "./ui";

// J5b — thẻ nhỏ trên Dashboard: bậc hồ sơ nhà đầu tư, hoặc CTA làm bảng hỏi.
// Lỗi/phản hồi lạ → ẩn thẻ (không phá Dashboard).
export default function InvestorProfileCard() {
  const [state, setState] = useState<"loading" | "none" | { band: string }>("loading");

  useEffect(() => {
    let cancelled = false;
    investorApi
      .getProfile()
      .then((p) => {
        if (cancelled) return;
        const label = p?.band?.label;
        setState(p === null ? "none" : typeof label === "string" ? { band: label } : "loading");
      })
      .catch(() => {
        // lỗi mạng/401 → ẩn thẻ
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "loading") return null;
  return (
    <Card className="p-4" data-testid="investor-profile-card">
      {state === "none" ? (
        <>
          <h2 className="text-lg font-semibold">Hồ sơ đầu tư của bạn</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Chưa có hồ sơ — trả lời 10 câu hỏi để xem phân bổ tham khảo.
          </p>
          <a href="#/profile" className="mt-2 inline-block text-sm text-accent underline">
            Làm bảng hỏi →
          </a>
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold">
            Hồ sơ đầu tư của bạn: <span className="text-ink">{state.band}</span>
          </h2>
          <p className="mt-2 flex gap-4 text-sm">
            <a href="#/my-allocation" className="text-accent underline">
              Phân bổ của TÔI →
            </a>
            <a href="#/profile" className="text-ink-muted underline">
              Xem / sửa hồ sơ
            </a>
          </p>
        </>
      )}
    </Card>
  );
}
