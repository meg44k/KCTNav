import { readFileSync } from "node:fs";
import { createDb, type Db } from "./client.ts";
import {
  buildingBoxes,
  buildings,
  floors,
  type Polygon,
} from "./schema/campus.ts";
import { getDatabaseUrl } from "./url.ts";

// campus.geojson（KCTFestNav が PLATEAU から作ったもの）の、使う項目だけの型
export type CampusGeoJson = {
  features: {
    geometry: Polygon;
    properties: {
      buildingId: string;
      buildingName: string | null;
      storeys: number | null;
      storeysManual: number | null;
      baseFloor: number | null;
      groundZ: number;
      topZ: number;
    };
  }[];
};

export type CampusSeed = {
  buildings: {
    name: string;
    floors: { level: number; elevationM: number }[];
    boxes: {
      outline: Polygon;
      bottomLevel: number;
      topLevel: number;
      roofElevationM: number;
    }[];
  }[];
};

// 1階分の高さの仮の値（図面や現地調査で分かったら、階ごとに直す）
const FLOOR_HEIGHT_M = 3.5;

// ファイルの名前を docs/domain.md の書き方にそろえる
const NAME_FIXES: Record<string, string> = {
  "１号館": "1号館",
  "ものづくりセンター(第1工場)": "ものづくりセンター（第1工場）",
  "体育館(ステージイベント)": "体育館",
};

export function buildCampusSeed(geojson: CampusGeoJson): CampusSeed {
  // 建物ごとに箱をまとめる（Map はファイルの順を保つ）
  const groups = new Map<string, CampusGeoJson["features"]>();
  for (const feature of geojson.features) {
    // 2階から浮いた箱（渡り廊下らしいもの）は、どの建物をつなぐか分からないので入れない
    if (feature.properties.baseFloor !== null) continue;
    const list = groups.get(feature.properties.buildingId) ?? [];
    list.push(feature);
    groups.set(feature.properties.buildingId, list);
  }

  let unnamed = 0;
  return {
    buildings: [...groups.values()].map((features) => {
      const fileName = features.find((f) => f.properties.buildingName)
        ?.properties.buildingName;
      const name = fileName
        ? (NAME_FIXES[fileName] ?? fileName)
        : `名前未確認${++unnamed}`;

      const boxes = features.map((f) => ({
        outline: f.geometry,
        bottomLevel: 1,
        topLevel: f.properties.storeysManual ?? f.properties.storeys ?? 1,
        roofElevationM: f.properties.topZ,
      }));

      // 床の高さ = 地盤の高さ（箱の一番低い値）＋ 3.5m ×（階 − 1）
      const groundM = Math.min(...features.map((f) => f.properties.groundZ));
      const topLevel = Math.max(...boxes.map((b) => b.topLevel));
      const levels = Array.from({ length: topLevel }, (_, i) => i + 1);

      return {
        name,
        floors: levels.map((level) => ({
          level,
          elevationM: groundM + FLOOR_HEIGHT_M * (level - 1),
        })),
        boxes,
      };
    }),
  };
}

export function readCampusGeoJson(): CampusGeoJson {
  const file = new URL("./seed-data/campus.geojson", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8"));
}

// 建物の表が空のときだけ入れる（管理画面で直したデータを上書きしない）
export async function seedCampus(db: Db) {
  const seed = buildCampusSeed(readCampusGeoJson());
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: buildings.id })
      .from(buildings)
      .limit(1);
    if (existing.length > 0) return { inserted: false };

    for (const building of seed.buildings) {
      const [row] = await tx
        .insert(buildings)
        .values({ name: building.name })
        .returning({ id: buildings.id });
      await tx
        .insert(floors)
        .values(building.floors.map((f) => ({ ...f, buildingId: row.id })));
      await tx
        .insert(buildingBoxes)
        .values(building.boxes.map((b) => ({ ...b, buildingId: row.id })));
    }
    return { inserted: true };
  });
}

if (import.meta.main) {
  const db = createDb(getDatabaseUrl());
  try {
    const { inserted } = await seedCampus(db);
    const count = buildCampusSeed(readCampusGeoJson()).buildings.length;
    console.log(
      inserted
        ? `建物の初期データを入れました（建物${count}）`
        : "建物のデータがあるので初期データは入れません",
    );
  } finally {
    await db.$client.end();
  }
}
