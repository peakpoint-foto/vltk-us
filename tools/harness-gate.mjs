import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, "harness", p), "utf8"));
const models = readJson("models.json");
const policy = readJson("policy.json");
const RUNS = join(ROOT, "logs", "runs.jsonl");
const MAX_DIFF_CHARS = 400000;
const SEVERITIES = new Set(["blocker", "concern", "nit"]);
const VERDICTS = new Set(["approve", "changes"]);
const RESULTS = new Set(["ok", "fix", "fail"]);

const sel = (m) => `${m.id}:${m.variant}`;

export function candidates(role, excludeModelId = null) {
  const r = models.roles[role];
  if (!r) throw new Error(`role không tồn tại: ${role}`);
  return [r.use, ...r.fallback]
    .map((k) => ({ key: k, ...models.models[k] }))
    .filter((m) => m.id && models.providers[m.provider]?.status === "connected" && m.id !== excludeModelId);
}

export function resolveRole(role) {
  const c = candidates(role);
  if (!c.length) throw new Error(`role ${role}: không có model nào khả dụng`);
  return c[0];
}

export function checkConfig() {
  const errors = [];
  for (const [name, m] of Object.entries(models.models)) {
    if (!models.providers[m.provider]) errors.push(`model ${name}: provider ${m.provider} chưa khai báo`);
  }
  for (const [role, r] of Object.entries(models.roles)) {
    for (const key of [r.use, ...r.fallback]) {
      if (!models.models[key]) errors.push(`role ${role}: model ${key} chưa khai báo`);
    }
  }
  for (const [tier, t] of Object.entries(policy.tiers)) {
    for (const role of [t.plan, ...t.planVerifiers, ...t.diffVerifiers].filter(Boolean)) {
      if (!models.roles[role]) errors.push(`tier ${tier}: role ${role} chưa khai báo`);
    }
  }
  if (errors.length) return errors;
  for (const role of Object.keys(models.roles)) {
    if (!candidates(role).length) errors.push(`role ${role}: không có model nào khả dụng`);
  }
  if (errors.length) return errors;
  const fams = (role) => new Set(candidates(role).map((m) => m.family));
  const overlap = (x, y) => [...x].some((f) => y.has(f));
  // Executor: chỉ họ của model chính; fallback bị loại theo id lúc route() (noSelfReview).
  const ex = new Set([candidates("executor")[0].family]), a = fams("verifier-a"), b = fams("verifier-b");
  const ind = models.independence;
  if (ind.verifiersMustDifferFromExecutorFamily && (overlap(a, ex) || overlap(b, ex))) errors.push("verifier (kể cả fallback) cùng họ với executor");
  if (ind.verifiersMustDifferFromEachOtherFamily && overlap(a, b)) errors.push("verifier-a và verifier-b (kể cả fallback) cùng họ");
  return errors;
}

const matchesPath = (f, p) => f === p || (p.endsWith("/") && f.startsWith(p));

export function classify(files, forbiddenFiles = files) {
  const forbidden = forbiddenFiles.filter((f) => policy.forbiddenPathPatterns.some((p) => new RegExp(p).test(f)));
  const sensitive = files.filter((f) => policy.sensitivePaths.some((p) => matchesPath(f, p)));
  const confirm = files.filter((f) => policy.confirmFirstPaths.includes(f));
  const trivial =
    files.length > 0 &&
    files.every(
      (f) => policy.trivialOnly.some((p) => new RegExp(p).test(f)) && !policy.trivialExclude.some((p) => new RegExp(p).test(f)),
    );
  const tier = !files.length ? "T0" : sensitive.length ? "T3" : trivial ? "T0" : files.length >= 4 ? "T2" : "T1";
  return { forbidden, sensitive, confirm, trivial, tier };
}

export function route(files, authorRole = "executor", forbiddenFiles = files, opts = {}) {
  const c = classify(files, forbiddenFiles);
  const t = policy.tiers[c.tier];
  const pick = (roles, authorId) =>
    roles
      .map((role) => ({ role, usable: candidates(role, authorId) }))
      .filter((x) => x.usable.length)
      .map((x) => ({ role: x.role, model: sel(x.usable[0]) }));
  const planAuthorId = opts.planAuthorModelId ?? (t.plan ? resolveRole(t.plan).id : null);
  const diffAuthorId = opts.authorModelId ?? (authorRole ? resolveRole(authorRole).id : null);
  return {
    ...c,
    executor: { role: "executor", model: sel(resolveRole("executor")) },
    plan: t.plan ? { role: t.plan, model: sel(resolveRole(t.plan)) } : null,
    planVerifiers: pick(t.planVerifiers, planAuthorId),
    diffVerifiers: pick(t.diffVerifiers, diffAuthorId),
    requiredDiffVerifiers: t.diffVerifiers.length,
    parallel: t.diffVerifiers.length > 1,
  };
}

