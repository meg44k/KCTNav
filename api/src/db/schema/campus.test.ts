import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, truncateAll } from "../../../test/db.ts";
import {
  bridges,
  buildingBoxes,
  buildings,
  floors,
  type Polygon,
} from "./campus.ts";

const db = createTestDb();
afterAll(() => db.$client.end());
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

async function buildingWithTwoFloors() {
  const [building] = await db
    .insert(buildings)
    .values({ name: "1号館" })
    .returning();
  const [floor1, floor2] = await db
    .insert(floors)
    .values([
      { buildingId: building.id, level: 1, elevationM: 45.0 },
      { buildingId: building.id, level: 2, elevationM: 48.5 },
    ])
    .returning();
  return { building, floor1, floor2 };
}

describe("建物・階", () => {
  it("建物に階を入れられる", async () => {
    const { building } = await buildingWithTwoFloors();
    const rows = await db
      .select()
      .from(floors)
      .where(eq(floors.buildingId, building.id));
    expect(rows.map((r) => [r.level, r.elevationM])).toEqual([
      [1, 45.0],
      [2, 48.5],
    ]);
  });

  it("同じ建物に同じ階は2つ作れない", async () => {
    const { building } = await buildingWithTwoFloors();
    await expect(
      db
        .insert(floors)
        .values({ buildingId: building.id, level: 1, elevationM: 45 }),
    ).rejects.toThrow();
  });

  it("階が残っている建物は消せない", async () => {
    const { building } = await buildingWithTwoFloors();
    await expect(
      db.delete(buildings).where(eq(buildings.id, building.id)),
    ).rejects.toThrow();
  });
});

describe("箱", () => {
  it("輪郭と階の範囲を持つ箱を入れられ、輪郭はそのまま返る", async () => {
    const { building } = await buildingWithTwoFloors();
    await db.insert(buildingBoxes).values({
      buildingId: building.id,
      outline: square,
      bottomLevel: 1,
      topLevel: 2,
      roofElevationM: 52.0,
    });
    const [box] = await db.select().from(buildingBoxes);
    expect(box.outline).toEqual(square);
  });

  it("無い階を一番上の階にした箱は入れられない", async () => {
    const { building } = await buildingWithTwoFloors();
    await expect(
      db.insert(buildingBoxes).values({
        buildingId: building.id,
        outline: square,
        bottomLevel: 1,
        topLevel: 3,
        roofElevationM: 52.0,
      }),
    ).rejects.toThrow();
  });

  it("無い階を一番下の階にした箱は入れられない", async () => {
    const { building } = await buildingWithTwoFloors();
    await expect(
      db.insert(buildingBoxes).values({
        buildingId: building.id,
        outline: square,
        bottomLevel: 0,
        topLevel: 2,
        roofElevationM: 52.0,
      }),
    ).rejects.toThrow();
  });

  it("一番下の階が一番上の階より上の箱は入れられない", async () => {
    const { building } = await buildingWithTwoFloors();
    await expect(
      db.insert(buildingBoxes).values({
        buildingId: building.id,
        outline: square,
        bottomLevel: 2,
        topLevel: 1,
        roofElevationM: 52.0,
      }),
    ).rejects.toThrow();
  });
});

describe("渡り廊下（描く用）", () => {
  it("同じ階どうしをつなぐ渡り廊下は入れられない", async () => {
    const { floor1 } = await buildingWithTwoFloors();
    await expect(
      db.insert(bridges).values({
        fromFloorId: floor1.id,
        toFloorId: floor1.id,
        outline: square,
      }),
    ).rejects.toThrow();
  });

  it("別の階どうしをつなぐ渡り廊下は入れられる", async () => {
    const { floor1, floor2 } = await buildingWithTwoFloors();
    await db.insert(bridges).values({
      fromFloorId: floor1.id,
      toFloorId: floor2.id,
      outline: square,
    });
    expect(await db.select().from(bridges)).toHaveLength(1);
  });
});
