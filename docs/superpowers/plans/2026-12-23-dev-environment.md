# 開発環境 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `pnpm dev` 1つで PostgreSQL・API・画面が立ち上がり、手元のスマホから HTTPS で画面を開いて API の応答を確かめられる状態にする。

**Architecture:** pnpm workspace に `api/`（Hono、Node.js の標準機能で TypeScript をそのまま動かす）と `web/`（Vite＋React）を置く。画面は Vite の proxy で `/api` を API につなぎ、Hono RPC で API の型を使う。PostgreSQL 18 だけを docker-compose で動かす。

**Tech Stack:** Node.js v26 / pnpm 12.30.1（mise で固定）、Hono 5、@hono/node-server 2、Vite 8、React 19、TypeScript 7、Biome 2、Vitest 5、PostgreSQL 18

**Spec:** [docs/tech-stack.md の「開発環境」](../../tech-stack.md#開発環境)、[AGENTS.md](../../../AGENTS.md)

## Global Constraints

- Node.js は v26、pnpm は 12.30.1。`mise.toml` と ルート `package.json` の `packageManager` の両方に書く
- API は `node --watch` で `.ts` をそのまま動かす。tsx は入れない。tsconfig で `erasableSyntaxOnly: true`、`allowImportingTsExtensions: true`、`noEmit: true`。相対 import には `.ts` を付ける
- API の環境変数は `node --env-file-if-exists=.env`。dotenv は入れない。`.env` はコミットせず、`.env.example` だけ入れる
- 画面の環境変数は Vite の仕組み（ブラウザに渡す値は `VITE_` で始める）
- Docker で動かすのは PostgreSQL 18 だけ
- HTTPS は openssl のスクリプト（プロトタイプ `../KCTFestNav/KCTFestNav-Frontend/scripts/gen-cert.sh` を元にする）。mkcert・basic-ssl は使わない
- ここに書いていないライブラリを足さない（AGENTS.md: 足すなら比較を示して確認を取る）。特に、画面の部品テスト用のライブラリ（Testing Library・jsdom など）はこの計画では入れない
- コードを含むので、作業ブランチ `feature/dev-environment` を `develop` から切り、タスクごとにコミットし、最後にPRで `develop` へ。コミットは `<種別>: 〜しました`
- ポート: API は `3000`、画面は `5173`、PostgreSQL は `5432`（変えられるようにする）

## Review Focus

- 手元ですでに PostgreSQL が 5432 を使っている → `DB_PORT` を `.env` に書けば別のポートで立ち上がる（Task 2）
- 別の Wi-Fi につないで手元の IP アドレスが変わった → `pnpm dev` のたびに証明書を作り直し、新しい IP が入る。認証局は使い回すので、スマホの再設定は要らない（Task 6）
- スマホから画面を開いたときも `/api` が届く → Vite を `host: true` で起動し、proxy はサーバー側で API につなぐ（Task 4・6）
- mise を入れずに別の版の Node.js で `pnpm install` した → `engines` と `engineStrict` でインストールが止まり、理由が表示される（Task 1）
- `api/.env` が無い → エラーにならず、既定のポート 3000 で立ち上がる（Task 3）

---

### Task 1: workspace の土台と版の固定

**Files:**
- Create: `mise.toml`、`package.json`、`pnpm-workspace.yaml`
- Modify: `.gitignore`

**Interfaces:**
- Produces: workspace のパッケージ名 `api`・`web`（`pnpm-workspace.yaml` の `packages: [api, web]`）。ルートのスクリプト名 `dev`・`lint`・`format`・`typecheck`・`test`（中身は後のタスクで入れる）

- [ ] **Step 1:** `mise.toml` に `[tools]` `node = "26"`、`pnpm = "12.30.1"` を書く
- [ ] **Step 2:** ルート `package.json`: `"private": true`、`"type": "module"`、`"packageManager": "pnpm@12.30.1"`、`"engines": { "node": ">=26 <27", "pnpm": ">=12" }`（古い pnpm は yaml の engineStrict を読まないため pnpm の版も確認する）。`pnpm-workspace.yaml` に `engineStrict: true`（pnpm 12 は `.npmrc` の `engine-strict` を読まない）
- [ ] **Step 3:** `.gitignore` に `node_modules/`、`dist/`、`.env`、`certificates/`、`*.tsbuildinfo` を足す
- [ ] **Step 4: 確かめる**

Run: `mise install && node -v && pnpm -v && pnpm install`
Expected: `v26.x.x`、`12.30.1`、install がエラーなく終わる

- [ ] **Step 5: 別の版の Node.js で止まることを確かめる**

Run: `mise exec node@24 -- pnpm install`
Expected: engines の不一致でエラーになる

- [ ] **Step 6: Commit** `Add: pnpm workspaceとNode.js・pnpmの版の固定を追加しました`

### Task 2: PostgreSQL 18（docker-compose）

**Files:**
- Create: `docker-compose.yml`、`.env.example`（ルート）

**Interfaces:**
- Produces: サービス名 `db`。接続先 `postgres://kctnav:kctnav@localhost:${DB_PORT:-5432}/kctnav`（開発専用の値。`.env.example` に書く）

- [ ] **Step 1:** `docker-compose.yml`: イメージ `postgres:18`、`POSTGRES_USER/PASSWORD/DB` は `kctnav`、ポート `127.0.0.1:${DB_PORT:-5432}:5432`（手元からだけ開ける）、名前付きボリューム、`pg_isready` の healthcheck
- [ ] **Step 2:** ルート `.env.example` に `DB_PORT=5432` と、上の接続先をコメントで書く
- [ ] **Step 3: 確かめる**

Run: `docker compose up -d --wait && docker compose exec db psql -U kctnav -tc "select version()"`
Expected: `PostgreSQL 18.` で始まる行

- [ ] **Step 4: ポートを変えられることを確かめる**

Run: `docker compose down && DB_PORT=55432 docker compose up -d --wait && docker compose port db 5432`
Expected: `127.0.0.1:55432`。確かめたら `docker compose down`

- [ ] **Step 5: Commit** `Add: 開発用のPostgreSQL 18をdocker-composeに追加しました`

### Task 3: API の雛形（Hono）

**Files:**
- Create: `api/package.json`、`api/tsconfig.json`、`api/src/app.ts`、`api/src/index.ts`、`api/src/app.test.ts`、`api/.env.example`

**Interfaces:**
- Produces: `api/src/app.ts` が `export const app`（Hono のインスタンス）と `export type AppType = typeof app` を出す。`GET /api/health` が `200` と `{ "status": "ok" }` を返す。`api/package.json` の `name` は `api`、`exports` で `./src/app.ts` の型を web から読めるようにする

- [ ] **Step 1: 失敗するテストを書く** `api/src/app.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { app } from "./app.ts";

describe("GET /api/health", () => {
  it("200 と status: ok を返す", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});
```

- [ ] **Step 2:** `pnpm --filter api test` → `app.ts` が無いので FAIL
- [ ] **Step 3:** `app.ts` に `app` と `AppType` を実装。RPC で型が伝わるよう、ルートはメソッドチェーンで定義する。`index.ts` は `@hono/node-server` の `serve` で `process.env.PORT ?? 3000` で起動
- [ ] **Step 4:** スクリプト: `dev` = `node --watch --env-file-if-exists=.env src/index.ts`、`test` = `vitest run`、`typecheck` = `tsc --noEmit`。`api/.env.example` に `PORT=3000`
- [ ] **Step 5: 確かめる**

Run: `pnpm --filter api test && pnpm --filter api typecheck`
Expected: テスト PASS、型エラーなし

Run: `pnpm --filter api dev`（`api/.env` が無い状態）→ 別のターミナルで `curl -s localhost:3000/api/health`
Expected: `{"status":"ok"}`

- [ ] **Step 6: Commit** `Add: APIの雛形とヘルスチェックを追加しました`

### Task 4: 画面の雛形（Vite＋React）

**Files:**
- Create: `web/package.json`、`web/tsconfig.json`、`web/vite.config.ts`、`web/index.html`、`web/src/main.tsx`、`web/src/App.tsx`、`web/src/api.ts`

**Interfaces:**
- Consumes: `api` パッケージの `AppType`（`import type` だけ。`dependencies` に `"api": "workspace:*"`）
- Produces: `web/src/api.ts` が `export const api = hc<AppType>("/")` を出す。以後、画面から API を呼ぶときはこれを使う

- [ ] **Step 1:** `vite.config.ts`: `@vitejs/plugin-react`、`server.host: true`、`server.proxy` で `/api` を `http://localhost:3000` へ
- [ ] **Step 2:** `App.tsx`: 起動時に `api.api.health.$get()` を呼び、`API: ok` か `API: つながりません` を表示する
- [ ] **Step 3:** スクリプト: `dev` = `vite`、`build` = `vite build`、`typecheck` = `tsc --noEmit`
- [ ] **Step 4: 確かめる**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: 型エラーなし、`web/dist/` ができる

Run: API と画面を起動し、ブラウザで `http://localhost:5173`
Expected: `API: ok`。API を止めて再読み込みすると `API: つながりません`

- [ ] **Step 5: Commit** `Add: 画面の雛形とAPIへの接続を追加しました`

### Task 5: Biome・まとめのコマンド

**Files:**
- Create: `biome.json`
- Modify: ルート `package.json`

**Interfaces:**
- Produces: ルートのスクリプト `dev` = `docker compose up -d --wait && pnpm -r --parallel dev`、`lint` = `biome check .`、`format` = `biome format --write .`、`typecheck` = `pnpm -r typecheck`、`test` = `pnpm -r test`

- [ ] **Step 1:** `biome.json`（`dist`・`certificates`・`node_modules` は対象外）とスクリプトを書く
- [ ] **Step 2: 確かめる**

Run: `pnpm lint && pnpm typecheck && pnpm test`
Expected: すべてエラーなし（Biome の指摘があれば直してから）

Run: `pnpm dev` → ブラウザで `http://localhost:5173`
Expected: DB・API・画面が立ち上がり `API: ok`

- [ ] **Step 3: Commit** `Add: Biomeとまとめのコマンドを追加しました`

### Task 6: 開発中の HTTPS

**Files:**
- Create: `scripts/gen-cert.sh`
- Modify: `web/vite.config.ts`、`web/package.json`

**Interfaces:**
- Produces: `certificates/rootCA.pem`（スマホに入れる認証局）、`certificates/localhost.pem`・`localhost-key.pem`（証明書と鍵。`localhost`・`127.0.0.1`・手元の LAN IP 入り）

- [ ] **Step 1:** プロトタイプの `gen-cert.sh` を元に作る。認証局の名前は `KCTNav Dev CA`。認証局は無いときだけ作り、証明書は毎回作り直す
- [ ] **Step 2:** `web` の `dev` を `bash ../scripts/gen-cert.sh && vite` にし、`vite.config.ts` で証明書があれば `server.https` に読み込む
- [ ] **Step 3: 確かめる**

Run: `bash scripts/gen-cert.sh && openssl x509 -in certificates/localhost.pem -noout -ext subjectAltName`
Expected: `DNS:localhost`、`IP Address:127.0.0.1`、手元の LAN IP が並ぶ

Run: もう一度 `bash scripts/gen-cert.sh` を実行し、`rootCA.pem` が変わっていないこと（`shasum` で比べる）
Expected: 同じ値

Run: `pnpm dev` → スマホ（rootCA を信頼する設定をした状態）で `https://<LAN IP>:5173`
Expected: 警告なしで開き `API: ok`

- [ ] **Step 4: Commit** `Add: 開発中のHTTPSの証明書スクリプトを追加しました`

### Task 7: 使い方を書く・PR

**Files:**
- Modify: `README.md`、`AGENTS.md`（「開発コマンド: 未定」を置き換える）

- [ ] **Step 1:** `README.md` に「開発の始め方」: mise を入れる → `mise install` → `pnpm install` → `cp .env.example .env`（必要なら）→ `pnpm dev`。スマホで試すときの認証局の入れ方（iPhone・Android）
- [ ] **Step 2:** `AGENTS.md` の開発コマンドに `pnpm dev`・`pnpm lint`・`pnpm typecheck`・`pnpm test` を書く
- [ ] **Step 3: 確かめる** — 新しくクローンしたフォルダで README の手順どおりに進めて `API: ok` まで出ること
- [ ] **Step 4: Commit** `Docs: 開発の始め方を追記しました`
- [ ] **Step 5:** `feature/dev-environment` を push し、`develop` 向けの PR を作る（何を・なぜ・動作確認の方法を書く）
