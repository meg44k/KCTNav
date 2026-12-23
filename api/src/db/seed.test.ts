import { readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, truncateAll } from "../../test/db.ts";
import { buildingBoxes, buildings, floors } from "./schema/campus.ts";
import { buildCampusSeed, type CampusGeoJson, seedCampus } from "./seed.ts";

const geojson: CampusGeoJson = JSON.parse(
  readFileSync(new URL("./seed-data/campus.geojson", import.meta.url), "utf8"),
);

describe("buildCampusSeed", () => {
  const seed = buildCampusSeed(geojson);
  const byName = (name: string) => {
    const building = seed.buildings.find((b) => b.name === name);
    if (!building) throw new Error(`${name} が無い`);
    return building;
  };

  it("建物23・箱26・階49にまとめる（2階から浮いた箱は入れない）", () => {
    expect(seed.buildings).toHaveLength(23);
    expect(seed.buildings.flatMap((b) => b.boxes)).toHaveLength(26);
    expect(seed.buildings.flatMap((b) => b.floors)).toHaveLength(49);
  });

  it("名前の無い建物は「名前未確認1」〜「名前未確認11」にする", () => {
    const names = seed.buildings.map((b) => b.name);
    expect(names).toContain("名前未確認1");
    expect(names).toContain("名前未確認11");
    expect(names).not.toContain("名前未確認12");
  });

  it("名前を domain.md の書き方にそろえる", () => {
    const names = seed.buildings.map((b) => b.name);
    expect(names).toContain("1号館");
    expect(names).not.toContain("１号館");
    expect(names).toContain("ものづくりセンター（第1工場）");
    expect(names).toContain("体育館");
  });

  it("8号館は箱が3つ、階は1〜3", () => {
    const building = byName("8号館");
    expect(building.boxes).toHaveLength(3);
    expect(building.floors.map((f) => f.level)).toEqual([1, 2, 3]);
  });

  it("1号館の床の高さは地盤の高さから3.5mずつ上がる", () => {
    const building = byName("1号館");
    expect(building.floors.map((f) => f.level)).toEqual([1, 2, 3, 4]);
    expect(building.floors[0].elevationM).toBeCloseTo(45.01, 2);
    for (let i = 1; i < building.floors.length; i++) {
      expect(
        building.floors[i].elevationM - building.floors[i - 1].elevationM,
      ).toBeCloseTo(3.5, 6);
    }
  });

  it("屋根の高さは PLATEAU の屋根の標高を使う", () => {
    expect(byName("4号館").boxes[0].roofElevationM).toBeCloseTo(67.4, 1);
  });
});

describe("seedCampus", () => {
  const db = createTestDb();
  afterAll(() => db.$client.end());
  beforeEach(() => truncateAll(db));

  const counts = async () => ({
    buildings: (await db.select().from(buildings)).length,
    boxes: (await db.select().from(buildingBoxes)).length,
    floors: (await db.select().from(floors)).length,
  });

  it("空なら全部入れ、2回目は何もしない", async () => {
    expect(await seedCampus(db)).toEqual({ inserted: true });
    expect(await counts()).toEqual({ buildings: 23, boxes: 26, floors: 49 });
    expect(await seedCampus(db)).toEqual({ inserted: false });
    expect(await counts()).toEqual({ buildings: 23, boxes: 26, floors: 49 });
  });

  it("建物が1つでもあれば何も足さない", async () => {
    await db.insert(buildings).values({ name: "直した建物" });
    expect(await seedCampus(db)).toEqual({ inserted: false });
    expect(await counts()).toEqual({ buildings: 1, boxes: 0, floors: 0 });
  });
});
