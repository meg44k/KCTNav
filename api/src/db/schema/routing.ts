import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  integer,
  pgEnum,
  snakeCase,
} from "drizzle-orm/pg-core";
import { floors } from "./campus.ts";
import { id, timestamps } from "./columns.ts";

// 点の種類。出入口は屋外の通路と建物の中の廊下の両方とつながる点
export const nodeKind = pgEnum("node_kind", ["normal", "entrance"]);

// 線の種類: 廊下・階段・エレベーター・スロープ・屋外の通路・渡り廊下
export const edgeKind = pgEnum("edge_kind", [
  "corridor",
  "stairs",
  "elevator",
  "slope",
  "outdoor",
  "bridge",
]);

// 道順の点。屋外の点は階を持たない（floorId が null）
export const nodes = snakeCase.table("nodes", {
  id: id(),
  kind: nodeKind().notNull().default("normal"),
  floorId: integer().references(() => floors.id, { onDelete: "restrict" }),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  ...timestamps(),
});

// 歩いて通れる点どうしのつながり。どちら向きにも通れるものとして扱う
export const edges = snakeCase.table(
  "edges",
  {
    id: id(),
    fromNodeId: integer()
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    toNodeId: integer()
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    kind: edgeKind().notNull().default("corridor"),
    hasStep: boolean().notNull().default(false),
    ...timestamps(),
  },
  (t) => [
    check("edges_different_nodes", sql`${t.fromNodeId} <> ${t.toNodeId}`),
  ],
);
