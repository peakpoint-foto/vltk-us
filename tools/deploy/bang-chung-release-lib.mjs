import { createHash, createHmac, randomBytes } from "node:crypto";
import {
  closeSync,
  constants,
  fchmodSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { BO } from "../bo-core.mjs";
import { PC_TESTS } from "../bo-pc.mjs";

export const DINH_DANG = "vltk-release-gate";
export const PHIEN_BAN = 1;
export const HAI_KIEM_TRA_THEM = Object.freeze(["phong", "smoke"]);
export const SKIP_DUOC_DUYET = Object.freeze(["phong", "smoke"]);
export const PORTAL_TOI_THIEU = 125;
export const LENH = Object.freeze({
  backend: "node tools/chay-tat-ca-test.mjs",
  portal: (files) => `node --import ./backend/test/register.mjs --test --test-reporter=tap ${files.join(" ")}`,
});

const SHA_RE = /^[0-9a-f]{40}$/;
const HASH_RE = /^[0-9a-f]{64}$/;
const NODE_RE = /^v(\d+)\.\d+\.\d+$/;

const laObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const laInt = (v) => Number.isInteger(v) && v >= 0;

export function hashRegistry(names) {
  return createHash("sha256").update([...names].sort().join("\n")).digest("hex");
}

export function dsPortal(root) {
  return readdirSync(join(root, "portal/test"))
    .filter((f) => f.endsWith(".test.mjs"))
    .sort()
    .map((f) => `portal/test/${f}`);
}

const MO_RD = constants.O_RDONLY | (constants.O_NOFOLLOW || 0);
const MO_TAO = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW || 0);

export function docKhoaManifest(file, { tao = false } = {}) {
  let fd;
  try {
    fd = openSync(file, MO_RD);
  } catch (e) {
    if (e.code !== "ENOENT") {
      throw new Error(`không đọc được khóa manifest ${file}: ${e.code || e.message}`);
    }
    if (!tao) {
      throw new Error(`thiếu khóa manifest ${file}; chạy generator trên máy này hoặc đặt RELEASE_GATE_KEY`);
    }
    mkdirSync(dirname(file), { recursive: true });
    const khoa = randomBytes(32).toString("hex");
    let taoFd;
    let daTao = false;
    try {
      taoFd = openSync(file, MO_TAO, 0o600);
      daTao = true;
      writeSync(taoFd, `${khoa}\n`);
      fchmodSync(taoFd, 0o600);
    } catch (e2) {
      if (e2.code === "EEXIST") return docKhoaManifest(file);
      if (daTao) {
        try {
          unlinkSync(file);
        } catch {}
      }
      throw new Error(`không tạo được khóa manifest ${file}: ${e2.code || e2.message}`);
    } finally {
      if (taoFd !== undefined) closeSync(taoFd);
    }
    return docKhoaManifest(file);
  }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) throw new Error(`khóa manifest ${file} phải là regular file`);
    if (typeof process.getuid === "function" && st.uid !== process.getuid()) {
      throw new Error(`khóa manifest ${file} phải thuộc user hiện tại`);
    }
    if ((st.mode & 0o777) !== 0o600) {
      throw new Error(`khóa manifest ${file} phải có quyền 600`);
    }
    const khoa = readFileSync(fd, "utf8").trim();
    if (!HASH_RE.test(khoa)) throw new Error(`khóa manifest ${file} không hợp lệ`);
    return khoa;
  } finally {
    closeSync(fd);
  }
}

function chuanHoa(v) {
  if (Array.isArray(v)) return v.map(chuanHoa);
  if (v !== null && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = chuanHoa(v[k]);
    return out;
  }
  return v;
}

export function kyManifest(m, khoa) {
  const than = { ...m };
  delete than.proof;
  const value = createHmac("sha256", khoa).update(JSON.stringify(chuanHoa(than))).digest("hex");
  return { ...m, proof: { alg: "hmac-sha256", value } };
}

export function kiemChuKy(m, khoa) {
  const than = { ...m };
  delete than.proof;
  const value = createHmac("sha256", khoa).update(JSON.stringify(chuanHoa(than))).digest("hex");
  return value === m?.proof?.value;
}

export function taoRegistry(bo = BO, pc = PC_TESTS) {
  for (const [ten, ds] of [["BO", bo], ["PC", pc]]) {
    if (!Array.isArray(ds) || ds.some((n) => typeof n !== "string" || !n)) {
      throw new Error(`danh sách ${ten} có tên không hợp lệ`);
    }
    if (new Set(ds).size !== ds.length) throw new Error(`danh sách ${ten} có tên trùng`);
  }
  const boSet = new Set(bo);
  const thieu = pc.filter((n) => !boSet.has(n));
  if (thieu.length) throw new Error(`PC test không nằm trong BO: ${thieu.join(", ")}`);
  return {
    bo: { count: bo.length, hash: hashRegistry(bo) },
    pc: { count: pc.length, hash: hashRegistry(pc) },
    core: bo.length - pc.length,
    extras: HAI_KIEM_TRA_THEM.length,
  };
}

