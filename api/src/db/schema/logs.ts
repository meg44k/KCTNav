import { jsonb, pgEnum, snakeCase, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth.ts";
import { id } from "./columns.ts";

export const changeAction = pgEnum("change_action", [
  "create",
  "update",
  "delete",
]);

// 変更の記録。いつ・誰が・どの表のどの行を・前の値→後の値（JSON）
export const changeLogs = snakeCase.table("change_logs", {
  id: id(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  userId: text()
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  tableName: text().notNull(),
  // 行のID。主キーが2つの列の表（対応表）は「1:2」のように書く
  recordId: text().notNull(),
  action: changeAction().notNull(),
  before: jsonb(),
  after: jsonb(),
});
