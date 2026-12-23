import { describe, expect, it } from "vitest";
import { getDatabaseUrl } from "./url.ts";

describe("getDatabaseUrl", () => {
  it("何も無ければ手元の開発用DBを指す", () => {
    expect(getDatabaseUrl({ env: {} })).toBe(
      "postgres://kctnav:kctnav@127.0.0.1:5432/kctnav",
    );
  });

  it("DB_PORT があればそのポートを使う", () => {
    expect(getDatabaseUrl({ env: { DB_PORT: "55432" } })).toBe(
      "postgres://kctnav:kctnav@127.0.0.1:55432/kctnav",
    );
  });

  it("database を指定するとデータベース名だけ変える", () => {
    expect(
      getDatabaseUrl({ env: { DB_PORT: "55432" }, database: "kctnav_test" }),
    ).toBe("postgres://kctnav:kctnav@127.0.0.1:55432/kctnav_test");
  });

  it("DATABASE_URL があればそれを使う", () => {
    expect(
      getDatabaseUrl({
        env: { DATABASE_URL: "postgres://u:p@db.example:6000/app" },
      }),
    ).toBe("postgres://u:p@db.example:6000/app");
  });

  it("DATABASE_URL でも database を指定するとデータベース名だけ変える", () => {
    expect(
      getDatabaseUrl({
        env: { DATABASE_URL: "postgres://u:p@db.example:6000/app" },
        database: "app_test",
      }),
    ).toBe("postgres://u:p@db.example:6000/app_test");
  });
});