export function taoManifestChuan({
  sha,
  branch = null,
  trackedClean = true,
  node,
  presence,
  registry,
  backend,
  portal,
  generatedAt = new Date().toISOString(),
}) {
  return {
    format: DINH_DANG,
    version: PHIEN_BAN,
    generatedAt,
    source: { sha, branch, trackedClean },
    node,
    profile: "release",
    presence: {
      pcData: presence?.pcData === true,
      clientData: presence?.clientData === true,
      portal: presence?.portal === true,
    },
    registry,
    suites: { backend, portal },
  };
}

export function docManifest(text) {
  let m;
  try {
    m = JSON.parse(text);
  } catch {
    throw new Error(
      "manifest không phải JSON hợp lệ; marker cũ 252/0/2 không được chấp nhận. "
      + "Chạy lại: node tools/deploy/ghi-bang-chung-release.mjs --out <file>",
    );
  }
  if (!laObj(m)) throw new Error("manifest phải là JSON object");
  return m;
}

function kiemKhoa(obj, ten, khoa, loi) {
  const co = Object.keys(obj);
  for (const k of khoa) if (!co.includes(k)) loi.push(`${ten}: thiếu trường ${k}`);
  for (const k of co) if (!khoa.includes(k)) loi.push(`${ten}: trường lạ ${k}`);
}

function kiemSuite(s, ten, loi) {
  if (!laObj(s)) {
    loi.push(`${ten}: phải là object`);
    return false;
  }
  kiemKhoa(s, ten, ["command", "exitCode", "pass", "fail", "skipped", "total"], loi);
  if (typeof s.command !== "string" || !s.command) loi.push(`${ten}.command không hợp lệ`);
  for (const k of ["exitCode", "pass", "fail", "total"]) {
    if (!laInt(s[k])) loi.push(`${ten}.${k} phải là số nguyên không âm`);
  }
  if (!Array.isArray(s.skipped) || s.skipped.some((v) => typeof v !== "string" || !v)) {
    loi.push(`${ten}.skipped phải là mảng tên không rỗng`);
    return false;
  }
  return true;
}

function kiemBackend(s, registry, loi) {
  if (!kiemSuite(s, "suites.backend", loi)) return;
  if (s.command !== LENH.backend) loi.push("suites.backend.command không phải runner backend");
  if (s.exitCode !== 0) loi.push(`suites.backend.exitCode ${s.exitCode} != 0`);
  if (s.fail !== 0) loi.push(`suites.backend.fail ${s.fail} != 0`);
  if (s.total !== s.pass + s.fail + s.skipped.length) {
    loi.push("suites.backend.total không khớp pass + fail + skipped");
  }
  if (s.total !== registry.bo.count + registry.extras) {
    loi.push(`suites.backend.total ${s.total} != registry BO ${registry.bo.count} + ${registry.extras}`);
  }
  if (s.pass !== registry.bo.count) {
    loi.push(`suites.backend.pass ${s.pass} != registry BO ${registry.bo.count}`);
  }
  const co = [...s.skipped].sort();
  const chuan = [...SKIP_DUOC_DUYET].sort();
  if (co.length !== chuan.length || co.some((v, i) => v !== chuan[i])) {
    loi.push(`suites.backend.skipped [${co.join(", ")}] != skip đã duyệt [${chuan.join(", ")}]`);
  }
}

function kiemPortal(s, portalCommand, loi) {
  if (!kiemSuite(s, "suites.portal", loi)) return;
  if (s.command !== portalCommand) loi.push("suites.portal.command không khớp danh sách portal/test hiện tại");
  if (s.exitCode !== 0) loi.push(`suites.portal.exitCode ${s.exitCode} != 0`);
  if (s.fail !== 0) loi.push(`suites.portal.fail ${s.fail} != 0`);
  if (s.skipped.length !== 0) loi.push("suites.portal.skipped phải rỗng");
  if (s.total !== s.pass + s.fail) loi.push("suites.portal.total không khớp pass + fail");
  if (s.pass < PORTAL_TOI_THIEU) loi.push(`suites.portal.pass ${s.pass} < ${PORTAL_TOI_THIEU}`);
}

