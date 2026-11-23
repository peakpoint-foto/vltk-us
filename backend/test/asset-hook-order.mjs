import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { timBash } from "../../tools/tim-bash.mjs";

const bash = timBash();

const root = fileURLToPath(new URL("../../", import.meta.url));
const helper = join(root, "tools/deploy/asset-gate.sh");
const manifestFile = join(root, "tools/deploy/asset-manifest.json");
const gateFile = join(root, "tools/kiem/kiem-asset-404.mjs");
const allowFile = join(root, "tools/deploy/asset-allow.txt");
const hashPayload = join(root, "tools/deploy/hash-payload.mjs");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const WEBP = Buffer.from("RIFF\0\0\0\0WEBP\0\0\0\0");
const scripts = [
  "prod-candidate-5.sh",
  "staging-candidate-1.sh",
  "staging-candidate-2.sh",
  "staging-candidate-3.sh",
  "staging-candidate-4.sh",
].map((f) => join(root, "tools/deploy", f));

for (const f of [helper, ...scripts]) {
  const r = spawnSync(bash, ["-n", f], { encoding: "utf8" });
  assert.equal(r.status, 0, `${f} lỗi cú pháp: ${r.stderr}`);
}

const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
assert.equal(manifest.version, 1, "manifest version");
assert.equal(manifest.payloadMinFiles, 22993, "manifest payloadMinFiles");
assert.match(manifest.payloadSha256, /^[0-9a-f]{64}$/, "manifest payloadSha256");
assert.equal(manifest.gateSha256, sha(gateFile), "manifest phải pin gate sha");
assert.equal(manifest.allowlistSha256, sha(allowFile), "manifest phải pin allowlist sha");

const helperText = readFileSync(helper, "utf8");
assert.match(helperText, /ASSET_GATE_VERSION=1/, "helper phải có version manifest");
assert.match(helperText, /ASSET_GATE_DIR=/, "helper phải giữ root tuyệt đối lúc source");
assert.match(helperText, /kiem-asset-404\.mjs/, "helper phải gọi gate G03");
assert.match(helperText, /asset-allow\.txt/, "helper phải dùng allowlist G03");
assert.match(helperText, /asset-manifest\.json/, "helper phải dùng manifest G04");
assert.match(helperText, /hash-payload\.mjs/, "helper phải pin payload hash");
assert.match(helperText, /--packaged/, "helper phải kiểm packaged tree");

for (const f of scripts) {
  const text = readFileSync(f, "utf8");
  const archive = text.indexOf("git archive HEAD");
  const gate = text.indexOf('kiemAssetTruocDeploy "$DEPLOY"');
  const backup = text.indexOf("d1 export");
  const deploy = text.indexOf("deploy --config");
  assert.ok(archive >= 0, `${f} thiếu git archive`);
  assert.ok(gate > archive, `${f} phải gọi asset gate sau khi đóng gói`);
  assert.ok(backup > gate, `${f} phải chạy asset gate trước backup D1`);
  assert.ok(deploy > gate, `${f} phải chạy asset gate trước deploy`);
  assert.match(text, /set -euo pipefail/, `${f} phải fail-fast`);
  assert.match(text, /kiemAssetTruocDeploy[^\n]*\|\| die/, `${f} phải dừng khi gate fail`);
  assert.match(text, /asset-gate\.sh/, `${f} phải source helper dùng chung`);
  assert.match(text, /asset-manifest\.json/, `${f} phải guard manifest`);
  assert.match(text, /hash-payload\.mjs/, `${f} phải guard hash-payload`);
}