const gitRaw = (...a) => execFileSync("git", a, { encoding: "utf8", cwd: ROOT, maxBuffer: 1 << 28 });
const git = (...a) => gitRaw(...a).trim();

function diffFiles(base, filter) {
  const a = ["diff", "--name-only", "-z", "--no-renames"];
  if (filter) a.push(`--diff-filter=${filter}`);
  a.push(`${base}...HEAD`);
  return gitRaw(...a).split("\0").filter(Boolean);
}

const currentBranch = () => process.env.GITHUB_HEAD_REF || git("rev-parse", "--abbrev-ref", "HEAD");

function appendLog(row) {
  mkdirSync(dirname(RUNS), { recursive: true });
  appendFileSync(RUNS, JSON.stringify(row) + "\n");
  return row;
}

function readRuns() {
  if (!existsSync(RUNS)) return [];
  return readFileSync(RUNS, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

function parseArgs(args) {
  const flags = {};
  const pos = [];
  for (const a of args) {
    const m = a.match(/^--([a-z-]+)=(.*)$/);
    if (m) flags[m[1]] = m[2];
    else pos.push(a);
  }
  return { flags, pos };
}

function cmdConfig() {
  const errs = checkConfig();
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  for (const role of Object.keys(models.roles)) {
    const m = resolveRole(role);
    console.log(`${role.padEnd(14)} -> ${sel(m)}${m.listed ? "" : " (không có trong omp models)"}`);
  }
  const failing = new Set(Object.entries(models.providers).filter(([, pr]) => pr.health === "failing").map(([n]) => n));
  for (const name of failing) console.log(`CẢNH BÁO: provider ${name} đang lỗi gọi (health=failing): ${models.providers[name].note ?? ""}`);
  for (const role of Object.keys(models.roles)) {
    if (candidates(role).every((m) => failing.has(m.provider))) console.log(`CẢNH BÁO: role ${role} KHÔNG CHẠY ĐƯỢC (mọi model đều thuộc provider đang lỗi)`);
  }
}

function cmdCheck(args) {
  const { flags, pos } = parseArgs(args);
  const base = pos[0] ?? "origin/main";
  const errs = checkConfig();
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  const problems = [];
  const branch = currentBranch();
  if (policy.protectedBranches.includes(branch)) problems.push(`đang ở nhánh bảo vệ: ${branch}`);
  else if (!new RegExp(policy.branchPattern).test(branch)) problems.push(`tên nhánh sai quy ước: ${branch}`);
  const files = diffFiles(base);
  const r = route(files, flags.author ?? "executor", diffFiles(base, "ACMRT"), { authorModelId: flags["author-model"], planAuthorModelId: flags["plan-author-model"] });
  console.log(`tier=${r.tier} files=${files.length}`);
  if (r.plan) console.log(`plan:    ${r.plan.role} ${r.plan.model}`);
  if (r.planVerifiers.length) console.log(`kiểm plan: ${r.planVerifiers.map((v) => `${v.role} ${v.model}`).join(" ∥ ")}`);
  console.log(`code:    ${r.executor.role} ${r.executor.model}`);
  if (r.diffVerifiers.length) console.log(`kiểm diff: ${r.diffVerifiers.map((v) => `${v.role} ${v.model}`).join(r.parallel ? " ∥ " : ", ")}`);
  if (r.diffVerifiers.length < r.requiredDiffVerifiers) console.log(`cảnh báo: chỉ ${r.diffVerifiers.length}/${r.requiredDiffVerifiers} verifier độc lập (đã loại verifier trùng model tác giả)`);
  if (r.sensitive.length) console.log(`nhạy cảm: ${r.sensitive.join(", ")}`);
  const confirmed = new Set((flags.confirm ?? "").split(",").filter(Boolean));
  const pending = r.confirm.filter((f) => !confirmed.has(f));
  if (r.forbidden.length) problems.push(`file bị cấm: ${r.forbidden.join(", ")}`);
  if (pending.length) problems.push(`cần người xác nhận trước (truyền --confirm=<file,...> sau khi được duyệt): ${pending.join(", ")}`);
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
}

function cmdLog(args) {
  const { flags, pos } = parseArgs(args);
  const [role, task, result, tokens = "0", cost = "0"] = pos;
  if (!role || !task || !RESULTS.has(result)) { console.error("dùng: log <role> <task-id> <ok|fix|fail> [tokens] [usd] [--model=<id:variant>]"); process.exit(2); }
  const t = Number(tokens), u = Number(cost);
  if (!Number.isFinite(t) || !Number.isFinite(u)) { console.error("tokens và usd phải là số"); process.exit(2); }
  const model = flags.model ?? sel(resolveRole(role));
  console.log(JSON.stringify(appendLog({ ts: new Date().toISOString(), role, model, task, result, tokens: t, usd: u })));
}

function cmdReport() {
  const by = new Map();
  for (const r of readRuns()) {
    const k = `${r.role} ${r.model}`;
    const a = by.get(k) ?? { n: 0, ok: 0, fix: 0, fail: 0, tokens: 0, usd: 0 };
    a.n++; a[r.result] = (a[r.result] ?? 0) + 1; a.tokens += r.tokens; a.usd += r.usd;
    by.set(k, a);
  }
  if (!by.size) { console.log("chưa có log"); return; }
  for (const [k, a] of by) console.log(`${k}  n=${a.n} ok=${a.ok} fix=${a.fix} fail=${a.fail} tokens=${a.tokens} usd=${a.usd.toFixed(3)}`);
}

function killTree(p) {
  if (process.platform === "win32") {
    try { execFileSync("taskkill", ["/pid", String(p.pid), "/t", "/f"], { stdio: "ignore" }); } catch {}
  } else p.kill("SIGKILL");
}

function runOmp(model, promptFile, tools, timeoutMs) {
  return new Promise((done) => {
    const args = ["-p", "--no-session", "--no-extensions", "--no-skills", "--no-lsp", "--model", sel(model), "--thinking", model.variant, "--tools", tools, `@${promptFile}`];
    let stdout = "", stderr = "", settled = false;
    const finish = (code) => { if (!settled) { settled = true; clearTimeout(timer); done({ code, stdout, stderr }); } };
    const p = spawn("omp", args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const timer = setTimeout(() => { killTree(p); finish(-2); }, timeoutMs);
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => (stderr += d));
    p.on("error", () => finish(-1));
    p.on("close", (code) => finish(code));
  });
}

export function extractReport(text) {
  for (let i = text.indexOf("{"); i !== -1 && i < text.length; i = text.indexOf("{", i + 1)) {
    let depth = 0, inStr = false, esc = false;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) {
        try {
          const o = JSON.parse(text.slice(i, j + 1));
          if (VERDICTS.has(o.verdict) && Array.isArray(o.findings) && o.findings.every((f) => f && SEVERITIES.has(f.severity) && typeof f.reason === "string")) return o;
        } catch {}
        break;
      }
    }
  }
  return null;
}

