import type { Building } from "api";
import { describe, expect, it } from "vitest";
import {
  campusBounds,
  labelPosition,
  lowestElevationM,
  toExtrusionFeatures,
  toFootprintFeatures,
} from "./features.ts";

const outline = {
  type: "Polygon" as const,
  coordinates: [
    [
      [130.0, 33.0],
      [130.2, 33.0],
      [130.2, 33.4],
      [130.0, 33.4],
      [130.0, 33.0],
    ],
  ],
};

// 床 10m・13.5m・17m、屋根 20m の3階建て
function threeStorey(roofElevationM = 20): Building {
  return {
    id: 1,
    name: "1号館",
    floors: [
      { level: 1, elevationM: 10 },
      { level: 2, elevationM: 13.5 },
      { level: 3, elevationM: 17 },
    ],
    boxes: [{ outline, bottomLevel: 1, topLevel: 3, roofElevationM }],
  };
}

function propsOf(b: Building, originM: number) {
  return toExtrusionFeatures([b], originM).features.map((f) => f.properties);
}

describe("toExtrusionFeatures", () => {
  it("箱を階ごとの Feature に分ける", () => {
    const fc = toExtrusionFeatures([threeStorey()], 10);
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features[0].geometry).toEqual(outline);
    expect(fc.features.map((f) => f.properties)).toEqual([
      { buildingId: 1, name: "1号館", level: 1, base: 0, height: 3.5 },
      { buildingId: 1, name: "1号館", level: 2, base: 3.5, height: 7 },
      { buildingId: 1, name: "1号館", level: 3, base: 7, height: 10 },
    ]);
  });

  it("抜けている階は描かず、下の階を次の階の床まで伸ばす", () => {
    const b = threeStorey();
    b.floors = b.floors.filter((f) => f.level !== 2);
    expect(propsOf(b, 10)).toEqual([
      { buildingId: 1, name: "1号館", level: 1, base: 0, height: 7 },
      { buildingId: 1, name: "1号館", level: 3, base: 7, height: 10 },
    ]);
  });

  it("屋根が一番上の階の床より低ければ height は base と同じ", () => {
    const top = propsOf(threeStorey(15), 10).at(-1);
    expect(top).toMatchObject({ level: 3, base: 7, height: 7 });
  });

  it("建物が無ければ空の FeatureCollection", () => {
    expect(toExtrusionFeatures([], 0)).toEqual({
      type: "FeatureCollection",
      features: [],
    });
  });
});

describe("lowestElevationM", () => {
  it("全建物の床の一番低い標高を返す", () => {
    const other: Building = {
      id: 2,
      name: "2号館",
      floors: [
        { level: 1, elevationM: 46 },
        { level: 2, elevationM: 49.5 },
      ],
      boxes: [],
    };
    const low: Building = {
      ...threeStorey(),
      floors: [{ level: 1, elevationM: 44.5 }],
    };
    expect(lowestElevationM([other, low])).toBe(44.5);
  });

  it("床が無ければ 0", () => {
    expect(lowestElevationM([])).toBe(0);
  });
});

describe("toFootprintFeatures", () => {
  it("2D 用は箱ごとに1つ", () => {
    const b = threeStorey();
    b.boxes.push({ outline, bottomLevel: 1, topLevel: 2, roofElevationM: 17 });
    const fc = toFootprintFeatures([b]);
    expect(fc.features).toHaveLength(2);
    expect(fc.features[0]).toEqual({
      type: "Feature",
      geometry: outline,
      properties: { buildingId: 1, name: "1号館" },
    });
  });

  it("建物が無ければ空の FeatureCollection", () => {
    expect(toFootprintFeatures([]).features).toEqual([]);
  });
});

describe("labelPosition", () => {
  it("ラベルの位置は頂点の平均（閉じる点は数えない）", () => {
    const [lng, lat] = labelPosition(threeStorey()) ?? [];
    expect(lng).toBeCloseTo(130.1);
    expect(lat).toBeCloseTo(33.2);
  });

  it("箱が無ければ null", () => {
    expect(labelPosition({ ...threeStorey(), boxes: [] })).toBeNull();
  });
});

describe("campusBounds", () => {
  it("範囲は全頂点を囲む", () => {
    expect(campusBounds([threeStorey()])).toEqual([
      [130.0, 33.0],
      [130.2, 33.4],
    ]);
  });

  it("建物が無ければ null", () => {
    expect(campusBounds([])).toBeNull();
  });
});
