import { defineConfig } from "drizzle-kit";

// generate（SQLファイルを作る）だけに使う。DBにはつながないので接続先は書かない
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
});
