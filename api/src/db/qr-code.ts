import { randomInt } from "node:crypto";

// 見間違えやすい 0・1・i・l・o を除いた文字
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const LENGTH = 8;

// 目的地QRコードの番号（URL の /q/番号）。学外の人の目に触れるので、推測しにくいランダムな文字列にする
export function generateQrCode() {
  let code = "";
  for (let i = 0; i < LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}
