import {
  doublePrecision,
  integer,
  primaryKey,
  snakeCase,
  text,
} from "drizzle-orm/pg-core";
import { generateQrCode } from "../qr-code.ts";
import { floors } from "./campus.ts";
import { id, timestamps } from "./columns.ts";
import { nodes } from "./routing.ts";

// 場所の種類（実験室・トイレなど）。管理者が管理画面で足せる
export const placeTypes = snakeCase.table("place_types", {
  id: id(),
  name: text().notNull().unique(),
  icon: text().notNull(),
  ...timestamps(),
});

// 場所。屋外の場所は階を持たない（floorId が null）。lat・lng は地図にピンを立てる代表の位置
export const places = snakeCase.table("places", {
  id: id(),
  name: text().notNull(),
  placeTypeId: integer()
    .notNull()
    .references(() => placeTypes.id, { onDelete: "restrict" }),
  floorId: integer().references(() => floors.id, { onDelete: "restrict" }),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  roomNumber: text(),
  // 別名（学内での呼び方）。検索で使う
  aliases: text().array().notNull().default([]),
  description: text(),
  ...timestamps(),
});

// 担当（先生・職員）
export const staff = snakeCase.table("staff", {
  id: id(),
  name: text().notNull(),
  ...timestamps(),
});

// 場所と、入れる位置の点（扉の前など）の対応。1つの場所が複数の点を持てる
export const placeNodes = snakeCase.table(
  "place_nodes",
  {
    placeId: integer()
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    nodeId: integer()
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.placeId, t.nodeId] })],
);

// 場所と担当の対応。1人の担当が複数の場所を持てる
export const placeStaff = snakeCase.table(
  "place_staff",
  {
    placeId: integer()
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    staffId: integer()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.placeId, t.staffId] })],
);

// 目的地QRコード。URL /q/番号 の「番号」は場所のIDとは別に持ち、貼り替えずに目的地を付け替えられるようにする
export const qrCodes = snakeCase.table("qr_codes", {
  id: id(),
  code: text().notNull().unique().$defaultFn(generateQrCode),
  placeId: integer()
    .notNull()
    .references(() => places.id, { onDelete: "restrict" }),
  // 何に使うか（「オープンキャンパス 正門」など）
  memo: text(),
  ...timestamps(),
});
