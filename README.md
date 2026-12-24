# 北九州高専ナビのリポジトリ

## 開発の始め方

手順は macOS（zsh）向け。Homebrew と Docker（Docker Desktop など）を入れて、Docker は起動しておく。コマンドはリポジトリの直下で実行する。

### 1. mise を入れる（最初の1回だけ）

mise は、このプロジェクトで決めた版の Node.js と pnpm を使うための道具。

```sh
brew install mise
echo 'eval "$(mise activate zsh)"' >> ~/.zshrc
```

2行目を書いたら、ターミナルを開き直す。これが無いと決めた版が使われず、`pnpm install` が engine（版の指定）のエラーで止まることがある。

### 2. 道具とライブラリを入れる

```sh
mise install
pnpm install
```

`mise.toml` を信頼するか聞かれたら、許可する（または `mise trust`）。

### 3. `.env` を作る（必要な人だけ）

手元で別の PostgreSQL などがポート 5432 を使っている場合は、`.env` を作って `DB_PORT` を別の番号（例: `55432`）に変える。

```sh
cp .env.example .env
```

API のポート（既定は 3000）を変える場合だけ、`cp api/.env.example api/.env` をして `PORT` を変える。このときは、`web/vite.config.ts` の `proxy` の番号も合わせて変える。

### 4. 起動する

```sh
pnpm dev
```

DB・API・画面がまとめて起動する。起動の前に、まだ反映していないマイグレーション（表の変更）を反映し、建物の表が空なら建物の初期データを入れる。https://localhost:5173 を開いて `API: ok` と出れば成功。

この PC のブラウザで証明書の警告が出た場合は、開発用のものなのでそのまま進んでよい。

### 5. 止める

`Ctrl+C` で API と画面が止まる。DB は動いたままなので、止めるときは次を実行する（データは残る）。

```sh
docker compose down
```

## ほかのコマンド

| コマンド | すること |
| --- | --- |
| `pnpm lint` | Biome で整形とコードをチェックする |
| `pnpm format` | Biome で整形する |
| `pnpm typecheck` | 型をチェックする |
| `pnpm test` | テストを実行する（Docker の DB にテスト用のデータベース `kctnav_test` を作り直して使う） |
| `pnpm db:generate` | 表の定義の変更から、マイグレーションの SQL ファイルを作る |
| `pnpm db:migrate` | まだ反映していないマイグレーションを DB に反映する（`pnpm dev` でも動く） |
| `pnpm db:seed` | 建物の表が空なら、建物の初期データを入れる（`pnpm dev` でも動く） |

## データベースの表を変える

1. `api/src/db/schema/` の表の定義を直す
2. `pnpm db:generate` で `api/drizzle/` に SQL ファイルができる。中身を読んで、意図どおりの変更か確かめる
3. 表の定義と SQL ファイルを一緒にコミットする。もう1人は pull して `pnpm dev` すれば反映される

`drizzle-kit push`（SQL ファイルを作らずに DB を直接変える）は使わない。何を変えたかが残らず、本番に同じ変更を反映できないため。

DB を空からやり直したいときは、`docker compose down -v` でデータごと消してから `pnpm dev` する（初期データ以外は消える）。

## スマホで試す

スマホは HTTPS でないと現在地（GPS）や方位（コンパス）を使えないので、開発用の認証局（証明書を発行する元）をスマホに信頼させる。PC とスマホは同じ Wi-Fi につなぐ。

1. PC で `pnpm dev` を一度実行すると、`certificates/rootCA.pem` ができる
2. このファイルをスマホに入れる（スマホごとに最初の1回だけ）
   - iPhone: AirDrop などで送る → 設定でプロファイルをインストールする（「ダウンロード済みのプロファイル」か「一般 > VPNとデバイス管理」） → **設定 > 一般 > 情報 > 証明書信頼設定** で「KCTNav Dev CA」をオンにする
   - Android: ファイルを送る → 設定 > セキュリティ > 証明書のインストール（CA証明書）。名前や場所は機種によって違う
3. `pnpm dev` を起動したときに Vite が出す `Network:` の行の URL（`https://<PCのIPアドレス>:5173/`）を、スマホで開く

- 認証局は開発者の PC ごとに別のもの。スマホには、つなぎたい PC の認証局を入れる
- `certificates/rootCA-key.pem` は認証局の秘密鍵。**人に送らない・コミットしない**
- Wi-Fi を変えて IP アドレスが変わったら、`pnpm dev` を起動し直す（証明書が作り直される。スマホの設定はそのまま）
- IP アドレスの自動取得は macOS（`en0`・`en1`）だけ。それ以外では証明書は `localhost` 用になる
