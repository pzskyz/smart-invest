import { Card, Disclaimer, LinkButton } from "../ui";
import type { CommitResponse } from "./types";

export interface CommitResultProps {
  result: CommitResponse;
}

/**
 * Kết quả import (Bước 3 xong) — imported/skipped/lỗi dòng + link về Dashboard.
 * Tách từ ImportWizard.tsx ở si-ui-4 để file gọn.
 */
export default function CommitResult({ result }: CommitResultProps) {
  return (
    <Card className="p-4" data-testid="commit-result">
      <h2 className="text-lg font-semibold text-ink">Import hoàn tất</h2>
      <p className="mt-2 text-sm text-ink" data-testid="commit-summary">
        Imported: {result.imported} · Skipped: {result.skipped} · Lỗi dòng: {result.errorLines}
      </p>
      <Disclaimer className="mt-2">{result.disclaimer}</Disclaimer>
      <LinkButton href="#/dashboard" variant="primary" className="mt-3">
        → Xem Dashboard
      </LinkButton>
    </Card>
  );
}
