import { serve } from "@hono/node-server";
import { app } from "./app.ts";

const port = Number(process.env.PORT ?? 3000);

// DB と同じく学校の LAN に公開しない（スマホは Vite の中継で届くので不要）
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (info) => {
  console.log(`API: http://localhost:${info.port}`);
});
