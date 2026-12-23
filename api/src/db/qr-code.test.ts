import { describe, expect, it } from "vitest";
import { generateQrCode } from "./qr-code.ts";

describe("generateQrCode", () => {
  it("見間違えにくい文字だけで8文字の番号を作る", () => {
    expect(generateQrCode()).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/);
  });

  it("1000回作っても重ならない", () => {
    const codes = new Set(Array.from({ length: 1000 }, generateQrCode));
    expect(codes.size).toBe(1000);
  });
});
