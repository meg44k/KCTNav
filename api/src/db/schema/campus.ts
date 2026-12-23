import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  foreignKey,
  integer,
  jsonb,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/pg-core";
import { id, timestamps } from "./columns.ts";

// GeoJSON の多角形（MapLibre にそのまま渡せる形）。緯度経度は [経度, 緯度] の順
export type Polygon = { type: "Polygon"; coordinates: number[][][] };

export const buildings = snakeCase.table("buildings", {
  id: id(),
  name: text().notNull(),
  ...timestamps(),
});

// 階ごとに床の高さを標高（m）で持つ。level は階の番号（1階なら 1）
export const floors = snakeCase.table(
  "floors",
  {
    id: id(),
    buildingId: integer()
      .notNull()
      .references(() => buildings.id, { onDelete: "restrict" }),
    level: integer().notNull(),
    elevationM: doublePrecision().notNull(),
    ...timestamps(),
  },
  (t) => [unique().on(t.buildingId, t.level)],
);

// 形の箱。上から見た輪郭を、一番下の階の床から屋根の高さまで押し出して描く
export const buildingBoxes = snakeCase.table(
  "building_boxes",
  {
    id: id(),
    buildingId: integer()
      .notNull()
      .references(() => buildings.id, { onDelete: "cascade" }),
    outline: jsonb().$type<Polygon>().notNull(),
    bottomLevel: integer().notNull(),
    topLevel: integer().notNull(),
    roofElevationM: doublePrecision().notNull(),
    ...timestamps(),
  },
  (t) => [
    check(
      "building_boxes_levels_order",
      sql`${t.bottomLevel} <= ${t.topLevel}`,
    ),
    // 一番下・一番上の階は、その建物に実際にある階でなければならない
    foreignKey({
      name: "building_boxes_bottom_level_fkey",
      columns: [t.buildingId, t.bottomLevel],
      foreignColumns: [floors.buildingId, floors.level],
    }),
    foreignKey({
      name: "building_boxes_top_level_fkey",
      columns: [t.buildingId, t.topLevel],
      foreignColumns: [floors.buildingId, floors.level],
    }),
  ],
);

// 渡り廊下の描く用。高さは、つながる2つの階の床の高さから決める（道順用は edges）
export const bridges = snakeCase.table(
  "bridges",
  {
    id: id(),
    fromFloorId: integer()
      .notNull()
      .references(() => floors.id, { onDelete: "restrict" }),
    toFloorId: integer()
      .notNull()
      .references(() => floors.id, { onDelete: "restrict" }),
    outline: jsonb().$type<Polygon>().notNull(),
    ...timestamps(),
  },
  (t) => [
    check("bridges_different_floors", sql`${t.fromFloorId} <> ${t.toFloorId}`),
  ],
);
