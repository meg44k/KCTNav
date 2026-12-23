import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./client.ts";
import { getDatabaseUrl } from "./url.ts";

const migrationsFolder = fileURLToPath(
  new URL("../../drizzle", import.meta.url),
);

// api/drizzle/ の SQL ファイルのうち、まだ反映していないものを順に反映する
export async function runMigrations(url: string) {
  const db = createDb(url);
  try {
    await migrate(db, { migrationsFolder });
  } finally {
    await db.$client.end();
  }
}

if (import.meta.main) {
  await runMigrations(getDatabaseUrl());
  console.log("マイグレーションを反映しました");
}
