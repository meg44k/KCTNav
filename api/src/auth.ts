import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { createDb } from "./db/client.ts";
import { getDatabaseUrl } from "./db/url.ts";

// Better Auth の設定。今はアカウントの表を作るためだけに使う（ログインの方法はまだ決めていないので、1つも有効にしない）
// 表の定義（db/schema/auth.ts）は、この設定から Better Auth の CLI で作る
export const auth = betterAuth({
  database: drizzleAdapter(createDb(getDatabaseUrl()), { provider: "pg" }),
  plugins: [
    // アカウントに役割を持たせる。管理者は admin、編集者は editor（新しいアカウントは editor）
    admin({ defaultRole: "editor", adminRoles: ["admin"] }),
  ],
});