async function cmdPing() {
  const dir = mkdtempSync(join(tmpdir(), "harness-ping-"));
  const f = join(dir, "ping.txt");
  writeFileSync(f, "Trả lời đúng một từ: OK");
  const seen = new Set();
  let bad = 0;
  for (const role of Object.keys(models.roles)) {
    for (const m of candidates(role)) {
      if (seen.has(sel(m))) continue;
      seen.add(sel(m));
      const t0 = Date.now();
      const { code, stdout, stderr } = await runOmp(m, f, "read", 120000);
      const ok = code === 0 && /\bOK\b/.test(stdout);
      if (!ok) bad++;
      console.log(`${ok ? "OK  " : "FAIL"} ${sel(m)} (${role}) ${Math.round((Date.now() - t0) / 1000)}s${ok ? "" : ` :: code=${code} ${(stdout + stderr).replace(/\s+/g, " ").slice(-160)}`}`);
    }
  }
  if (bad) process.exit(1);
}

const VERIFY_RULES = `Bạn là verifier độc lập. Chỉ đọc, không sửa file. Kiểm diff dưới đây theo AGENTS.md của repo (phạm vi, quy ước, vùng nhạy cảm, lỗi logic, edge case, thiếu test).
Trả lời CHỈ một khối JSON, không văn bản khác:
{"verdict":"approve|changes","findings":[{"severity":"blocker|concern|nit","file":"...","line":0,"reason":"..."}]}
blocker = không được merge. Không bịa lỗi; không có vấn đề thì findings=[].`;

async function verifyOne(role, prompt, dir, authorId) {
  const f = join(dir, `${role}.txt`);
  writeFileSync(f, prompt);
  for (const m of candidates(role, authorId)) {
    const { code, stdout } = await runOmp(m, f, "read,grep,glob,find", 900000);
    const rep = code === 0 ? extractReport(stdout) : null;
    if (rep) return { role, model: sel(m), verdict: rep.verdict, findings: rep.findings };
    console.error(`${role}: ${sel(m)} thất bại hoặc trả sai định dạng (code=${code}), thử model dự phòng`);
  }
  return { role, model: null, verdict: "error", findings: [{ severity: "blocker", file: "-", line: 0, reason: "không verifier nào trả kết quả hợp lệ" }] };
}

