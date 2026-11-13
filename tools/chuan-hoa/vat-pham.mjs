// Mảng 6 — Vật phẩm và cửa hàng. Nguồn chuẩn: settings\item\*.txt (bảng món: tên, giá, cấp, thuộc tính cơ bản, yêu cầu),
// settings\goods.txt (hàng: Genre/Detail/Particular/ngũ hành/cấp/giá), settings\buysell.txt (dòng = mã Sale của cửa hàng NPC).
// Web: assets/data/do-goc.json (thuộc tính/yêu cầu), assets/web/item/items.json (tên/cấp), thuoc.json, vat-pham.json (cửa hàng),
// backend/src/api/do.js (bán).   node tools/chuan-hoa/vat-pham.mjs [--kiem]
import { bangPc, docPc, docJson, docWeb, ghiBaoCao, bangMd, pct, tomTat, NGAY, tcvn, chuan, CO, WEB } from "./lib.mjs";
import fs from "node:fs"; import path from "node:path";

const FILE = ["meleeweapon", "rangeweapon", "armor", "ring", "amulet", "boot", "belt", "helm", "cuff", "pendant", "horse", "mask", "mantle", "signet", "shipin", "potion", "townportal"];
const bang = {}; for (const f of FILE) { const b = bangPc(`settings/item/${f}.txt`); if (b) for (const r of b.rows) r._c = r._c.map((x) => String(x).trim()); bang[f] = b; }
const GOC = docJson("assets/data/do-goc.json").items, PACK = new Map(docJson("assets/web/item/items.json").items.map((x) => [x.k, x]));
const TH = docJson("assets/data/thuoc.json"), VP = docJson("assets/data/vat-pham.json");
const so = (x) => (x === "" || x == null ? null : Number(x));
// ---- A. trang bị: do-goc.json (thuộc tính cơ bản, yêu cầu, giá) + items.json (tên, cấp)
const T = {}; const cong = (k, ok) => { const t = (T[k] = T[k] || [0, 0]); t[1]++; if (ok) t[0]++; };
const lech = [];
for (const [k, g] of Object.entries(GOC)) {
  const [f, n] = k.split(":"); const B = bang[f]; const r = B && B.rows[+n - 1];
  if (!r) { cong("có dòng máy chủ", false); lech.push([k, "—", "không có dòng trong settings/item/" + f + ".txt"]); continue; }
  cong("có dòng máy chủ", true);
  const c = r._c, ten = tcvn(c[0]), P = PACK.get(k);
  const okTen = !P || chuan(P.n) === chuan(ten); cong("tên", okTen); if (!okTen) lech.push([k, ten, `tên web "${P.n}"`]);
  const gia = so(c[10]); const okGia = (g.price || 0) === gia; cong("giá", okGia); if (!okGia) lech.push([k, ten, `giá PC ${gia} / web ${g.price}`]);
  const cl = so(c[11]); const okCl = g.cl === cl; cong("cấp đồ", okCl); if (!okCl) lech.push([k, ten, `cấp đồ PC ${cl} / web ${g.cl}`]);
  const baseVal = []; for (let i = 13; i <= 31; i += 3) if (c[i] !== "" && c[i] != null) baseVal.push(so(c[i + 1]) === so(c[i + 2]) ? so(c[i + 1]) : [so(c[i + 1]), so(c[i + 2])]);
  // ô thuộc tính 31 của vũ khí: PC = độ bền, web ghi "indestructible_b" 0 và lấy độ bền vũ khí từ cau-hinh doBen.vuKhi — không tính là lệch
  const boQua = (g.base || []).map(([nm]) => nm === "indestructible_b");
  const webBase = (g.base || []).map(([, v], i) => (boQua[i] ? "*" : v));
  const okBase = JSON.stringify(baseVal.map((v, i) => (boQua[i] ? "*" : Array.isArray(v) ? v[0] : v))) === JSON.stringify(webBase); cong("thuộc tính cơ bản", okBase);
  if (!okBase) lech.push([k, ten, `cơ bản PC ${JSON.stringify(baseVal)} / web ${JSON.stringify(webBase)}`]);
  const reqVal = []; for (let i = 34; i <= 44; i += 2) if (c[i] !== "" && c[i] != null) reqVal.push(so(c[i + 1]));
  const webReq = (g.req || []).map(([, v]) => v);
  const okReq = JSON.stringify(reqVal) === JSON.stringify(webReq); cong("yêu cầu", okReq); if (!okReq) lech.push([k, ten, `yêu cầu PC ${JSON.stringify(reqVal)} / web ${JSON.stringify(webReq)}`]);
}
// món máy chủ có mà web không có
let thieuMon = 0; const thieuDs = [];
for (const f of FILE.slice(0, 15)) (bang[f] ? bang[f].rows : []).forEach((r, i) => { const k = `${f}:${i + 1}`; if (!GOC[k]) { thieuMon++; if (thieuDs.length < 60) thieuDs.push(`${k} ${tcvn(r._c[0])}`); } });
// ---- B. thuốc
const TT = {}; const congT = (k, ok) => { const t = (TT[k] = TT[k] || [0, 0]); t[1]++; if (ok) t[0]++; };
const lechT = [];
for (const [k, x] of Object.entries(TH.items)) {
  const r = bang.potion.rows[+k.split(":")[1] - 1]; if (!r) { congT("có dòng", false); continue; } congT("có dòng", true);
  const c = r._c, ten = tcvn(c[0]);
  const okT = chuan(ten) === chuan(x.n); congT("tên", okT); if (!okT) lechT.push([k, ten, `tên web ${x.n}`]);
  const okG = so(c[10]) === x.gia; congT("giá", okG); if (!okG) lechT.push([k, ten, `giá PC ${c[10]} / web ${x.gia}`]);
  const okL = so(c[11]) === x.lv; congT("cấp", okL); if (!okL) lechT.push([k, ten, `cấp PC ${c[11]} / web ${x.lv}`]);
  const v = so(c[14]), web = (x.hp || x.mp || [null])[0]; const okV = c[13] === "" || v === web; congT("trị hồi mỗi lần", okV); if (!okV) lechT.push([k, ten, `hồi PC ${v} / web ${web}`]);
}
// ---- C. cửa hàng: buysell.txt dòng Sale -> goods.txt (1-based) -> khoá kho đồ web
const goods = bangPc("settings/goods.txt").rows.map((r) => r._c.map((x) => (x === "" ? null : Number(x))));
const chiMuc = new Map(); // "genre/detail/particular/level" -> khoá
// cấp trong goods.txt = thứ tự dòng trong nhóm (Genre/Detail/Particular) của bảng món (cột cấp có tệp để trống)
FILE.forEach((f) => { const dem = new Map(); (bang[f] ? bang[f].rows : []).forEach((r, i) => { const c = r._c; const g = `${+c[1]}/${+c[2]}/${+c[3]}`; const n = (dem.get(g) || 0) + 1; dem.set(g, n); const key = `${g}/${n}`; if (!chiMuc.has(key)) chiMuc.set(key, `${f}:${i + 1}`); }); });
const bs = docPc("settings/buysell.txt").split(/\r?\n/);
const shopWeb = { ...VP.shops, ...Object.fromEntries(Object.entries(TH.shops).map(([s, L]) => [s, L.map((k) => ({ k, gia: (TH.items[k] || {}).gia }))])) };
const hangBan = {}; // sale -> [{k,gia,s}] theo PC, chỉ món client có định nghĩa (dùng cho --sinh)
const shopDong = []; let hangPc = 0, hangKhop = 0, hangGia = 0, hangThieu = 0, hangThua = 0;
for (const [sale, L] of Object.entries(shopWeb)) {
  const ids = (bs[+sale] || "").split("\t").filter(Boolean).map(Number);
  const pc = ids.map((i) => { const g = goods[i - 1] || []; return { k: chiMuc.get(`${g[0]}/${g[1]}/${g[2]}/${g[4]}`) || `?${g.slice(0, 5).join("/")}`, gia: g[5], s: g[3] }; });
  hangBan[sale] = pc.filter((x) => !x.k.startsWith("?") && (GOC[x.k] || PACK.has(x.k) || TH.items[x.k])).map((x) => ({ k: x.k, gia: x.gia, s: x.s }));
  const web = new Map(L.map((x) => [x.k + "|" + (x.s ?? ""), x])); const pcMap = new Map(pc.map((x) => [x.k + "|" + (L.some((y) => y.s != null) ? x.s : ""), x]));
  let k1 = 0, g1 = 0, th = 0, tu = 0; const ghi = [];
  for (const [key, x] of pcMap) { hangPc++; const w = web.get(key); if (!w) { th++; ghi.push("thiếu " + key); } else if (w.gia !== x.gia) { g1++; ghi.push(`giá ${key} PC ${x.gia}/web ${w.gia}`); } else k1++; }
  for (const key of web.keys()) if (!pcMap.has(key)) { tu++; ghi.push("thừa " + key); }
  hangKhop += k1; hangGia += g1; hangThieu += th; hangThua += tu;
  shopDong.push([sale, pc.length, L.length, k1, g1, th, tu, ghi.slice(0, 8).join("; ")]);
}
// ---- --sinh: máy chủ chỉ bán món có trong cửa hàng PC (buysell.txt/goods.txt); client hiện đúng hàng đó
if (CO.sinh) {
  const luu = (rel, o) => { const f = path.join(WEB, rel); if (fs.existsSync(f) && !fs.existsSync(f + ".bak_hang")) fs.copyFileSync(f, f + ".bak_hang"); fs.writeFileSync(f, JSON.stringify(o)); };
  const ban = {}; for (const [sale, L] of Object.entries(hangBan)) ban[sale] = [...new Set(L.map((x) => x.k))];
  luu("backend/src/hang-ban.json", { _nguon: "settings/buysell.txt + goods.txt (tools/chuan-hoa/vat-pham.mjs --sinh)", _ngay: NGAY, ban, tatCa: [...new Set(Object.values(ban).flat())] });
  const vp2 = JSON.parse(JSON.stringify(VP)); for (const sale of Object.keys(VP.shops)) vp2.shops[sale] = hangBan[sale].filter((x) => !x.k.startsWith("potion:")).map((x) => ({ k: x.k, gia: x.gia, s: x.s }));
  luu("assets/data/vat-pham.json", vp2);
  const th2 = JSON.parse(JSON.stringify(TH)); for (const sale of Object.keys(TH.shops)) th2.shops[sale] = hangBan[sale].map((x) => x.k).filter((k) => TH.items[k]);
  luu("assets/data/thuoc.json", th2);
  console.log("[vat-pham] --sinh: hang-ban.json + vat-pham.json + thuoc.json (bản cũ .bak_hang)");
}
const doJs = docWeb("backend/src/api/do.js"), banCo = /act === "ban"[\s\S]{0,300}gold\) \|\| 0\) \+ 20/.test(doJs);
const sum = (O) => Object.values(O).reduce((a, [k, n]) => [a[0] + k, a[1] + n], [0, 0]);
const sA = sum(T), sB = sum(TT);
const kq = tomTat("vat-pham", { trangBi: Object.keys(GOC).length, khopTrangBi: pct(sA[0], sA[1]), monPcThieuWeb: thieuMon, thuoc: Object.keys(TH.items).length, khopThuoc: pct(sB[0], sB[1]), cuaHang: Object.keys(shopWeb).length, hangPc, hangKhop, hangGia, hangThieu, hangThua, banGiaCoDinh20: banCo ? 1 : 0 });
const md = `# Chi tiết mảng 6 — Vật phẩm và cửa hàng

Sinh bởi \`tools/chuan-hoa/vat-pham.mjs\` ngày ${NGAY}. Nguồn chuẩn: \`settings\\item\\*.txt\`, \`settings\\goods.txt\`, \`settings\\buysell.txt\` (máy chủ PC). Khoá kho đồ web \`<tệp>:<n>\` = dòng thứ n của \`settings\\item\\<tệp>.txt\`.

## 1. Trang bị (so 100% ${Object.keys(GOC).length} món của \`do-goc.json\`)

Ghi chú: ô thuộc tính loại 31 của vũ khí (PC: độ bền) web ghi \`indestructible_b\`=0 và lấy độ bền vũ khí từ cấu hình \`doBen.vuKhi\` — không tính là lệch. Giá: web \`do-goc.json\` ghi \`price\` theo bảng client (vũ khí = 0).

${bangMd(["Thuộc tính", "Khớp", "Tổng", "Tỉ lệ"], Object.entries(T).map(([k, [a, n]]) => [k, a, n, pct(a, n)]))}

Món có trong bảng máy chủ (15 loại trang bị) mà web không có: **${thieuMon}** (web đã bỏ đồ 3 phái Hoa Sơn/Võ Hồn/Tiêu Dao theo HANDOFF; đồ Hoàng Kim/Bạch Kim nằm ở tệp riêng, chưa so). Ví dụ: ${thieuDs.slice(0, 20).join("; ")}.

${lech.length ? bangMd(["Khoá", "Tên PC", "Lệch"], lech) : "Không có lệch."}

## 2. Thuốc (so 100% ${Object.keys(TH.items).length} món \`thuoc.json\` với \`settings\\item\\potion.txt\`)

${bangMd(["Thuộc tính", "Khớp", "Tổng", "Tỉ lệ"], Object.entries(TT).map(([k, [a, n]]) => [k, a, n, pct(a, n)]))}

${lechT.length ? bangMd(["Khoá", "Tên PC", "Lệch"], lechT) : "Không có lệch."}

## 3. Cửa hàng NPC (dòng \`buysell.txt\` = mã Sale; hàng → \`goods.txt\`)

Tổng hàng PC ở các cửa hàng web có: ${hangPc}; khớp cả món và giá ${hangKhop} (${pct(hangKhop, hangPc)}); khác giá ${hangGia}; web thiếu ${hangThieu}; web thừa ${hangThua}.

${bangMd(["Sale", "Số hàng PC", "Số hàng web", "Khớp", "Khác giá", "Thiếu", "Thừa", "Chi tiết (8 dòng đầu)"], shopDong)}

## 4. Bán đồ cho NPC

- Web \`backend/src/api/do.js\` \`act=ban\`: ${banCo ? "**mọi món bán được cố định 20 lượng**" : "không còn giá cố định 20"} — không theo giá món. PC: giá bán theo giá món (\`settings\\item\\*.txt\` cột giá; tỉ lệ bán lại do engine quyết, không có trong settings/script — **chưa kiểm chứng tỉ lệ**).
- Web \`act=dung\`: chỉ trừ 1 món, không có hiệu ứng ở máy chủ (hiệu ứng thuốc/bùa do client tự áp).
`;
ghiBaoCao("chi-tiet-vat-pham.md", md);
export default kq;
