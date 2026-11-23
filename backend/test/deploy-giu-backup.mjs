// R7/D8 — dọn thư mục deploy cũ chỉ xoá deploy-src, GIỮ d1-before.sql; DRY=1 không xoá gì.
// Chạy 3 "lần deploy" nối tiếp rồi kiểm đủ 3 file backup; kiểm luuBackupD1 và tên có dấu cách.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { timBash, duongBash } from "../../tools/tim-bash.mjs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const helper = join(ROOT, "tools/deploy/don-dep-deploy-cu.sh");
const home = mkdtempSync(join(tmpdir(), "vltk deploy ")); // dấu cách trong đường dẫn
const log = join(home, "vltk-deploy-cleanup.log");

const chay = (env, script) => {
  const r = spawnSync(timBash(), ["-c", `. "${duongBash(helper)}"; ${script}`, "_"], {
    encoding: "utf8", env: { ...process.env, HOME: duongBash(home), ...env },
  });
  assert.equal(r.status, 0, (r.stderr || "") + (r.stdout || ""));
  return r.stdout || "";
};
const taoLan = (ten, mtime) => {
  const d = join(home, `vltk-deploy-prod-${ten}`);
  mkdirSync(join(d, "deploy-src/backend"), { recursive: true });
  writeFileSync(join(d, "d1-before.sql"), `backup ${ten}\n`);
  writeFileSync(join(d, "deploy-src/backend/wrangler.toml"), "# src\n");
  const t = new Date(+mtime.slice(0, 4), +mtime.slice(4, 6) - 1, +mtime.slice(6, 8), +mtime.slice(8, 10), +mtime.slice(10, 12));
  utimesSync(d, t, t);
  return d;
};

// --- DRY=1: không xoá gì, không ghi log ---
const d0 = taoLan("20261118-090000", "202611180900");
chay({ DRY: "1" }, 'donDepDeployCu "$HOME"');
assert.ok(existsSync(join(d0, "deploy-src")), "DRY=1 không được xoá deploy-src");
assert.ok(existsSync(join(d0, "d1-before.sql")), "DRY=1 không được xoá backup");
assert.equal(existsSync(log), false, "DRY=1 không ghi log xoá");

// --- Ba lần deploy nối tiếp (mỗi lần một thư mục mới) ---
const lan = ["20261118-101010", "20261118-111111", "20261118-121212"];
const gio = ["202611181010", "202611181111", "202611181212"];
for (let i = 0; i < lan.length; i++) {
  taoLan(lan[i], gio[i]);
  const out = chay({ DRY: "0" }, 'donDepDeployCu "$HOME"');
  assert.ok(!out.includes("STOP"), out);
}
for (const t of lan) {
  const f = join(home, `vltk-deploy-prod-${t}/d1-before.sql`);
  assert.ok(existsSync(f), "phải còn đủ d1-before.sql: " + t);
  assert.equal(readFileSync(f, "utf8"), `backup ${t}\n`);
}
// Thư mục cũ nhất mất deploy-src; hai thư mục mới nhất còn.
assert.equal(existsSync(join(home, `vltk-deploy-prod-${lan[0]}/deploy-src`)), false, "thư mục cũ nhất bị xoá deploy-src");
assert.ok(existsSync(join(home, `vltk-deploy-prod-${lan[1]}/deploy-src`)), "hai thư mục mới nhất giữ deploy-src");
assert.ok(existsSync(join(home, `vltk-deploy-prod-${lan[2]}/deploy-src`)), "hai thư mục mới nhất giữ deploy-src");
const logs = readFileSync(log, "utf8").trim().split("\n");
assert.ok(logs.some((l) => l.includes("removed deploy-src")), "log có dòng xoá deploy-src");
assert.ok(logs.some((l) => l.includes("kept d1-before.sql")), "log có dòng giữ backup");

// --- luuBackupD1: chép sang kho ngoài, quyền 600, không ghi đè ---
const kho = join(home, "vltk-d1-archive");
const out1 = join(home, "vltk-deploy-prod-luu");
mkdirSync(out1, { recursive: true });
writeFileSync(join(out1, "d1-before.sql"), "backup lần 1\n");
chay({ DRY: "0" }, `luuBackupD1 "${duongBash(out1)}" "$HOME"`);
const dest = join(kho, "vltk-deploy-prod-luu.d1-before.sql");
assert.ok(existsSync(dest), "phải chép backup ra kho ngoài");
if (process.platform !== "win32") assert.equal(statSync(dest).mode & 0o777, 0o600, "backup lưu ngoài phải 600"); // NTFS không có mode 600
writeFileSync(join(out1, "d1-before.sql"), "backup lần 2 (khác)\n");
const out2 = chay({ DRY: "0" }, `luuBackupD1 "${duongBash(out1)}" "$HOME"`);
assert.ok(out2.includes("đã tồn tại"), out2);
assert.equal(readFileSync(dest, "utf8"), "backup lần 1\n", "không ghi đè bản đã lưu");
console.log("PASS deploy-giu-backup: 3 lần chạy vẫn đủ 3 d1-before.sql, DRY=1 không xoá, kho ngoài không ghi đè");
