import { sql } from "drizzle-orm";
import { createDb, type Db } from "../src/db/client.ts";
import { getDatabaseUrl } from "../src/db/url.ts";
import { TEST_DATABASE } from "./global-setup.ts";

export function createTestDb() {
  return createDb(getDatabaseUrl({ database: TEST_DATABASE }));
}

// public の表をすべて空にし、連番も1に戻す（マイグレーションの記録は drizzle スキーマにあるので消えない）
export async function truncateAll(db: Db) {
  const result = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  );
  const tables = result.rows.map((r) => `"${r.tablename}"`);
  if (tables.length === 0) return;
  await db.execute(
    sql.raw(`TRUNCATE ${tables.join(", ")} RESTART IDENTITY CASCADE`),
  );
}
