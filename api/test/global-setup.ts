import pg from "pg";
import { runMigrations } from "../src/db/migrate.ts";
import { getDatabaseUrl } from "../src/db/url.ts";

export const TEST_DATABASE = "kctnav_test";

// テストのたびにテスト用DBを空から作り直し、マイグレーションを反映する
export async function setup() {
  const client = new pg.Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${TEST_DATABASE}`);
  } finally {
    await client.end();
  }
  await runMigrations(getDatabaseUrl({ database: TEST_DATABASE }));
}
