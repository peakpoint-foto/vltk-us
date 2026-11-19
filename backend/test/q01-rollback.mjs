import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const tool = fileURLToPath(new URL("../../tools/kiem/q01-rollback.mjs", import.meta.url));
const self = spawnSync(process.execPath, [tool, "--self-test"], { encoding: "utf8" });
assert.equal(self.status, 0, self.stderr || self.stdout);
assert.match(self.stdout, /self-test PASS/);

const wait = spawnSync(process.execPath, [tool], { encoding: "utf8", env: { ...process.env, Q01_ARTIFACT_DIR: "" } });
assert.equal(wait.status, 0);
assert.match(wait.stdout, /WAIT.*NOT PROVEN/);
const req = spawnSync(process.execPath, [tool, "--require"], { encoding: "utf8", env: { ...process.env, Q01_ARTIFACT_DIR: "" } });
assert.equal(req.status, 2, "WAIT + --require phải exit 2");

console.log("q01-rollback: self-test PASS + artifact WAIT");