async function cmdVerify(args) {
  const { flags, pos } = parseArgs(args);
  const base = pos[0] ?? "origin/main";
  const authorRole = flags.author ?? "executor";
  const files = diffFiles(base);
  if (!files.length) { console.log("không có thay đổi so với " + base); return; }
  const authorId = flags["author-model"] ?? resolveRole(authorRole).id;
  const r = route(files, authorRole, diffFiles(base, "ACMRT"), { authorModelId: authorId });
  if (!r.requiredDiffVerifiers) { console.log(`tier=${r.tier}: không cần verifier`); return; }
  if (!r.diffVerifiers.length) { console.error(`tier=${r.tier}: không còn verifier độc lập sau khi loại model tác giả (${authorRole})`); process.exit(1); }
  const short = r.diffVerifiers.length < r.requiredDiffVerifiers;
  if (short) console.error(`${r.tier === "T3" ? "THIẾU" : "cảnh báo"}: chỉ ${r.diffVerifiers.length}/${r.requiredDiffVerifiers} verifier độc lập`);
  if (short && r.tier === "T3") process.exit(1);
  const diff = gitRaw("diff", "--no-renames", `${base}...HEAD`);
  if (diff.length > MAX_DIFF_CHARS) { console.error(`diff quá lớn (${diff.length} ký tự > ${MAX_DIFF_CHARS}): tách task nhỏ hơn, verifier không được kiểm một phần diff`); process.exit(2); }
  let tests = "";
  if (flags["test-log"]) tests = `\n\nKết quả test:\n${readFileSync(flags["test-log"], "utf8").slice(-20000)}`;
  const prompt = `${VERIFY_RULES}\n\ntier=${r.tier}\nfile: ${files.join(", ")}${tests}\n\n${diff}`;
  const dir = mkdtempSync(join(tmpdir(), "harness-verify-"));
  const res = await Promise.all(r.diffVerifiers.map((v) => verifyOne(v.role, prompt, dir, authorId)));
  let blockers = 0;
  for (const x of res) {
    console.log(`== ${x.role} ${x.model ?? "-"} verdict=${x.verdict}`);
    for (const f of x.findings) {
      if (f.severity === "blocker") blockers++;
      console.log(`  [${f.severity}] ${f.file}:${f.line} ${f.reason}`);
    }
    appendLog({ ts: new Date().toISOString(), role: x.role, model: x.model ?? "none", task: `verify-${r.tier}`, result: x.verdict === "approve" ? "ok" : x.verdict === "error" ? "fail" : "fix", tokens: 0, usd: 0 });
  }
  console.log(blockers ? `CHẶN: ${blockers} blocker` : "không có blocker");
  if (blockers) process.exit(1);
}

const AGENT_TOOLS = {
  planner: "read, grep, glob, find, edit, write",
  "planner-lite": "read, grep, glob, find, edit, write",
  "verifier-a": "read, grep, glob, find",
  "verifier-b": "read, grep, glob, find",
};

function cmdSyncAgents() {
  const dir = join(ROOT, ".omp", "agents");
  mkdirSync(dir, { recursive: true });
  for (const [role, r] of Object.entries(models.roles)) {
    if (role === "orchestrator") continue;
    const list = candidates(role).map(sel);
    const tools = AGENT_TOOLS[role] ? `tools: ${AGENT_TOOLS[role]}\n` : "";
    const body = `---\nname: ${role}\ndescription: ${r.purpose}\nmodel: [${list.map((x) => JSON.stringify(x)).join(", ")}]\n${tools}---\n\nVai trò ${role} trong harness vltk-us. Làm theo AGENTS.md ở gốc repo. Chỉ thực hiện đúng việc được giao.\n`;
    writeFileSync(join(dir, `${role}.md`), body);
    console.log(`${role}.md -> ${list.join(" | ")}`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [cmd = "check", ...rest] = process.argv.slice(2);
  if (cmd === "config") cmdConfig();
  else if (cmd === "check") cmdCheck(rest);
  else if (cmd === "log") cmdLog(rest);
  else if (cmd === "report") cmdReport();
  else if (cmd === "ping") await cmdPing();
  else if (cmd === "verify") await cmdVerify(rest);
  else if (cmd === "sync-agents") cmdSyncAgents();
  else { console.error("lệnh: config | check [base] [--author=role] [--author-model=id] [--plan-author-model=id] [--confirm=f,...] | log | report | ping | verify [base] [--author=role] [--author-model=id] [--test-log=file] | sync-agents"); process.exit(2); }
}
