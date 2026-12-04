import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  DataTable,
  Disclaimer,
  Field,
  Input,
  LinkButton,
  LoadState,
  Notice,
  PageHeader,
  Section,
  Select,
  Skeleton,
  Stat,
  Tabs,
  Textarea,
} from "./index";

const ROWS = [
  { id: "a", name: "Tiền mặt", weight: 12.5, note: "—" },
  { id: "b", name: "Vàng", weight: 8.25, note: "▲ tăng" },
  { id: "c", name: "Tiết kiệm", weight: 4, note: "▼ giảm" },
];

/**
 * Trang demo bộ thành phần — CHỈ có ở bản dev (route `#/ui` chỉ được đăng ký
 * khi `import.meta.env.DEV`), nên không xuất hiện trong bản build.
 */
export default function UiDemoPage() {
  const [tab, setTab] = useState("a");
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <PageHeader
        title="Bộ UI dùng chung"
        description="Trang demo cho si-ui-0 — chỉ tồn tại ở bản dev."
        actions={<Badge tone="accent">dev only</Badge>}
      />

      <Section title="Nút & nhãn" description="Một màu nhấn duy nhất, trạng thái focus rõ.">
        <Card className="flex flex-wrap items-center gap-2 p-4">
          <Button variant="primary">Thao tác chính</Button>
          <Button variant="secondary">Thao tác phụ</Button>
          <Button variant="ghost">Trung tính</Button>
          <Button variant="secondary" size="sm">
            Nhỏ
          </Button>
          <Button variant="secondary" disabled>
            Vô hiệu
          </Button>
          <LinkButton href="#/dashboard" variant="secondary">
            Về Tổng quan
          </LinkButton>
          <Badge>Nhãn</Badge>
          <Badge tone="outline">Nhãn viền</Badge>
          <Badge tone="caution">Cảnh báo</Badge>
        </Card>
      </Section>

      <Section title="Thẻ số liệu" description="Màu trung tính; hướng thay đổi bằng mũi tên, không bằng đỏ/xanh.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label="Tổng tài sản" value="1.284.500.000 ₫" hint="Cập nhật hôm nay" />
          <Stat label="Tỷ trọng tiền mặt" value="12,5 %" delta={{ direction: "up", label: "+1,2 điểm" }} />
          <Stat label="Vàng" value="8,25 %" delta={{ direction: "down", label: "-0,4 điểm" }} />
        </div>
      </Section>

      <Section title="Bảng dữ liệu" description="Cuộn ngang trong khung; cột số căn phải, tabular-nums.">
        <DataTable
          caption="Phân bổ tài sản mẫu"
          rowKey={(r) => r.id}
          rows={ROWS}
          columns={[
            { key: "name", header: "Tài sản", render: (r) => r.name },
            { key: "weight", header: "Tỷ trọng", numeric: true, render: (r) => `${r.weight}%` },
            { key: "note", header: "Thay đổi", numeric: true, render: (r) => r.note },
          ]}
        />
      </Section>

      <Section title="Biểu mẫu" description="Nhãn gắn control; gợi ý và lỗi gắn qua aria-describedby.">
        <Card className="space-y-4 p-4">
          <Field label="Tên tài sản" htmlFor="demo-name" hint="Ví dụ: Tiền mặt / Tiết kiệm" error={err}>
            <Input
              id="demo-name"
              value={name}
              invalid={Boolean(err)}
              describedBy={err ? "demo-name-error" : "demo-name-hint"}
              onChange={(e) => {
                setName(e.target.value);
                setErr(null);
              }}
            />
          </Field>
          <Field label="Loại" htmlFor="demo-kind">
            <Select id="demo-kind" defaultValue="cash">
              <option value="cash">Tiền mặt / Tiết kiệm</option>
              <option value="gold">Vàng</option>
            </Select>
          </Field>
          <Field label="Ghi chú" htmlFor="demo-note">
            <Textarea id="demo-note" rows={3} />
          </Field>
          <Button
            variant="primary"
            onClick={() => setErr(name.trim() ? null : "Cần nhập tên tài sản.")}
          >
            Kiểm tra
          </Button>
        </Card>
      </Section>

      <Section title="Tab" description="Theo ARIA: tablist / tab / tabpanel.">
        <Card className="p-4">
          <Tabs
            label="Ví dụ tab"
            activeId={tab}
            onChange={setTab}
            items={[
              { id: "a", label: "Tab A", content: <p className="text-sm text-ink-muted">Nội dung tab A.</p> },
              { id: "b", label: "Tab B", content: <p className="text-sm text-ink-muted">Nội dung tab B.</p> },
            ]}
          />
        </Card>
      </Section>

      <Section title="Trạng thái" description="Đang tải / lỗi (có Thử lại) / rỗng — dùng chung một cách.">
        <div className="space-y-3">
          <Card className="p-4">
            <LoadState loading />
          </Card>
          <Card className="p-4">
            <LoadState error="Không tải được dữ liệu." onRetry={() => undefined} />
          </Card>
          <Card className="p-4">
            <LoadState empty emptyText="Chưa có tài sản nào." emptyAction={<Button variant="primary">Thêm tài sản</Button>} />
          </Card>
          <Card className="p-4">
            <Skeleton className="h-3 w-40" />
          </Card>
        </div>
      </Section>

      <Section title="Thông báo & miễn trừ">
        <div className="space-y-3">
          <Notice title="Ghi chú:" tone="info">
            Dữ liệu lấy từ hồ sơ nhà đầu tư của bạn.
          </Notice>
          <Notice title="Lưu ý:" tone="caution">
            Số liệu mô phỏng, chỉ mang tính tham khảo.
          </Notice>
          <Disclaimer>Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư.</Disclaimer>
        </div>
      </Section>
    </div>
  );
}
