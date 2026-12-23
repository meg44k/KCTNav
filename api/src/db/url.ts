type Options = {
  // 接続先のデータベース名を差し替える（テスト用の kctnav_test など）
  database?: string;
  env?: NodeJS.ProcessEnv;
};

// 接続先は DATABASE_URL があればそれを、無ければ docker-compose の開発用DBを指す。
// DB_PORT はルートの .env の1か所で決め、API・マイグレーション・テストが同じ値を使う
export function getDatabaseUrl({ database, env = process.env }: Options = {}) {
  const url = new URL(
    env.DATABASE_URL ??
      `postgres://kctnav:kctnav@127.0.0.1:${env.DB_PORT ?? 5432}/kctnav`,
  );
  if (database) url.pathname = `/${database}`;
  return url.toString();
}
