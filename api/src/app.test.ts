import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../test/db.ts";
import { createApp } from "./app.ts";
import { createDb } from "./db/client.ts";

describe("GET /api/health", () => {
  const db = createTestDb();
  // ポート1には何も無いので、つながらない
  const downDb = createDb("postgres://kctnav:kctnav@127.0.0.1:1/kctnav");
  afterAll(async () => {
    await db.$client.end();
    await downDb.$client.end();
  });

  it("DB につながれば 200 と status: ok を返す", async () => {
    const res = await createApp({ db }).request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", db: "ok" });
  });

  it("DB につながらなければ 503 を返す", async () => {
    const res = await createApp({ db: downDb }).request("/api/health");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "error", db: "error" });
  });
});
