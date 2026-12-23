import { integer, timestamp } from "drizzle-orm/pg-core";

// 連番のID（PostgreSQL の identity 列）
export const id = () => integer().primaryKey().generatedAlwaysAsIdentity();

// 作った時刻・直した時刻。直した時刻は Drizzle で更新するたびに今にする
export const timestamps = () => ({
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
