import assert from "node:assert/strict";
import { classify, route, extractReport, checkConfig, candidates } from "../../tools/harness-gate.mjs";

assert.deepEqual(checkConfig(), [], "config harness phải hợp lệ");

const tier = (f) => classify(f).tier;
assert.equal(tier([]), "T0");
assert.equal(tier(["README.md", "notes.txt"]), "T0");
assert.equal(tier(["AGENTS.md"]), "T1");
assert.equal(tier(["harness/models.json"]), "T1");
assert.equal(tier(["backend/src/loot.json"]), "T1");
assert.equal(tier(["a.js", "b.js", "c.js", "d.js"]), "T2");
for (const f of ["backend/src/economy.js", "backend/src/api/taikhoan.js", "backend/src/api/quantri.js", "backend/src/ws-session.js", "backend/src/index.js", "backend/src/util.js", "backend/src/phong/room.js", "portal/migrations/0001.sql"]) {
  assert.equal(tier([f, "a.md"]), "T3", f);
}

const ids = (r) => r.diffVerifiers.map((v) => v.role);
assert.deepEqual(ids(route(["a.js", "b.js", "c.js", "d.js"], "executor")), ["verifier-a", "verifier-b"]);
for (const author of ["executor", "orchestrator"]) {
  const r = route(["a.js", "b.js", "c.js", "d.js"], author);
  assert.ok(r.diffVerifiers.every((v) => !v.model.startsWith("anthropic/claude-sonnet-5-5")), "model Sonnet viết thì Sonnet không tự kiểm: " + author);
}
const byFallback = route(["backend/src/economy.js"], "executor", undefined, { authorModelId: "openai-codex/gpt-6.2-sol", planAuthorModelId: "anthropic/claude-sonnet-5-5" });
assert.deepEqual(ids(byFallback), ["verifier-a", "verifier-b"]);
assert.equal(byFallback.diffVerifiers[0].model.split(":")[0], "openai-codex/gpt-6.1-sol", "tác giả là gpt-6.2-sol thì verifier-a phải chuyển sang gpt-6.1-sol");
assert.ok(byFallback.planVerifiers.every((v) => v.model.split(":")[0] !== "anthropic/claude-sonnet-5-5"), "plan do Sonnet viết không được Sonnet kiểm");
for (const role of ["verifier-a", "verifier-b"]) {
  assert.ok(candidates(role, "anthropic/claude-sonnet-5-5").every((m) => m.id !== "anthropic/claude-sonnet-5-5"));
}

assert.deepEqual(classify(["x"], [".env", ".env.example", "k.pem", ".dev.vars", "a/node_modules/x"]).forbidden, [".env", "k.pem", ".dev.vars", "a/node_modules/x"]);
assert.deepEqual(classify(["backend/wrangler.toml", "_headers", "a.js"]).confirm, ["backend/wrangler.toml", "_headers"]);

const ok = '{"verdict":"approve","findings":[]}';
assert.equal(extractReport("lời dẫn {x} " + ok + " đuôi").verdict, "approve");
assert.equal(extractReport('{"findings":[]}'), null, "thiếu verdict");
assert.equal(extractReport('{"verdict":"approve","findings":[{"severity":"x","reason":"r"}]}'), null, "severity sai");
assert.equal(extractReport('{"verdict":"maybe","findings":[]}'), null);
assert.equal(extractReport("không có json"), null);

console.log("PASS harness-gate");
