# 地図を出す Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DB の建物を `GET /api/buildings` で返し、フロントエンドで階ごとの GeoJSON に変換して、MapLibre で航空写真の上に2D・3Dで描く。

**Architecture:** API はドメインの構造（建物に floors と boxes をネスト）の JSON を返す。変換は `web/src/map/` の純粋関数で行い、Vitest で単体テストする。地図のコンポーネントは変換結果を source に渡すだけにし、目視で確かめる。

**Tech Stack:** Hono 5（RPC）、Drizzle 1.0.0-rc.6、Vitest 5、React 19、Vite 8、maplibre-gl 6.23.1

**Spec:** `docs/superpowers/specs/2026-12-24-map-display-design.md`

## Global Constraints

- API はステートレス。サーバーのメモリやローカルディスクに状態を持たず、毎回 DB から読む
- API は同一オリジンの `/api/...`。開発中は Vite の proxy（`web/vite.config.ts` に設定済み）
- 型は Hono RPC（`AppType`）でフロントエンドに伝える。web から api のサーバーコードを import しない（型だけ `import type`）
- 背景は地理院タイルの航空写真 `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg`、出典の文言は `出典：国土地理院（地理院タイル）`
- 新しい依存は `maplibre-gl`（web、6.23.1）と `vitest`（web の devDependencies、api と同じ `^5.1.2`）だけ。他は足さない
- コメント・画面の文言・テスト名は日本語。コミットは `<種別>: 〜しました`（AGENTS.md）
- 作らないもの: 強調、3Dモデルの重ね描き、渡り廊下、検索、現在地、Tailwind・shadcn

## Review Focus

- 階の行が抜けている箱（例: 1〜3階の箱で2階の floors が無い）: 落ちずに、ある階だけを描く（Task 2 のテスト）
- 屋根が一番上の階の床より低いデータ: 高さが負にならない（`height` は `base` 以上。Task 2 のテスト）
- 箱を持たない建物・建物が0件: API は空配列を返し、変換は空の FeatureCollection を返す（Task 1・2 のテスト）
- API が 503 やネットワークエラーのとき: 画面が真っ白にならず、つながらないと文字で出る（Task 3 の目視）
- 標高（約45m）をそのまま `fill-extrusion` に渡すと建物が宙に浮く: 全建物の一番低い床を 0m にした相対の高さで描く（Task 2 のテスト）

---

### Task 1: 建物の API

**Files:**
- Create: `api/src/buildings.ts`
- Modify: `api/src/app.ts`
- Test: `api/src/buildings.test.ts`

**Interfaces:**
- Produces:
  - `listBuildings(db: Db): Promise<Building[]>`
  - `type Building = { id: number; name: string; floors: { level: number; elevationM: number }[]; boxes: { outline: Polygon; bottomLevel: number; topLevel: number; roofElevationM: number }[] }`（`api/src/buildings.ts` から export）
  - `GET /api/buildings` → 200 `{ buildings: Building[] }`、DB エラーで 503 `{ status: "error", db: "error" }`
  - web から型を使えるように、`api/src/app.ts`（`api` パッケージの入口）で `export type { Building } from "./buildings.ts"` する

- [ ] **Step 1: 失敗するテストを書く** — `api/src/buildings.test.ts`。`createTestDb()` と `truncateAll(db)`（`api/test/db.ts`）を使い、各テストの前に表を空にする。
  - `建物・階・箱をネストして返す`: 建物 B（id の大きい方）と A を入れ、A には floors を level 3,1,2 の順で、boxes を2つ入れる。`listBuildings` の結果が id 昇順、floors が level 昇順、boxes が2つで各列が camelCase で入っていることを `toEqual` で確かめる
  - `箱の無い建物は boxes が空配列`
  - `建物が無ければ空配列`
  - `GET /api/buildings は 200 と { buildings } を返す`（`createApp({ db }).request("/api/buildings")`）
  - `DB につながらなければ 503`（`app.test.ts` と同じく `127.0.0.1:1` の DB を渡す）
- [ ] **Step 2: 失敗を確かめる** — Run: `pnpm --filter api test -- buildings` / Expected: FAIL（`./buildings.ts` が無い）
- [ ] **Step 3: 実装する** — `listBuildings` は buildings・floors・building_boxes を order by 付きでそれぞれ select し、JS で buildingId ごとにまとめる（Drizzle のリレーション定義は足さない）。`app.ts` のメソッドチェーンに `.get("/api/buildings", …)` を足し、try/catch で 503 を返す
- [ ] **Step 4: 通ることを確かめる** — Run: `pnpm --filter api test` / Expected: PASS（既存の39件も含めて全部）。`pnpm typecheck` も通る
- [ ] **Step 5: コミット** — `git add api/src/buildings.ts api/src/buildings.test.ts api/src/app.ts` / `Add: 建物の一覧を返すAPIを追加しました`

### Task 2: フロントエンドの変換

**Files:**
- Create: `web/src/map/features.ts`, `web/vitest.config.ts`（要るときだけ。Vite の設定を読むなら不要）
- Modify: `web/package.json`（`"test": "vitest run"`、devDependencies に `vitest`）
- Test: `web/src/map/features.test.ts`

