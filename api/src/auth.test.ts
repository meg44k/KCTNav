import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, truncateAll } from "../test/db.ts";
import { createAuth } from "./auth.ts";

describe("Better Auth の設定", () => {
  const db = createTestDb();
  afterAll(() => db.$client.end());
  beforeEach(() => truncateAll(db));

  it("アカウントの表に書き込み、読み出せる", async () => {
    const { adapter } = await createAuth(db).$context;
    await adapter.create({
      model: "user",
      data: { id: "u1", name: "編集者", email: "editor@example.com" },
      forceAllowId: true,
    });
    const found = await adapter.findOne<{ email: string; role: string | null }>(
      {
        model: "user",
        where: [{ field: "id", value: "u1" }],
      },
    );
    expect(found?.email).toBe("editor@example.com");
  });
});
