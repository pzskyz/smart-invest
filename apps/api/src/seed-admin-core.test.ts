import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seedAdmin } from "./seed-admin-core.js";

// B3-N34 — footgun fix seed-admin: bỏ default OLD_USER_ID hardcode; không có
// env → KHÔNG gán nhóm nào (không đụng bảng asset_group); có → cảnh báo khi
// admin đích đã có nhóm (đếm trước) nhưng vẫn gán như trước. Mock client
// (chỉ .query) — không cần DB thật.

type QueryLog = { sql: string; params: unknown[] };

function makeMockClient(handlers: {
  insertReturning?: unknown[];
  countGroups?: number;
  updateRowCount?: number | null;
}) {
  const log: QueryLog[] = [];
  return {
    log,
    async query(sql: string, params: unknown[] = []): Promise<{ rows: unknown[]; rowCount: number | null }> {
      log.push({ sql, params });
      if (sql.includes("INSERT INTO app_user")) {
        return {
          rows: handlers.insertReturning ?? [{ id: "new-admin-id" }],
          rowCount: handlers.insertReturning?.length ?? 1,
        };
      }
      if (sql.includes("SELECT id FROM app_user")) {
        return { rows: [{ id: "existing-admin-id" }], rowCount: 1 };
      }
      if (sql.includes("COUNT(*)")) {
        return { rows: [{ n: handlers.countGroups ?? 0 }], rowCount: 1 };
      }
      if (sql.includes("UPDATE asset_group")) {
        return { rows: [], rowCount: handlers.updateRowCount ?? 0 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

describe("seedAdmin (B3-N34 footgun fix)", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("không OLD_USER_ID → KHÔNG đụng bảng asset_group, assignedGroups null", async () => {
    const client = makeMockClient({});
    const res = await seedAdmin(client, { username: "admin2", password: "pw" });
    expect(res.assignedGroups).toBeNull();
    // chỉ INSERT/SELECT app_user — KHÔNG query nào chạm asset_group
    expect(client.log.some((q) => q.sql.includes("asset_group"))).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("KHÔNG có OLD_USER_ID"));
  });

  it("có OLD_USER_ID + admin chưa có nhóm → gán, không cảnh báo footgun", async () => {
    const client = makeMockClient({ countGroups: 0, updateRowCount: 3 });
    const res = await seedAdmin(client, {
      username: "admin2",
      password: "pw",
      oldUserId: "65804a08-9165-4d0a-a64a-920e1570493a",
    });
    expect(res.assignedGroups).toBe(3);
    const update = client.log.find((q) => q.sql.includes("UPDATE asset_group"));
    expect(update?.params).toEqual([
      "new-admin-id",
      "65804a08-9165-4d0a-a64a-920e1570493a",
    ]);
    // chưa có nhóm trước đó → không cảnh báo "đã có"
    expect(warnSpy).not.toHaveBeenCalledWith(expect.stringContaining("đã có"));
  });

  it("admin đích đã có nhóm → cảnh báo 'đã có N nhóm' nhưng VẪN gán", async () => {
    const client = makeMockClient({ countGroups: 5, updateRowCount: 2 });
    const res = await seedAdmin(client, {
      username: "admin2",
      password: "pw",
      oldUserId: "old-user-uuid",
    });
    expect(res.assignedGroups).toBe(2);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("đã có 5 nhóm"));
    expect(client.log.some((q) => q.sql.includes("UPDATE asset_group"))).toBe(true);
  });

  it("OLD_USER_ID toàn khoảng trắng → coi như không có, không gán", async () => {
    const client = makeMockClient({});
    const res = await seedAdmin(client, {
      username: "admin2",
      password: "pw",
      oldUserId: "   ",
    });
    expect(res.assignedGroups).toBeNull();
    expect(client.log.some((q) => q.sql.includes("asset_group"))).toBe(false);
  });
});
