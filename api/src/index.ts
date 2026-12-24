import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createDb } from "./db/client.ts";
import { getDatabaseUrl } from "./db/url.ts";

const port = Number(process.env.PORT ?? 3000);
const db = createDb(getDatabaseUrl());

// 待機中の接続が切れた（DB を止めたなど）ときのエラー。受けないと API のプロセスごと落ちる
db.$client.on("error", (error) => {
  console.error("データベースとの接続が切れました:", error.message);
});

// DB と同じく学校の LAN に公開しない（スマホは Vite の中継で届くので不要）
serve(
  { fetch: createApp({ db }).fetch, port, hostname: "127.0.0.1" },
  (info) => {
    console.log(`API: http://localhost:${info.port}`);
  },
);