const khu = mkdtempSync(join(tmpdir(), "asset-hook-"));
const dir = join(khu, "deploy");
const overlay = join(khu, "overlay");
const payload = join(khu, "payload");
const write = (p, s) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, s);
};
mkdirSync(join(overlay, "assets"), { recursive: true });
write(join(dir, "index.html"), "<html></html>");
write(join(dir, "src/game/x.css"), "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/data/x.json)}");
write(join(dir, "assets/ui/a.png"), PNG);
write(join(dir, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
write(join(payload, "assets/ui/a.png"), PNG);
write(join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');

const testRoot = join(khu, "test-root");
mkdirSync(join(testRoot, "tools/deploy"), { recursive: true });
mkdirSync(join(testRoot, "tools/kiem"), { recursive: true });
const helperTest = join(testRoot, "tools/deploy/asset-gate.sh");
const gateTest = join(testRoot, "tools/kiem/kiem-asset-404.mjs");
const allowTest = join(testRoot, "tools/deploy/asset-allow.txt");
const hashTest = join(testRoot, "tools/deploy/hash-payload.mjs");
copyFileSync(helper, helperTest);
copyFileSync(gateFile, gateTest);
copyFileSync(allowFile, allowTest);
copyFileSync(hashPayload, hashTest);
const payloadHash = spawnSync(process.execPath, [hashPayload, payload], { encoding: "utf8" }).stdout.trim();
assert.match(payloadHash, /^[0-9a-f]{64}$/, "fixture payload hash");
const testManifest = join(testRoot, "tools/deploy/asset-manifest.json");
const payloadDigest = (p = payload) => spawnSync(process.execPath, [hashPayload, p], { encoding: "utf8" }).stdout.trim();
const setPayloadHash = () => write(testManifest, JSON.stringify({
  version: 1,
  payloadMinFiles: 1,
  payloadSha256: payloadDigest(),
  gateSha256: sha(gateTest),
  allowlistSha256: sha(allowTest),
}));
setPayloadHash();

const run = (d = dir, o = overlay, p = payload, allow = "") =>
  spawnSync(bash, ["-c", 'source "$1"; kiemAssetTruocDeploy "$2" "$3" "$4" "$5"; echo "RC=$?"', "bash", helperTest, d, o, p, allow], { encoding: "utf8" });

let r = run();
assert.match(r.stdout, /asset gate version 1/, "helper phải in version");
assert.match(r.stdout, /RC=0/, "bundle đủ phải qua: " + r.stdout + r.stderr);

const cwdLech = spawnSync(bash, ["-c", 'source "$1"; cd /; kiemAssetTruocDeploy "$2" "$3" "$4"; echo "RC=$?"', "bash", helperTest, dir, overlay, payload], { encoding: "utf8" });
assert.match(cwdLech.stdout, /RC=0/, "helper phải độc lập cwd sau khi source: " + cwdLech.stdout + cwdLech.stderr);

rmSync(join(dir, "assets/ui/a.png"));
r = run();
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu asset phải dừng");
assert.match(r.stdout, /MISSING assets\/ui\/a\.png/);
write(join(dir, "assets/ui/a.png"), PNG);

write(join(payload, "assets/ui/a.png"), Buffer.concat([PNG, Buffer.from([1])]));
setPayloadHash();
r = run();
assert.match(r.stdout + r.stderr, /RC=1/, "payload lệch sha phải dừng");
assert.match(r.stdout, /CONFLICT assets\/ui\/a\.png/);
write(join(payload, "assets/ui/a.png"), PNG);
setPayloadHash();

write(join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png","x":1}');
setPayloadHash();
r = run();
assert.match(r.stdout + r.stderr, /RC=1/, "JSON lệch strict phải dừng");
assert.match(r.stdout, /JSON-DIFF assets\/data\/x\.json/);
write(join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
setPayloadHash();

r = run(dir, overlay, join(khu, "khong-co-payload"));
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu payload phải dừng");
assert.match(r.stdout, /thiếu payload/);

r = run(dir, overlay, payload, join(khu, "khong-co-allow.txt"));
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu allowlist phải dừng");
assert.match(r.stdout, /thiếu allowlist/);

const payloadRong = join(khu, "payload-rong");
mkdirSync(join(payloadRong, "assets"), { recursive: true });
r = run(dir, overlay, payloadRong);
assert.match(r.stdout + r.stderr, /RC=1/, "payload rỗng phải dừng");
assert.match(r.stdout, /payload quá ít/);

const filler = join(khu, "payload-filler");
mkdirSync(join(filler, "assets"), { recursive: true });
for (let i = 0; i < 22993; i++) write(join(filler, `assets/f${i}.bin`), "x");
r = run(dir, overlay, filler);
assert.match(r.stdout + r.stderr, /RC=1/, "payload đủ số file nhưng sai nội dung phải dừng");
assert.match(r.stdout, /payload sha không khớp/);

rmSync(join(dir, "assets/ui/a.png"));
const caller = spawnSync(bash, ["-c", 'set -euo pipefail; source "$1"; die(){ echo "DIED"; exit 9; }; kiemAssetTruocDeploy "$2" "$3" "$4" || die; echo "AFTER"', "bash", helperTest, dir, overlay, payload], { encoding: "utf8" });
assert.equal(caller.status, 9, "caller pattern phải dừng qua || die");
assert.match(caller.stdout, /DIED/);
assert.doesNotMatch(caller.stdout, /AFTER/);
write(join(dir, "assets/ui/a.png"), PNG);

const khu2 = mkdtempSync(join(tmpdir(), "asset-hook-copy-"));
mkdirSync(join(khu2, "tools/deploy"), { recursive: true });
const helperCopy = join(khu2, "tools/deploy/asset-gate.sh");
copyFileSync(helper, helperCopy);
r = spawnSync(bash, ["-c", 'source "$1"; kiemAssetTruocDeploy "$2" "$3" "$4"; echo "RC=$?"', "bash", helperCopy, dir, overlay, payload], { encoding: "utf8" });
assert.match(r.stdout + r.stderr, /RC=1/, "thiếu tool/manifest phải dừng");
assert.match(r.stdout, /thiếu tools\/kiem\/kiem-asset-404\.mjs|thiếu manifest/);

rmSync(khu, { recursive: true, force: true });
rmSync(khu2, { recursive: true, force: true });
console.log("asset-hook-order: PASS");
