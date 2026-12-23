import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // 同じ Wi-Fi のスマホからも開けるようにする
    host: true,
    // /api はこのサーバーが中継して API に届ける（ブラウザから見ると同じオリジン）
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
