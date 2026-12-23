import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, truncateAll } from "../../../test/db.ts";
import { user } from "./auth.ts";
import { changeLogs } from "./logs.ts";
import {
  placeNodes,
  placeStaff,
  places,
  placeTypes,
  qrCodes,
  staff,
} from "./places.ts";
import { nodes } from "./routing.ts";

const db = createTestDb();
afterAll(() => db.$client.end());
beforeEach(() => truncateAll(db));

async function placeWithType() {
  const [type] = await db
    .insert(placeTypes)
    .values({ name: "実験室", icon: "flask" })
    .returning();
  const [place] = await db
    .insert(places)
    .values({
      name: "電気電子実験室",
      placeTypeId: type.id,
      lat: 33.816,
      lng: 130.872,
    })
    .returning();
  return { type, place };
}

describe("場所と種類", () => {
  it("場所を作れ、別名は既定で空", async () => {
    const { place } = await placeWithType();
    expect(place.aliases).toEqual([]);
    expect(place.floorId).toBeNull();
  });

  it("無い種類の場所は作れない", async () => {
    await expect(
      db
        .insert(places)
        .values({ name: "x", placeTypeId: 999, lat: 33.8, lng: 130.8 }),
    ).rejects.toThrow();
  });

  it("同じ名前の種類は2つ作れない", async () => {
    await placeWithType();
    await expect(
      db.insert(placeTypes).values({ name: "実験室", icon: "flask" }),
    ).rejects.toThrow();
  });
});

describe("目的地QRコード", () => {
  it("場所だけ入れると番号が自動で入る", async () => {
    const { place } = await placeWithType();
    const [qr] = await db
      .insert(qrCodes)
      .values({ placeId: place.id })
      .returning();
    expect(qr.code).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/);
  });

  it("同じ番号は2つ作れない", async () => {
    const { place } = await placeWithType();
    await db.insert(qrCodes).values({ placeId: place.id, code: "abcd2345" });
    await expect(
      db.insert(qrCodes).values({ placeId: place.id, code: "abcd2345" }),
    ).rejects.toThrow();
  });

  it("QRコードが付いている場所は消せない", async () => {
    const { place } = await placeWithType();
    await db.insert(qrCodes).values({ placeId: place.id });
    await expect(
      db.delete(places).where(eq(places.id, place.id)),
    ).rejects.toThrow();
  });
});

describe("対応表", () => {
  it("場所を消すと、点・担当との対応も消える", async () => {
    const { place } = await placeWithType();
    const [node] = await db
      .insert(nodes)
      .values({ lat: 33.816, lng: 130.872 })
      .returning();
    const [person] = await db
      .insert(staff)
      .values({ name: "担当A" })
      .returning();
    await db.insert(placeNodes).values({ placeId: place.id, nodeId: node.id });
    await db
      .insert(placeStaff)
      .values({ placeId: place.id, staffId: person.id });
    await db.delete(places).where(eq(places.id, place.id));
    expect(await db.select().from(placeNodes)).toHaveLength(0);
    expect(await db.select().from(placeStaff)).toHaveLength(0);
  });
});

describe("変更の記録", () => {
  it("誰が何を作ったかを記録でき、後の値の JSON がそのまま返る", async () => {
    await db
      .insert(user)
      .values({ id: "u1", name: "編集者", email: "editor@example.com" });
    const after = { name: "電気電子実験室", aliases: ["電電実験室"] };
    const [log] = await db
      .insert(changeLogs)
      .values({
        userId: "u1",
        tableName: "places",
        recordId: "1",
        action: "create",
        after,
      })
      .returning();
    expect(log.before).toBeNull();
    expect(log.after).toEqual(after);
  });
});
