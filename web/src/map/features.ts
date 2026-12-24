import type { Building } from "api";

// MapLibre の GeoJSON source に渡す形（使う分だけの最小の型）
type Polygon = Building["boxes"][number]["outline"];
export type Feature<P> = { type: "Feature"; geometry: Polygon; properties: P };
export type FeatureCollection<P> = {
  type: "FeatureCollection";
  features: Feature<P>[];
};

// 高さ（m）は originM からの相対。fill-extrusion は地面を 0m として描くので、
// 標高のまま渡すと建物が宙に浮く
export type ExtrusionProps = {
  buildingId: number;
  name: string;
  level: number;
  base: number;
  height: number;
};
export type FootprintProps = { buildingId: number; name: string };

export function lowestElevationM(buildings: Building[]): number {
  const all = buildings.flatMap((b) => b.floors.map((f) => f.elevationM));
  return all.length === 0 ? 0 : Math.min(...all);
}

// 箱を階ごとに輪切りにする。L 階は L 階の床から、箱の中で次にある階の床（無ければ屋根）まで
export function toExtrusionFeatures(
  buildings: Building[],
  originM: number,
): FeatureCollection<ExtrusionProps> {
  const features: Feature<ExtrusionProps>[] = [];
  for (const b of buildings) {
    const floorOf = new Map(b.floors.map((f) => [f.level, f.elevationM]));
    for (const box of b.boxes) {
      // 階の行がある階だけを、下から順に並べる
      const levels = b.floors
        .map((f) => f.level)
        .filter((l) => l >= box.bottomLevel && l <= box.topLevel)
        .sort((x, y) => x - y);
      levels.forEach((level, i) => {
        const next = levels[i + 1];
        const base = (floorOf.get(level) ?? 0) - originM;
        const top =
          (next === undefined ? box.roofElevationM : (floorOf.get(next) ?? 0)) -
          originM;
        features.push({
          type: "Feature",
          geometry: box.outline,
          // 屋根が床より低いデータでも、高さを負にしない
          properties: {
            buildingId: b.id,
            name: b.name,
            level,
            base,
            height: Math.max(top, base),
          },
        });
      });
    }
  }
  return { type: "FeatureCollection", features };
}

export function toFootprintFeatures(
  buildings: Building[],
): FeatureCollection<FootprintProps> {
  return {
    type: "FeatureCollection",
    features: buildings.flatMap((b) =>
      b.boxes.map((box) => ({
        type: "Feature" as const,
        geometry: box.outline,
        properties: { buildingId: b.id, name: b.name },
      })),
    ),
  };
}

// 外側の輪の頂点（最後の閉じる点は最初と同じなので除く）
function outerVertices(b: Building): number[][] {
  return b.boxes.flatMap((box) => box.outline.coordinates[0].slice(0, -1));
}

export function labelPosition(b: Building): [number, number] | null {
  const vs = outerVertices(b);
  if (vs.length === 0) return null;
  const sum = vs.reduce(
    (acc, [lng, lat]) => [acc[0] + lng, acc[1] + lat],
    [0, 0],
  );
  return [sum[0] / vs.length, sum[1] / vs.length];
}

export function campusBounds(
  buildings: Building[],
): [[number, number], [number, number]] | null {
  const vs = buildings.flatMap(outerVertices);
  if (vs.length === 0) return null;
  const lngs = vs.map((v) => v[0]);
  const lats = vs.map((v) => v[1]);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}
