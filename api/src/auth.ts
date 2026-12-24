import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { createDb, type Db } from "./db/client.ts";
import * as schema from "./db/schema/index.ts";
import { getDatabaseUrl } from "./db/url.ts";

// Better Auth の設定。今はアカウントの表を作るためだけに使う（ログインの方法はまだ決めていないので、1つも有効にしない）
// 表の定義（db/schema/auth.ts）は、この設定から Better Auth の CLI で作る
export function createAuth(db: Db) {
  return betterAuth({
    // Drizzle 1.0 では接続（db）が表の定義を持たないので、adapter に直接渡す
    database: drizzleAdapter(db, { provider: "pg", schema }),
    plugins: [
      // アカウントに役割を持たせる。管理者は admin、編集者は editor（新しいアカウントは editor）
      admin({ defaultRole: "editor", adminRoles: ["admin"] }),
    ],
  });
}

// Better Auth の CLI が読む設定（CLI は `auth` という名前を探す）
export const auth = createAuth(createDb(getDatabaseUrl()));
