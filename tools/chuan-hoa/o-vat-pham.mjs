// Sinh backend/src/o-vat-pham.json: kích thước ô (rộng × cao) của từng vật phẩm cho máy chủ xếp túi/rương.
// Nguồn = đúng các bảng client dùng để vẽ (ItemDB.load): items.json + thuoc.json + vat-pham.json + ky-tran-cac.json.
// Món không có `c` hoặc [1,1] không ghi (mặc định 1×1).  Chạy: node tools/chuan-hoa/o-vat-pham.mjs
import fs from "node:fs";
const doc = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const out = {};
const them = (k, c) => { if (Array.isArray(c) && c.length === 2 && (c[0] !== 1 || c[1] !== 1)) out[k] = [c[0] | 0, c[1] | 0]; };
for (const x of doc("assets/web/item/items.json").items) them(x.k, x.c);
for (const f of ["assets/data/thuoc.json", "assets/data/vat-pham.json", "assets/data/ky-tran-cac.json", "assets/data/do-vang.json"]) {
  const data = doc(f);
  for (const [k, x] of Object.entries({ ...data.vat, ...data.items })) them(k, x.c);
}
const ks = Object.keys(out).sort();
const sorted = Object.fromEntries(ks.map((k) => [k, out[k]]));
fs.writeFileSync("backend/src/o-vat-pham.json", JSON.stringify(sorted));
console.log("o-vat-pham.json:", ks.length, "món khác 1×1");

// Giá Kỳ Trân Các (Xu) và cửa hàng phúc duyên (điểm) cho máy chủ: backend/src/ktc-gia.json = { xu: {khoá: giá}, pd: {khoá: điểm} }
const ktc = doc("assets/data/ky-tran-cac.json"), xu = {}, pd = {};
for (const t of ktc.the || []) for (const h of t.hang || []) if (h.k && Number(h.gia) > 0) xu[h.k] = Number(h.gia);
for (const h of ktc.phucDuyen || []) if (h.k && Number(h.gia) > 0) pd[h.k] = Number(h.gia);
fs.writeFileSync("backend/src/ktc-gia.json", JSON.stringify({ xu, pd }));
console.log("ktc-gia.json: Xu", Object.keys(xu).length, "· phúc duyên", Object.keys(pd).length);
