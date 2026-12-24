import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// dev と同じく api/.env を優先し、無い値をルートの .env から読む
// （loadEnvFile はすでにある値を上書きしないので、この順で読む）
for (const file of [".env", "../.env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  test: {
    globalSetup: ["./test/global-setup.ts"],
    // テストは1つのテスト用DBを共有するので、ファイルを同時に動かさない
    fileParallelism: false,
  },
});
