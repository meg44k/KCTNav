import { asc } from "drizzle-orm";
import type { Db } from "./db/client.ts";
import {
  buildingBoxes,
  buildings,
  floors,
  type Polygon,
} from "./db/schema/campus.ts";

// API が返す建物の形。DB の構造に合わせ、地図用の変換はフロントエンドで行う
export type Building = {
  id: number;
  name: string;
  floors: { level: number; elevationM: number }[];
  boxes: {
    outline: Polygon;
    bottomLevel: number;
    topLevel: number;
    roofElevationM: number;
  }[];
};

// 3つの表を並べて読み、建物ごとにまとめる（リレーションの定義を足さずに済む）
export async function listBuildings(db: Db): Promise<Building[]> {
  const [buildingRows, floorRows, boxRows] = await Promise.all([
    db
      .select({ id: buildings.id, name: buildings.name })
      .from(buildings)
      .orderBy(asc(buildings.id)),
    db
      .select({
        buildingId: floors.buildingId,
        level: floors.level,
        elevationM: floors.elevationM,
      })
      .from(floors)
      .orderBy(asc(floors.buildingId), asc(floors.level)),
    db
      .select({
        buildingId: buildingBoxes.buildingId,
        outline: buildingBoxes.outline,
        bottomLevel: buildingBoxes.bottomLevel,
        topLevel: buildingBoxes.topLevel,
        roofElevationM: buildingBoxes.roofElevationM,
      })
      .from(buildingBoxes)
      .orderBy(asc(buildingBoxes.id)),
  ]);

  const byId = new Map<number, Building>(
    buildingRows.map((b) => [b.id, { ...b, floors: [], boxes: [] }]),
  );
  for (const { buildingId, ...floor } of floorRows) {
    byId.get(buildingId)?.floors.push(floor);
  }
  for (const { buildingId, ...box } of boxRows) {
    byId.get(buildingId)?.boxes.push(box);
  }
  return [...byId.values()];
}
