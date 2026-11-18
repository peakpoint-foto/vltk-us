import { readFileSync, writeFileSync } from "node:fs";

const SRC = new URL("../src/game/main.js", import.meta.url);
const OUT = new URL("../claude/ma-hoa-main-20261117.txt", import.meta.url);
const s = readFileSync(SRC, "utf8");
const lines = s.split(/\r?\n/);
const dong = [];
let tong = 0;
lines.forEach((l, i) => {
  const n = (l.match(/\uFFFD/g) || []).length;
  if (!n) return;
  tong += n;
  const loai = /^\s*(\/\/|\*|\/\*)/.test(l) ? "comment" : "code";
  dong.push(`${String(i + 1).padStart(5)} ${loai.padEnd(7)} ${String(n).padStart(3)} | ${l.trim().slice(0, 200)}`);
});
writeFileSync(OUT, [
  "# main.js — dòng có ký tự hỏng mã hoá (U+FFFD)",
  "# Sinh bởi tools/liet-ke-ma-hoa.mjs. Cần bản gốc trước khi chuyển mã để khôi phục đúng chữ.",
  `# Tổng: ${tong} ký tự trên ${dong.length} dòng`,
  "",
  ...dong,
].join("\n"));
console.log(`ma-hoa: ${tong} ký tự / ${dong.length} dòng → claude/ma-hoa-main-20261117.txt`);
