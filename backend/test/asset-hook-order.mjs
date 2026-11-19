import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const helper = join(root, "tools/deploy/asset-gate.sh");
const scripts = [
  "prod-candidate-5.sh",
  "staging-candidate-1.sh",
  "staging-candidate-2.sh",
  "staging-candidate-3.sh",
  "staging-candidate-4.sh",
].map((f) => join(root, "tools/deploy", f));

for (const f of [helper, ...scripts]) {
  const r = spawnSync("bash", ["-n", f], { encoding: "utf8" });
  assert.equal(r.status, 0, `${f} lỗi cú pháp: ${r.stderr}`);
}

const helperText = readFileSync(helper, "utf8");
assert.match(helperText, /ASSET_GATE_VERSION=1/, "helper phải có version manifest");
assert.match(helperText, /kiem-asset-404\.mjs/, "helper phải gọi gate G03");
assert.match(helperText, /asset-allow\.txt/, "helper phải dùng allowlist G03");

for (const f of scripts) {
  const text = readFileSync(f, "utf8");
  const archive = text.indexOf("git archive HEAD");
  const gate = text.indexOf('kiemAssetTruocDeploy "$DEPLOY"');
  const backup = text.indexOf("d1 export");
  const deploy = text.indexOf("wrangler deploy");
  assert.ok(archive >= 0, `${f} thiếu git archive`);
  assert.ok(gate > archive, `${f} phải gọi asset gate sau khi đóng gói`);
  assert.ok(backup > gate, `${f} phải chạy asset gate trước backup D1`);
  assert.ok(deploy < 0 || deploy > gate, `${f} phải chạy asset gate trước deploy`);
  assert.match(text, /asset-gate\.sh/, `${f} phải source helper dùng chung`);
}

const khu = mkdtempSync(join(tmpdir(), "asset-hook-"));
const dir = join(khu, "deploy");
const overlay = join(khu, "overlay");
const payload = join(khu, "payload");
const write = (p, s) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, s);
};
mkdirSync(overlay, { recursive: true });
write(join(dir, "src/game/x.css"), "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/data/x.json)}");
write(join(dir, "assets/ui/a.png"), "AAA");
write(join(dir, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
write(join(payload, "assets/ui/a.png"), "AAA");
write(join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');

const run = (d = dir, o = overlay, p = payload, allow = "") =>
  spawnSync("bash", ["-c", 'source "$1"; kiemAssetTruocDeploy "$2" "$3" "$4" "$5"; echo "RC=$?"', "bash", helper, d, o, p, allow], { encoding: "utf8" });

let r = run();
assert.match(r.stdout, /asset gate version 1/, "helper phải in version");
assert.match(r.stdout, /RC=0/, "bundle đủ phải qua: " + r.stdout + r.stderr);

rmSync(join(dir, "assets/ui/a.png"));
rmSync(join(payload, "assets/ui/a.png"));
r = run();
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu asset phải dừng");
assert.match(r.stdout, /MISSING assets\/ui\/a\.png/);
write(join(dir, "assets/ui/a.png"), "AAA");
write(join(payload, "assets/ui/a.png"), "AAA");

write(join(payload, "assets/ui/a.png"), "ZZZ");
r = run();
assert.match(r.stdout + r.stderr, /RC=1/, "payload lệch sha phải dừng");
assert.match(r.stdout, /CONFLICT assets\/ui\/a\.png/);
write(join(payload, "assets/ui/a.png"), "AAA");

write(join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png","x":1}');
r = run();
assert.match(r.stdout + r.stderr, /RC=1/, "JSON lệch strict phải dừng");
assert.match(r.stdout, /JSON-DIFF assets\/data\/x\.json/);
write(join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');

r = run(dir, overlay, join(khu, "khong-co-payload"));
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu payload phải dừng");
assert.match(r.stdout, /thiếu payload/);

r = run(dir, overlay, payload, join(khu, "khong-co-allow.txt"));
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu allowlist phải dừng");
assert.match(r.stdout, /thiếu allowlist/);

const khu2 = mkdtempSync(join(tmpdir(), "asset-hook-copy-"));
mkdirSync(join(khu2, "tools/deploy"), { recursive: true });
const helperCopy = join(khu2, "tools/deploy/asset-gate.sh");
copyFileSync(helper, helperCopy);
r = spawnSync("bash", ["-c", 'source "$1"; kiemAssetTruocDeploy "$2" "$3" "$4"; echo "RC=$?"', "bash", helperCopy, dir, overlay, payload], { encoding: "utf8" });
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu tool phải dừng");
assert.match(r.stdout, /thiếu tools\/kiem\/kiem-asset-404\.mjs/);

rmSync(khu, { recursive: true, force: true });
rmSync(khu2, { recursive: true, force: true });
console.log("asset-hook-order: PASS");
