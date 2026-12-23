import { Hono } from "hono";

// RPC で型を画面側に伝えるため、ルートはメソッドチェーンで定義する
export const app = new Hono().get("/api/health", (c) =>
  c.json({ status: "ok" }),
);

export type AppType = typeof app;
