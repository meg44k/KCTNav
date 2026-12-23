import type { AppType } from "api";
import { hc } from "hono/client";

// 型だけを api から借りるので、サーバーのコードは画面に混ざらない
export const api = hc<AppType>("/");
