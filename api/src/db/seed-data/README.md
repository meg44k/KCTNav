# 初期データ

`pnpm db:seed`（`pnpm dev` の始めにも動く）で、建物の表が空のときだけデータベースに入れる。

## campus.geojson

- 出典: 国土交通省「3D都市モデル（Project PLATEAU）北九州市（2020年度）」の建物モデル（LOD1）
- 利用条件: PLATEAU のサイトポリシー（CC BY 4.0 と互換）。https://www.mlit.go.jp/plateau/site-policy/
- 加工: KCTFestNav（前身の高専祭ナビ）で、キャンパスの範囲を切り出し、階数の手入力・建物の削除・統合・切り分けをした（ファイルの `source` にも書いてある）
- KCTNav では、名前の書き方を `docs/domain.md` にそろえ、名前の無い建物に仮の名前を付けて入れる（`src/db/seed.ts`）

**名前・階数・高さは要確認**。現地調査や図面で分かった値に、管理画面から直す。