**Interfaces:**
- Consumes: `type Building`（Task 1。`import type { Building } from "api"`）
- Produces（`web/src/map/features.ts`）:
  - `lowestElevationM(buildings: Building[]): number` — 全建物の floors の `elevationM` の最小。floors が1つも無ければ 0
  - `toExtrusionFeatures(buildings: Building[], originM: number): FeatureCollection` — 箱を階ごとに分けた Feature。properties は `{ buildingId, name, level, base, height }`（m、`originM` からの相対）
  - `toFootprintFeatures(buildings: Building[]): FeatureCollection` — 箱ごとに1つの Feature（2D の塗り用）。properties は `{ buildingId, name }`
  - `labelPosition(building: Building): [number, number] | null` — 全 boxes の外側の輪（閉じる点を除く）の頂点の平均 `[経度, 緯度]`。boxes が無ければ null
  - `campusBounds(buildings: Building[]): [[number, number], [number, number]] | null` — 全頂点の `[[西, 南], [東, 北]]`。頂点が無ければ null
  - `FeatureCollection` 型は自前で最小限に定義するか maplibre-gl の型を使う（`@types/geojson` は足さない）

階に分けるときの決まり（テストの値の根拠）:
- 箱の `bottomLevel`〜`topLevel` のうち、floors に行がある階だけを Feature にする
- L 階の `base` = L 階の床 − originM。`height` = 箱の中で L より上にある次の階の床 − originM、無ければ屋根 − originM
- `height` は `base` より小さくしない（屋根が低いデータでは `height = base`）

- [ ] **Step 1: Vitest を入れる** — `pnpm --filter web add -D vitest@^5.1.2`、`web/package.json` に `"test": "vitest run"`
- [ ] **Step 2: 失敗するテストを書く** — `web/src/map/features.test.ts`。床 10m・13.5m・17m、屋根 20m の1〜3階の箱を持つ建物を作り、originM = 10 で:
  - `箱を階ごとの Feature に分ける`: 3つ、`{level:1, base:0, height:3.5}`、`{level:2, base:3.5, height:7}`、`{level:3, base:7, height:10}`、properties に buildingId と name
  - `抜けている階は描かず、下の階を次の階の床まで伸ばす`: 2階の floors を消すと Feature は2つ、1階の height は 7
  - `屋根が一番上の階の床より低ければ height は base と同じ`: 屋根 15m で3階は base 7・height 7
  - `一番低い床を求める`: 2棟（床の最小 44.5 と 46）で 44.5、建物0件で 0
  - `2D 用は箱ごとに1つ`、`ラベルの位置は頂点の平均`、`範囲は全頂点を囲む`、`建物が無ければ空の FeatureCollection と null`
- [ ] **Step 3: 失敗を確かめる** — Run: `pnpm --filter web test` / Expected: FAIL（`./features.ts` が無い）
- [ ] **Step 4: 実装する** — 上の Interfaces と決まりのとおり
- [ ] **Step 5: 通ることを確かめる** — Run: `pnpm test` / Expected: api と web が両方 PASS。`pnpm typecheck` と `pnpm lint` も通る
- [ ] **Step 6: コミット** — `Add: 建物を地図用の形に変える処理を追加しました`

### Task 3: 地図の画面

**Files:**
- Create: `web/src/map/CampusMap.tsx`
- Modify: `web/src/App.tsx`, `web/vite.config.ts`, `web/package.json`, `web/index.html`（地図を画面いっぱいにする CSS が要れば）

**Interfaces:**
- Consumes: `api.api.buildings.$get()`（`web/src/api.ts`）、Task 2 の5つの関数
- Produces: `CampusMap({ buildings }: { buildings: Building[] })`

- [ ] **Step 1: maplibre-gl を入れる** — `pnpm --filter web add maplibre-gl@6.23.1`。Vite の worker 設定は `docs/tech-stack.md` の試作メモ（`optimizeDeps.exclude` と `setWorkerUrl`）に従い、6.23.1 の README で書き方を確かめる。CSS（`maplibre-gl/dist/maplibre-gl.css`）を import する
- [ ] **Step 2: App を書き換える** — 起動時に `/api/buildings` を取得。読み込み中は「読み込み中」、失敗（`!res.ok` か例外）は「建物のデータを読めませんでした」を出す。成功したら `CampusMap` を出す。今の health の表示は消す
- [ ] **Step 3: CampusMap を作る** — style はコードで組み立てる（外部の style URL は使わない）:
  - source `photo`: raster、上の地理院タイルの URL、`tileSize: 256`、`maxzoom: 18`、`attribution` に出典の文言
  - source `extrusion`（`toExtrusionFeatures(buildings, lowestElevationM(buildings))`）→ layer `fill-extrusion`、`fill-extrusion-base` / `-height` は properties の `base` / `height`
  - source `footprint`（`toFootprintFeatures`）→ layer `fill`
  - 建物名は `labelPosition` に `maplibregl.Marker`（HTML 要素に textContent で名前）。glyphs は使わない
  - 最初は `campusBounds` に `fitBounds`
  - 2D・3D の切り替えボタン（普通の `<button>`）: 2D は pitch 0・`fill` を表示・`fill-extrusion` を非表示・傾ける操作を無効。3D は pitch 60・逆の表示
  - unmount で `map.remove()`
- [ ] **Step 4: 目視で確かめる** — `pnpm dev` で https://localhost:5173 を開き、次を確かめる:
  - 航空写真の上に23棟が描かれ、建物名が出る
  - 3D で階ごとに立体になる
  - 2D・3D を切り替えられる
  - 地図の隅に出典が出る
  - API を止めると、エラーの文言が出る
  - 同じ Wi-Fi のスマホで開いて、指で拡大・回転できる
- [ ] **Step 5: 確かめる** — Run: `pnpm test && pnpm typecheck && pnpm lint` / Expected: すべて通る
- [ ] **Step 6: コミット** — `Add: 建物を航空写真の上に2D・3Dで描く地図を追加しました`
