import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, truncateAll } from "../test/db.ts";
import { createApp } from "./app.ts";
import { listBuildings } from "./buildings.ts";
import { createDb } from "./db/client.ts";
import {
  buildingBoxes,
  buildings,
  floors,
  type Polygon,
} from "./db/schema/campus.ts";

const db = createTestDb();
// ポート1には何も無いので、つながらない
const downDb = createDb("postgres://kctnav:kctnav@127.0.0.1:1/kctnav");
afterAll(async () => {
  await db.$client.end();
  await downDb.$client.end();
});
beforeEach(() => truncateAll(db));

const square: Polygon = {
  type: "Polygon",
  coordinates: [
    [
      [130.872, 33.816],
      [130.873, 33.816],
      [130.873, 33.817],
      [130.872, 33.816],
    ],
  ],
};

describe("listBuildings", () => {
  it("建物・階・箱をネストして返す", async () => {
    // id の順と階の順が、入れた順と違っても並べて返すことを確かめる
    const [a] = await db
      .insert(buildings)
      .values({ name: "1号館" })
      .returning();
    const [b] = await db
      .insert(buildings)
      .values({ name: "2号館" })
      .returning();
    await db.insert(floors).values([
      { buildingId: b.id, level: 1, elevationM: 46 },
      { buildingId: a.id, level: 3, elevationM: 52 },
      { buildingId: a.id, level: 1, elevationM: 45 },
      { buildingId: a.id, level: 2, elevationM: 48.5 },
    ]);
    await db.insert(buildingBoxes).values([
      {
        buildingId: a.id,
        outline: square,
        bottomLevel: 1,
        topLevel: 3,
        roofElevationM: 55.5,
      },
      {
        buildingId: a.id,
        outline: square,
        bottomLevel: 1,
        topLevel: 2,
        roofElevationM: 52,
      },
    ]);

    expect(await listBuildings(db)).toEqual([
      {
        id: a.id,
        name: "1号館",
        floors: [
          { level: 1, elevationM: 45 },
          { level: 2, elevationM: 48.5 },
          { level: 3, elevationM: 52 },
        ],
        boxes: [
          {
            outline: square,
            bottomLevel: 1,
            topLevel: 3,
            roofElevationM: 55.5,
          },
          { outline: square, bottomLevel: 1, topLevel: 2, roofElevationM: 52 },
        ],
      },
      {
        id: b.id,
        name: "2号館",
        floors: [{ level: 1, elevationM: 46 }],
        boxes: [],
      },
    ]);
  });

  it("建物が無ければ空配列", async () => {
    expect(await listBuildings(db)).toEqual([]);
  });
});

describe("GET /api/buildings", () => {
  it("200 と { buildings } を返す", async () => {
    await db.insert(buildings).values({ name: "体育館" });
    const res = await createApp({ db }).request("/api/buildings");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      buildings: [{ id: 1, name: "体育館", floors: [], boxes: [] }],
    });
  });

  it("DB につながらなければ 503", async () => {
    const res = await createApp({ db: downDb }).request("/api/buildings");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "error", db: "error" });
  });
});
