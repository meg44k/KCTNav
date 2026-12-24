import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { listBuildings } from "./buildings.ts";
import type { Db } from "./db/client.ts";

export type { Building } from "./buildings.ts";

// DB は外から渡す（テストではテスト用DBや、つながらないDBを渡す）
// RPC で型を画面側に伝えるため、ルートはメソッドチェーンで定義する
export function createApp({ db }: { db: Db }) {
  return new Hono()
    .get("/api/health", async (c) => {
      try {
        await db.execute(sql`select 1`);
        return c.json({ status: "ok", db: "ok" } as const, 200);
      } catch {
        return c.json({ status: "error", db: "error" } as const, 503);
      }
    })
    .get("/api/buildings", async (c) => {
      try {
        return c.json({ buildings: await listBuildings(db) }, 200);
      } catch {
        return c.json({ status: "error", db: "error" } as const, 503);
      }
    });
}

export type AppType = ReturnType<typeof createApp>;