export function kiemManifest(m, { sha, registry, portalFiles, key }) {
  const loi = [];
  if (!laObj(m)) return ["manifest phải là JSON object"];
  kiemKhoa(m, "manifest", ["format", "version", "generatedAt", "source", "node", "profile", "presence", "registry", "suites", "proof"], loi);
  if (m.format !== DINH_DANG) loi.push(`format phải là ${DINH_DANG}`);
  if (m.version !== PHIEN_BAN) loi.push(`version phải là ${PHIEN_BAN}`);
  if (m.profile !== "release") loi.push("profile phải là release");
  if (typeof m.generatedAt !== "string" || !Number.isFinite(Date.parse(m.generatedAt))) {
    loi.push("generatedAt không phải thời gian hợp lệ");
  }
  const node = typeof m.node === "string" ? NODE_RE.exec(m.node) : null;
  if (!node) loi.push("node phải có dạng vX.Y.Z");
  else if (Number(node[1]) < 22) loi.push(`node ${m.node} < v22`);

  if (!laObj(m.proof)) loi.push("proof phải là object");
  else {
    kiemKhoa(m.proof, "proof", ["alg", "value"], loi);
    if (m.proof.alg !== "hmac-sha256") loi.push("proof.alg phải là hmac-sha256");
    if (typeof m.proof.value !== "string" || !HASH_RE.test(m.proof.value)) {
      loi.push("proof.value phải là HMAC-SHA256 hex");
    }
  }
  if (typeof key !== "string" || !HASH_RE.test(key)) {
    loi.push("thiếu hoặc sai khóa xác thực manifest");
  } else if (!kiemChuKy(m, key)) {
    loi.push("proof HMAC không hợp lệ (manifest không do generator tạo hoặc khóa khác)");
  }

  if (!laObj(m.source)) loi.push("source phải là object");
  else {
    kiemKhoa(m.source, "source", ["sha", "branch", "trackedClean"], loi);
    if (typeof m.source.sha !== "string" || !SHA_RE.test(m.source.sha)) {
      loi.push("source.sha phải là SHA đầy đủ 40 ký tự hex");
    }
    if (m.source.sha !== sha) loi.push(`source.sha ${m.source.sha} != checkout ${sha}`);
    if (m.source.trackedClean !== true) loi.push("source.trackedClean phải true");
    if (!(m.source.branch === null || typeof m.source.branch === "string")) {
      loi.push("source.branch phải là chuỗi hoặc null");
    }
  }

  if (!laObj(m.presence)) loi.push("presence phải là object");
  else {
    kiemKhoa(m.presence, "presence", ["pcData", "clientData", "portal"], loi);
    for (const k of ["pcData", "clientData", "portal"]) {
      if (m.presence[k] !== true) loi.push(`presence.${k} phải true`);
    }
  }

  if (!laObj(m.registry)) loi.push("registry phải là object");
  else {
    kiemKhoa(m.registry, "registry", ["bo", "pc", "core", "extras"], loi);
    for (const k of ["bo", "pc"]) {
      const x = m.registry[k];
      if (!laObj(x)) {
        loi.push(`registry.${k} phải là object`);
        continue;
      }
      kiemKhoa(x, `registry.${k}`, ["count", "hash"], loi);
      if (!laInt(x.count)) loi.push(`registry.${k}.count phải là số nguyên không âm`);
      if (typeof x.hash !== "string" || !HASH_RE.test(x.hash)) {
        loi.push(`registry.${k}.hash phải là SHA-256 hex`);
      }
      if (x.count !== registry[k].count) {
        loi.push(`registry.${k}.count ${x.count} != checkout ${registry[k].count}`);
      }
      if (x.hash !== registry[k].hash) {
        loi.push(`registry.${k}.hash khác checkout (base mới/registry cũ)`);
      }
    }
    if (m.registry.core !== registry.core) {
      loi.push(`registry.core ${m.registry.core} != checkout ${registry.core}`);
    }
    if (m.registry.extras !== registry.extras) {
      loi.push(`registry.extras ${m.registry.extras} != checkout ${registry.extras}`);
    }
  }

  if (!laObj(m.suites)) loi.push("suites phải là object");
  else {
    kiemKhoa(m.suites, "suites", ["backend", "portal"], loi);
    kiemBackend(m.suites.backend, registry, loi);
    const dsPortalHopLe = Array.isArray(portalFiles)
      && portalFiles.length > 0
      && portalFiles.every((f) => typeof f === "string" && f);
    if (!dsPortalHopLe) loi.push("thiếu danh sách portal/test để đối chiếu");
    kiemPortal(m.suites.portal, dsPortalHopLe ? LENH.portal(portalFiles) : "", loi);
  }

  return loi;
}

export function tongKetBackend(out) {
  const re = /^Tổng: (\d+) đạt, (\d+) trượt, (\d+) bỏ qua(?: \(trượt: ([^)]*)\))?(?: \(bỏ qua: ([^)]*)\))?/gm;
  let m;
  let cuoi = null;
  while ((m = re.exec(out))) cuoi = m;
  if (!cuoi) return null;
  const ds = (s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);
  const pass = Number(cuoi[1]);
  const fail = Number(cuoi[2]);
  const boQua = Number(cuoi[3]);
  return { pass, fail, boQua, skipped: ds(cuoi[5]), total: pass + fail + boQua };
}

export function tongKetPortalTap(out) {
  const lay = (k) => {
    const m = new RegExp(`^# ${k} (\\d+)$`, "m").exec(out);
    return m ? Number(m[1]) : null;
  };
  const total = lay("tests");
  const pass = lay("pass");
  const fail = lay("fail");
  const boQua = lay("skipped");
  if (total === null || pass === null || fail === null || boQua === null) return null;
  return { pass, fail, boQua, total };
}

export function ghiManifestNguyenTu(file, manifest) {
  const dir = dirname(file);
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `.${basename(file)}.${process.pid}.${Date.now()}.tmp`);
  try {
    writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
    renameSync(tmp, file);
  } catch (e) {
    try {
      unlinkSync(tmp);
    } catch {}
    throw e;
  }
}
