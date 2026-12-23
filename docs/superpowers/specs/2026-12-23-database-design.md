# データベースの準備 設計

2026年12月23日に開発者と決めたもの。データの中身の設計は [data-design.md](../../data-design.md)、道具は [tech-stack.md](../../tech-stack.md)。

## 目的

`data-design.md` で決めたデータの形を、実際の表にする。次の「地図を出す」で本物の建物を描けるように、建物の初期データも入れる。

## 範囲

- 作る: `data-design.md` の表すべて（Better Auth の表を含む）、マイグレーション、建物・箱・階の初期データ、データベースへの接続
- 作らない: データを返す・直すAPI、変更の記録を書く関数、ログインの画面と処理、場所・点・線の初期データ（現地調査が要る）

## 決めたこと

| 項目 | 決定 | 比べた案 |
| --- | --- | --- |
| 範囲 | 表を全部作る＋建物の初期データ | 表だけ作る／必要な表から少しずつ |
| コードでの名前 | 下の表。決めた名前は `domain.md` の用語集に「コードでの名前」として足す | — |
| 名前の付け方 | DB は `snake_case`・表は複数形、TypeScript は `camelCase`（Drizzle に変換させる）。単位のある数値は名前の最後に単位（`_m`） | — |
| ID | 連番の数字（PostgreSQL の identity 列）。目的地QRコードの番号だけは推測しにくい短いランダムな文字列 | UUID |
| マイグレーション | SQLファイルを作って反映する（`pnpm db:generate` → 確認してコミット → `pnpm db:migrate`）。`pnpm dev` の始めに、反映していないものを自動で反映する | 直接反映する（`drizzle-kit push`） |
| 表の定義の置き場所 | `api/src/db/schema/` にまとまりごとに分ける。SQLファイルは `api/drizzle/`、初期データは `api/src/db/seed.ts` と `api/src/db/seed-data/` | 1つのファイルにまとめる |
| Better Auth | 今回入れて、表を作るのに必要な最小限の設定だけする（admin plugin で役割の列も）。ログインの方法・画面は作らない | — |
| ドライバー | `pg`（node-postgres） | `postgres`（postgres.js） |

### コードでの名前

| 用語 | 表 | まとまり（ファイル） |
| --- | --- | --- |
| 建物 | `buildings` | `campus.ts` |
| 形の箱 | `building_boxes` | `campus.ts` |
| 階 | `floors`（床の高さは `elevation_m`） | `campus.ts` |
| 渡り廊下（描く用） | `bridges` | `campus.ts` |
| 点 | `nodes`（出入口は種類 `entrance`） | `routing.ts` |
| 線 | `edges`（渡り廊下の道順は種類 `bridge`） | `routing.ts` |
| 場所 | `places` | `places.ts` |
| 場所の種類 | `place_types` | `places.ts` |
| 担当 | `staff` | `places.ts` |
| 場所と点の対応 | `place_nodes` | `places.ts` |
| 場所と担当の対応 | `place_staff` | `places.ts` |
| 目的地QRコード | `qr_codes` | `places.ts` |
| 変更の記録 | `change_logs` | `logs.ts` |
| アカウント | Better Auth の表（`user` など） | `auth.ts` |

## 初期データ

元は KCTFestNav の `campus-3d/campus.geojson`（Project PLATEAU 北九州市 2020 をもとに、階数の手入力・建物の削除・統合・切り分けをしたもの。箱が27個）。

- 建物は `buildingId` ごとにまとめる。1つの建物が複数の箱を持つことがある（8号館は3つ）
- 名前が空の建物は「名前未確認1」のような仮の名前で入れる（現地調査で直す。事実として扱わない）
- 箱の一番上の階は、手入力の階数 → PLATEAU の階数 → 1 の順で使う。一番下の階は 1
- 階の床の高さは「その建物の地盤の高さ（箱の `groundZ` の一番低い値）＋3.5m×（階−1）」
- 屋根の高さは PLATEAU の屋根の標高（`topZ`）
- 2階から浮いた箱（渡り廊下らしいもの）が1つあるが、どの建物をつなぐか分からないので入れない
- 出典（PLATEAU）を初期データのファイルに書く
- 建物の表が空のときだけ入れる（管理画面で直したデータを上書きしない）

## 私（AI）の判断（違えば直す）

- `/api/health` で、データベースにつながるかも返す
- テストは、同じ Docker の PostgreSQL に別のデータベース（`kctnav_test`）を作って、本物のデータベースで動かす。表の制約（必須の項目、つながり）と初期データの入れ方を確かめる
- QRコードの番号は Node.js の標準機能（`node:crypto`）で作り、道具を足さない
- Better Auth の表は、Better Auth の公式の道具で作った定義をそのまま使う
- 新しく足す道具: `drizzle-orm`・`drizzle-kit`（1.0系。今は 1.0.0-rc.6）、`pg`・`@types/pg`、`better-auth`。`tech-stack.md` にドライバーの比較を足す
