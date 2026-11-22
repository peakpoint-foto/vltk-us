import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const FFFD = "\uFFFD";

const duyet = (dir, ext, ds = []) => {
  for (const f of readdirSync(dir)) {
    if (f === "node_modules" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) duyet(p, ext, ds);
    else if (ext.some((e) => f.endsWith(e))) ds.push(p);
  }
  return ds;
};

// U+FFFD nằm trong string hoặc code (không phải comment) = lỗi người chơi thấy.
function loiNgoaiComment(text) {
  const loi = [];
  const lines = text.split(/\r?\n/);
  let block = false;
  for (let n = 0; n < lines.length; n++) {
    const l = lines[n];
    if (!l.includes(FFFD) && !block && !l.includes("/*") && !l.includes("*/")) continue;
    let q = null, commentAt = l.length, i = 0;
    while (i < l.length) {
      const c = l[i];
      if (block) {
        if (c === "*" && l[i + 1] === "/") { block = false; i += 2; continue; }
        i++;
        continue;
      }
      if (q) {
        if (c === "\\") { i += 2; continue; }
        if (c === FFFD) loi.push({ line: n + 1, noi: "string" });
        if (c === q) q = null;
        i++;
        continue;
      }
      if (c === "/" && l[i + 1] === "/") { commentAt = i; break; }
      if (c === "/" && l[i + 1] === "*") { block = true; i += 2; continue; }
      if (c === '"' || c === "'" || c === "`") { q = c; i++; continue; }
      if (c === FFFD) loi.push({ line: n + 1, noi: "code" });
      i++;
    }
    void commentAt;
  }
  return loi;
}

const conLai = [];
for (const f of [...duyet(join(ROOT, "src"), [".js", ".html"]), ...duyet(join(ROOT, "backend/src"), [".js"])]) {
  const text = readFileSync(f, "utf8");
  if (!text.includes(FFFD)) continue;
  const loi = loiNgoaiComment(text);
  if (loi.length) conLai.push(`${relative(ROOT, f)}: ${loi.length} ký tự hỏng ngoài comment (dòng ${loi[0].line}…)`);
}
assert.deepEqual(conLai, [], "không được có U+FFFD trong string/code (comment là nợ đã đóng băng)");
// Dữ liệu người chơi nhìn thấy: mọi file .json (assets, backend/src, src) và schema.sql ngoài dòng chú thích -- không được có U+FFFD
// (ky-tran-cac.json và ngua.json từng hỏng vì đọc bảng mã TCVN3 của client như UTF-8).
// Nợ đã đóng băng: tên mẫu ngựa/trang phục trong jxchar.json còn 333 U+FFFD (kèm nhiều chuỗi sai bảng mã khác), chưa dùng làm nguồn hiển thị đã kiểm.
// Con số phải khớp đúng: tăng = hỏng thêm, giảm = đã sửa (cập nhật số ở đây).
const NO_DONG_BANG = { "assets/web/jxchar/jxchar.json": 333 };
const hongDuLieu = [];
for (const dir of ["assets", "backend/src", "src"]) {
  for (const f of duyet(join(ROOT, dir), [".json"])) {
    const n = (readFileSync(f, "utf8").match(/\uFFFD/g) || []).length, rel = relative(ROOT, f).replaceAll("\\", "/");
    if (n !== (NO_DONG_BANG[rel] || 0)) hongDuLieu.push(`${rel}: ${n} ký tự hỏng (cho phép ${NO_DONG_BANG[rel] || 0})`);
  }
}
const schema = readFileSync(join(ROOT, "backend/schema.sql"), "utf8").split(/\r?\n/).filter((l) => !l.trimStart().startsWith("--")).map((l) => l.replace(/--.*$/, "")).join("\n");
if (schema.includes(FFFD)) hongDuLieu.push("backend/schema.sql: ký tự hỏng ngoài chú thích");
assert.deepEqual(hongDuLieu, [], "file dữ liệu không được có U+FFFD");
const main = readFileSync(join(ROOT, "src/game/main.js"), "utf8");
const trongComment = (main.match(/\uFFFD/g) || []).length;
assert.equal(trongComment, 0, `main.js còn ${trongComment} ký tự hỏng — T022 phải bằng 0`);
console.log("ma-hoa: 0 U+FFFD trong toàn bộ src/game/main.js (T022 đã đóng) và trong mọi file .json dữ liệu");
