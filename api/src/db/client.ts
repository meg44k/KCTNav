import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

export function createDb(url: string) {
  return drizzle({ client: new Pool({ connectionString: url }) });
}

export type Db = ReturnType<typeof createDb>;
