import { existsSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// scripts/gen-cert.sh が作る証明書。このファイルの場所を基準に探す
const cert = new URL("../certificates/localhost.pem", import.meta.url);
const key = new URL("../certificates/localhost-key.pem", import.meta.url);
// 証明書が無ければ HTTP のまま起動する
const https =
  existsSync(cert) && existsSync(key)
    ? { cert: readFileSync(cert), key: readFileSync(key) }
    : undefined;

export default defineConfig({
  plugins: [react()],
  server: {
    // 同じ Wi-Fi のスマホからも開けるようにする
    host: true,
    // スマホで現在地や方位を使うには HTTPS が必要
    https,
    // /api はこのサーバーが中継して API に届ける（ブラウザから見ると同じオリジン）
    proxy: {
      // API は 127.0.0.1 だけで待ち受けるので、localhost ではなく IP で指す
      "/api": "http://127.0.0.1:3000",
    },
  },
});
