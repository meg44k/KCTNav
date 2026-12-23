import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, truncateAll } from "../../../test/db.ts";
import { buildings, floors } from "./campus.ts";
import { edges, nodes } from "./routing.ts";

const db = createTestDb();
afterAll(() => db.$client.end());
beforeEach(() => truncateAll(db));

async function indoorFloor() {
  const [building] = await db
    .insert(buildings)
    .values({ name: "1号館" })
    .returning();
  const [floor] = await db
    .insert(floors)
    .values({ buildingId: building.id, level: 1, elevationM: 45 })
    .returning();
  return floor;
}

async function twoNodes() {
  const floor = await indoorFloor();
  const [outdoor, indoor] = await db
    .insert(nodes)
    .values([
      { lat: 33.816, lng: 130.872 },
      { floorId: floor.id, lat: 33.8161, lng: 130.8721 },
    ])
    .returning();
  return { outdoor, indoor };
}

describe("点", () => {
  it("屋外の点（階なし）と屋内の点を作れ、種類は既定で normal", async () => {
    const { outdoor, indoor } = await twoNodes();
    expect(outdoor.floorId).toBeNull();
    expect(indoor.floorId).not.toBeNull();
    expect(outdoor.kind).toBe("normal");
  });
});

describe("線", () => {
  it("種類は既定で corridor、段差は既定で無し", async () => {
    const { outdoor, indoor } = await twoNodes();
    const [edge] = await db
      .insert(edges)
      .values({ fromNodeId: outdoor.id, toNodeId: indoor.id })
      .returning();
    expect(edge.kind).toBe("corridor");
    expect(edge.hasStep).toBe(false);
  });

  it("同じ点どうしをつなぐ線は作れない", async () => {
    const { outdoor } = await twoNodes();
    await expect(
      db.insert(edges).values({ fromNodeId: outdoor.id, toNodeId: outdoor.id }),
    ).rejects.toThrow();
  });

  it("点を消すと、その点につながる線も消える", async () => {
    const { outdoor, indoor } = await twoNodes();
    await db
      .insert(edges)
      .values({ fromNodeId: outdoor.id, toNodeId: indoor.id });
    await db.delete(nodes).where(eq(nodes.id, outdoor.id));
    expect(await db.select().from(edges)).toHaveLength(0);
  });
});
