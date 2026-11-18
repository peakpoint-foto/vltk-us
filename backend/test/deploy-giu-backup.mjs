// R7/D8 — dọn thư mục deploy cũ chỉ xoá deploy-src, GIỮ d1-before.sql; DRY=1 không xoá gì.
// Chạy "3 lần deploy" giả rồi kiểm đủ 3 file backup.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const helper = join(ROOT, "tools/deploy/don-dep-deploy-cu.sh");
const home = mkdtempSync(join(tmpdir(), "vltk-deploy-"));
const log = join(home, "vltk-deploy-cleanup.log");
const lan = ["20261118-101010", "20261118-111111", "20261118-121212"];
for (const t of lan) {
  const d = join(home, `vltk-deploy-prod-${t}`);
  mkdirSync(join(d, "deploy-src/backend"), { recursive: true });
  writeFileSync(join(d, "d1-before.sql"), `backup ${t}\n`);
  writeFileSync(join(d, "deploy-src/backend/wrangler.toml"), "# src\n");
}
// mtime tăng dần theo thứ tự deploy
spawnSync("touch", ["-t", "202611181010", join(home, `vltk-deploy-prod-${lan[0]}`)]);
spawnSync("touch", ["-t", "202611181111", join(home, `vltk-deploy-prod-${lan[1]}`)]);
spawnSync("touch", ["-t", "202611181212", join(home, `vltk-deploy-prod-${lan[2]}`)]);

const chay = (env) => {
  const r = spawnSync("bash", ["-c", `. "${helper}"; donDepDeployCu "$1"`, "_", home], {
    encoding: "utf8", env: { ...process.env, HOME: home, ...env },
  });
  assert.equal(r.status, 0, (r.stderr || "") + (r.stdout || ""));
  return r.stdout || "";
};

chay({ DRY: "1" });
for (const t of lan) {
  assert.ok(existsSync(join(home, `vltk-deploy-prod-${t}/deploy-src`)), "DRY=1 không được xoá deploy-src");
  assert.ok(existsSync(join(home, `vltk-deploy-prod-${t}/d1-before.sql`)), "DRY=1 không được xoá backup");
}
assert.equal(existsSync(log), false, "DRY=1 không ghi log xoá");

chay({ DRY: "0" });
for (const t of lan) {
  assert.ok(existsSync(join(home, `vltk-deploy-prod-${t}/d1-before.sql`)), "phải còn đủ 3 file d1-before.sql: " + t);
  assert.equal(readFileSync(join(home, `vltk-deploy-prod-${t}/d1-before.sql`), "utf8"), `backup ${t}\n`);
}
assert.ok(existsSync(join(home, `vltk-deploy-prod-${lan[0]}/deploy-src`)) === false, "thư mục cũ nhất bị xoá deploy-src");
assert.ok(existsSync(join(home, `vltk-deploy-prod-${lan[1]}/deploy-src`)), "hai thư mục mới nhất giữ deploy-src");
assert.ok(existsSync(join(home, `vltk-deploy-prod-${lan[2]}/deploy-src`)), "hai thư mục mới nhất giữ deploy-src");
const logs = readFileSync(log, "utf8").trim().split("\n");
assert.equal(logs.length, 2, "log ghi 1 lần xoá + 1 lần giữ backup");
assert.ok(logs.some((l) => l.includes("removed deploy-src")), "log có dòng xoá deploy-src");
assert.ok(logs.some((l) => l.includes("kept d1-before.sql")), "log có dòng giữ backup");
console.log("PASS deploy-giu-backup: 3 lần chạy vẫn đủ 3 d1-before.sql, DRY=1 không xoá");
