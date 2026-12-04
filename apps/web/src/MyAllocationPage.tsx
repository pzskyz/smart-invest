import { useEffect, useState } from "react";
import type { MyAllocationResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";
import { Card, Disclaimer, LinkButton, Notice, PageHeader } from "./ui";
import Allocation from "./allocation/Allocation";

// ── J5b — Trang #/my-allocation: "Phân bổ của TÔI" theo hồ sơ nhà đầu tư ──
// Mọi con số/nhãn RENDER TỪ GET /api/my-allocation (J2 template + J3 nghiêng GRI).
// Chỉ nói về LOẠI tài sản. Không tên sản phẩm, không lời khuyên giao dịch.

const FALLBACK_DISCLAIMER = "Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư.";

export default function MyAllocationPage() {
  const [data, setData] = useState<MyAllocationResponse | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openAll, setOpenAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    investorApi
      .myAllocation()
      .then((d) => {
        if (cancelled) return;
        if (d === null) setNoProfile(true);
        else setData(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <PageHeader title="Phân bổ của TÔI" />

      {loading && <p className="text-sm text-ink-muted">Đang tải…</p>}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}

      {noProfile && (
        <Card className="p-6" data-testid="allocation-no-profile">
          <p className="text-ink">Bạn chưa có hồ sơ nhà đầu tư, vì vậy chưa tính được phân bổ.</p>
          <LinkButton href="#/profile" variant="primary" className="mt-3">
            Làm bảng hỏi 10 câu
          </LinkButton>
        </Card>
      )}

      {data && <Allocation d={data} openAll={openAll} onToggleAll={() => setOpenAll((v) => !v)} />}

      <Disclaimer data-testid="allocation-disclaimer">
        {data?.disclaimer ?? FALLBACK_DISCLAIMER}
      </Disclaimer>
    </div>
  );
}
