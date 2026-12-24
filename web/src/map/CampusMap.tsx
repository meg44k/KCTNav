import type { Building } from "api";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import {
  campusBounds,
  labelPosition,
  lowestElevationM,
  toExtrusionFeatures,
  toFootprintFeatures,
} from "./features.ts";

// Vite が worker のファイルを別に配るので、その URL を MapLibre に教える
maplibregl.setWorkerUrl(workerUrl);

const PHOTO_TILES =
  "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg";
// 地理院タイルの利用規約で、出典を画面に出す
const PHOTO_CREDIT = "出典：国土地理院（地理院タイル）";
const PITCH_3D = 60;

type Mode = "2d" | "3d";

export function CampusMap({ buildings }: { buildings: Building[] }) {
  const container = useRef<HTMLDivElement>(null);
  // 地図ができたら state に入れ、モードの切り替えはそれを待って当てる
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const [mode, setMode] = useState<Mode>("3d");

  // 地図は1回だけ作る。建物が変わったら作り直す
  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: {
        version: 8,
        sources: {
          photo: {
            type: "raster",
            tiles: [PHOTO_TILES],
            tileSize: 256,
            maxzoom: 18,
            attribution: PHOTO_CREDIT,
          },
          extrusion: {
            type: "geojson",
            data: toExtrusionFeatures(buildings, lowestElevationM(buildings)),
          },
          footprint: { type: "geojson", data: toFootprintFeatures(buildings) },
        },
        layers: [
          { id: "photo", type: "raster", source: "photo" },
          {
            id: "footprint",
            type: "fill",
            source: "footprint",
            layout: { visibility: "none" },
            paint: {
              "fill-color": "#f4f1e8",
              "fill-opacity": 0.85,
              "fill-outline-color": "#555",
            },
          },
          {
            id: "extrusion",
            type: "fill-extrusion",
            source: "extrusion",
            paint: {
              "fill-extrusion-color": "#f4f1e8",
              "fill-extrusion-base": ["get", "base"],
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-opacity": 0.9,
            },
          },
        ],
      },
      pitch: PITCH_3D,
      // 狭い画面では出典が (i) に畳まれるので、常に開いたままにする（地理院タイルの利用規約）
      attributionControl: { compact: false },
    });
    map.once("load", () => setMap(map));

    const bounds = campusBounds(buildings);
    if (bounds) map.fitBounds(bounds, { padding: 40, duration: 0 });

    // 建物名は HTML のマーカーで出す（文字のデータを配るサーバーが要らない）
    const markers = buildings.flatMap((b) => {
      const pos = labelPosition(b);
      if (!pos) return [];
      const el = document.createElement("div");
      el.className = "building-label";
      el.textContent = b.name;
      return [new maplibregl.Marker({ element: el }).setLngLat(pos).addTo(map)];
    });

    return () => {
      for (const m of markers) m.remove();
      map.remove();
      setMap(null);
    };
  }, [buildings]);

  // 2D は真上から平らに塗る。3D は傾けて階ごとの立体で描く
  useEffect(() => {
    if (!map) return;
    const is3d = mode === "3d";
    map.setLayoutProperty("footprint", "visibility", is3d ? "none" : "visible");
    map.setLayoutProperty("extrusion", "visibility", is3d ? "visible" : "none");
    map.easeTo({ pitch: is3d ? PITCH_3D : 0 });
    // 2D では傾ける操作を止める（回す操作は指2本で残る）
    if (is3d) {
      map.dragRotate.enable();
      map.touchPitch.enable();
    } else {
      map.dragRotate.disable();
      map.touchPitch.disable();
    }
  }, [map, mode]);

  return (
    <div className="campus-map">
      <div ref={container} className="campus-map-canvas" />
      <button
        type="button"
        className="mode-toggle"
        onClick={() => setMode(mode === "3d" ? "2d" : "3d")}
      >
        {mode === "3d" ? "2D にする" : "3D にする"}
      </button>
    </div>
  );
}
