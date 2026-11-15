// Mảng 5 — Rơi đồ. Nguồn chuẩn: settings\maplist.ini (<bãi>_NormalDropRate), settings\droprate\*.ini ([Main] RandRange/MoneyRate/…,
// [i] Genre/Detail/Particular/RandRate), cột Treasure của settings\npcs.txt (số lượt rơi mỗi con).
// Web: backend/src/drops.json (máy chủ web dùng trong api/nhip.js), assets/data/roi-dac-biet.json (bảng client hiển thị).
// node tools/chuan-hoa/roi.mjs [--kiem]   so bảng món ms/qk (Genre 6/1, 4/x) theo bãi × quái, mô phỏng 100.000 con
// node tools/chuan-hoa/roi.mjs --sinh      ghi lại backend/src/drops.json từ bảng máy chủ (chỉ món client có định nghĩa: ky-tran-cac.json);
//   tiền và trang bị (Genre 0) KHÔNG sinh — thiếu công thức engine (xem báo cáo)
import { bangPc, iniPc, docJson, ghiBaoCao, bangMd, pct, tomTat, NGAY, docWeb, CO, WEB } from "./lib.mjs";
import fs from "node:fs"; import path from "node:path";

const npcs = bangPc("settings/npcs.txt").rows;
const mapIni = iniPc("settings/maplist.ini").List || {};
const DROPS = docJson("backend/src/drops.json"), RDB_DOC = docJson("assets/data/roi-dac-biet.json"), RDB = RDB_DOC.bai;
const zones = (docJson("assets/web/map/map.json").zones || []);
const _f = new Map();
const bangRoi = (p) => { if (!_f.has(p)) { const o = iniPc(p); if (!o || !o.Main) { _f.set(p, null); } else { const M = o.Main, it = []; for (let i = 1; i <= +M.Count; i++) { const s = o[String(i)]; if (s) it.push({ g: +s.Genre, d: +s.Detail, p: +s.Particular, r: +s.RandRate }); } _f.set(p, { M, it, R: +M.RandRange }); } } return _f.get(p); };
const KTC = docJson("assets/data/ky-tran-cac.json").items || {};
const khoaCua = (x) => (x.g === 6 && x.d === 1 ? "ms:" + x.p : x.g === 4 ? "qk:" + x.d : null);
const khoaWeb = (x) => (typeof x === "string" ? x : "ms:" + x); // drops.json cũ ghi số = ms:<số>
// bảng rơi của 1 con: <bãi>_NormalDropRate của maplist.ini; bãi không ghi thì cột DropRateFile của npcs.txt (GIẢ ĐỊNH thứ tự ưu tiên — engine)
const fileCua = (zid, mob) => mapIni[`${zid}_NormalDropRate`] || (bangRoi((npcs[+mob] || {}).DropRateFile || "") ? npcs[+mob].DropRateFile : null);
const soCu = (x) => (typeof x === "string" ? x : [238, 239, 240].includes(+x) ? "qk:" + x : "ms:" + x); // e cũ: 238–240 là Thủy Tinh (Genre 4)
const moiCon = (p, luot) => 1 - Math.pow(1 - p, Math.max(0, luot));
const bangMs = (T) => { const m = new Map(); for (const x of T.it) { const k = khoaCua(x); if (k && x.r > 0) m.set(k, (m.get(k) || 0) + x.r / T.R); } return m; };
let tongSo = 0, khop = 0, thieuWeb = 0, thuaWeb = 0, lechTl = 0, lechLuot = 0;
const dong = [], tomBai = [];
const tenNhom = (g, d) => (g === 0 ? "trang bị (genre 0)" : g === 6 && d === 1 ? "vật phẩm ms (6/1)" : `genre ${g}/${d}`);
for (const [zid, B] of Object.entries(DROPS).filter(([k]) => !k.startsWith("_"))) {
  let file = null, T = null, nhom = {};
  for (const [mob, list] of Object.entries(B.m || {})) {
    file = fileCua(zid, mob); T = file && bangRoi(file);
    if (!T) { dong.push([zid, mob, "—", "—", "—", "PC không có bảng rơi cho bãi/quái"]); continue; }
    const luotPc = Number((npcs[+mob] || {}).Treasure) || 0;
    const ms = luotPc > 0 ? bangMs(T) : new Map();
    nhom = {}; for (const x of T.it) { const k = tenNhom(x.g, x.d); nhom[k] = (nhom[k] || 0) + x.r / T.R; }
    const web = new Map(list.map(([i, p]) => [khoaWeb(i), p]));
    const luotWeb = ((RDB[zid] || {}).q || {})[mob] ? RDB[zid].q[mob][0] : null;
    if (luotWeb != null && luotWeb !== luotPc) lechLuot++;
    for (const k of new Set([...ms.keys(), ...web.keys()])) {
      tongSo++;
      const a0 = ms.get(k), a = a0 == null ? null : moiCon(a0, luotPc), b = web.get(k), coDinhNghia = !!KTC[k];
      if (a == null) { thuaWeb++; dong.push([zid, mob, k, "—", b, "web có, PC không"]); }
      else if (b == null) { thieuWeb++; dong.push([zid, mob, k, a.toFixed(6), "—", coDinhNghia ? "PC có, web thiếu" : "PC có, web thiếu — client chưa có định nghĩa món"]); }
      else if (Math.abs(a - b) / a > 0.01) { lechTl++; dong.push([zid, mob, k, a.toFixed(6), b, "lệch tỉ lệ"]); }
      else khop++;
    }
  }
  if (T) tomBai.push([zid, (zones.find((z) => z.id === +zid) || {}).n || "", file.split("\\").pop(), T.M.RandRange, T.M.MoneyRate, Object.entries(nhom).map(([k, v]) => `${k} ${(v * 100).toFixed(3)}%`).join("; ")]);
}
// mô phỏng 100.000 con / bãi đại diện mỗi mức cấp: PC = lượt Treasure × (1 lần bốc trong RandRange); web = nhip.js (mỗi món tung độc lập 1 lần)
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);
const N = 100000, mp = [];
const daiDien = zones.filter((z) => z.kind === "chính" && DROPS[z.id]).sort((a, b) => a.lo - b.lo);
for (const z of daiDien.slice(0, 10)) {
  const file = mapIni[`${z.id}_NormalDropRate`], T = file && bangRoi(file); if (!T) continue;
  const mob = Object.keys(DROPS[z.id].m || {})[0]; const luot = Math.max(0, Number((npcs[+mob] || {}).Treasure) || 0);
  let pcTb = 0, pcMs = 0, pcKhac = 0, webMs = 0;
  for (let n = 0; n < N; n++) {
    for (let l = 0; l < luot; l++) { let r = rnd() * T.R; for (const x of T.it) { if (r < x.r) { if (x.g === 0) pcTb++; else if (x.g === 6 && x.d === 1) pcMs++; else pcKhac++; break; } r -= x.r; } }
    for (const [, p] of DROPS[z.id].m[mob] || []) if (rnd() < p) webMs++; // tỉ lệ mỗi con (đã gồm số lượt khi bảng sinh bằng --sinh)
  }
  mp.push([`${z.id} ${z.n}`, `${z.lo}–${z.hi}`, `${mob} ×${luot} lượt`, (pcTb / N * 100).toFixed(3) + "%", 0, (pcMs / N * 100).toFixed(3) + "%", (webMs / N * 100).toFixed(3) + "%", (pcKhac / N * 100).toFixed(3) + "%", `MoneyRate=${T.M.MoneyRate}`, "0"]);
}
// ---- sinh lại drops.json (chỉ khi --sinh)
let sinhMon = 0; const boQua = new Map();
if (CO.sinh) {
  // Giữ bảng gốc nguyên thứ tự, gồm cả dòng web chưa hỗ trợ. Không chuẩn
  // hóa lại tổng trọng số: phần RandRange chưa được dùng là khả năng không rơi.
  // Backend dùng bảng này cho tiền/vật phẩm/trang bị của quái thường
  // và tinh anh; boss nhiệm vụ/sự kiện chưa coi là khớp toàn bộ engine.
  const stats = docJson("assets/data/mobstats.json");
  const serverConfig = iniPc("settings/gamesetting.ini").ServerConfig;
  const goldTemplates = bangPc("settings/npc/npcgoldtemplate.txt").rows;
  const raw = { tables: {}, maps: {}, elites: {}, moneyRate: Number(serverConfig.MoneyRate), expRate: Number(serverConfig.ExpRate), experience: { pool: {}, mobs: {}, maxLevel: stats.maxLevel } };
  const clientItems = docJson("assets/web/item/items.json").items.map((x) => x.k);
  for (const f of ["thuoc", "vat-pham", "ky-tran-cac", "do-vang"]) {
    const data = docJson(`assets/data/${f}.json`);
    clientItems.push(...Object.keys(data.items || {}), ...Object.keys(data.vat || {}));
  }
  raw.itemKeys = [...new Set(clientItems)].sort();
  for (const [zid, B] of Object.entries(DROPS).filter(([k]) => !k.startsWith("_"))) {
    const mobs = {};
    for (const mob of Object.keys(B.m || {})) {
      const file = fileCua(zid, mob), T = file && bangRoi(file);
      if (!T) continue;
      const ini = iniPc(file);
      raw.tables[file] = { main: T.M, rows: Array.from({ length: Number(T.M.Count) }, (_, i) => {
        const x = ini[String(i + 1)];
        return x ? [Number(x.Genre), Number(x.Detail), Number(x.Particular), Number(x.RandRate)] : null;
      }) };
      mobs[mob] = { file, rolls: Number((npcs[+mob] || {}).Treasure) || 0 };
      const monster = stats.mobs[mob];
      if (!monster) throw new Error("Thiếu EXP quái " + mob);
      raw.experience.mobs[mob] = monster.s.map((s) => s.exp);
      for (const s of monster.s) raw.experience.pool[s.exp] = stats.pool[s.exp];
    }
    raw.maps[zid] = mobs;
    const type = Number(mapIni[`${zid}_GoldenType`]);
    const gold = goldTemplates[type - 1];
    const file = mapIni[`${zid}_GoldenDropRate`];
    const T = file && bangRoi(file);
    if (gold && T) {
      const ini = iniPc(file);
      raw.tables[file] = { main: T.M, rows: Array.from({ length: Number(T.M.Count) }, (_, i) => {
        const x = ini[String(i + 1)];
        return x ? [Number(x.Genre), Number(x.Detail), Number(x.Particular), Number(x.RandRate)] : null;
      }) };
      raw.elites[zid] = { file, type, rolls: Number(gold.Treasure) || 0 };
    }
  }
  fs.writeFileSync(path.join(WEB, "backend/src/drops-source.json"), JSON.stringify({
    _nguon: "server clone/server1/settings/maplist.ini + settings/npcs.txt + settings/npc/npcgoldtemplate.txt + settings/droprate/*.ini; rows=[Genre,Detail,Particular,RandRate], nguyên thứ tự; backend drop-weighted.js dùng cho quái thường/tinh anh",
    _ngay: NGAY, ...raw,
  }));
  const out = {};
  for (const [zid, B] of Object.entries(DROPS).filter(([k]) => !k.startsWith("_"))) {
    const G = bangRoi(mapIni[`${zid}_GoldenDropRate`] || ""), m = {};
    for (const mob of Object.keys(B.m || {})) {
      const T = bangRoi(fileCua(zid, mob) || "");
      if (!T) { m[mob] = (B.m[mob] || []).map(([k, p]) => [soCu(k), p]); continue; }
      const ms = bangMs(T);
      const luot = Number((npcs[+mob] || {}).Treasure) || 0;
      m[mob] = luot > 0 ? [...ms].filter(([k]) => { if (KTC[k]) return true; boQua.set(k, (boQua.get(k) || 0) + 1); return false; }).map(([k, p]) => [k, +moiCon(p, luot).toPrecision(4)]) : [];
      sinhMon += m[mob].length;
    }
    const e = G ? [...bangMs(G)].filter(([k]) => KTC[k]).map(([k, p]) => [k, +p.toPrecision(4)]) : (B.e || []).map(([k, p]) => [soCu(k), p]);
    out[zid] = { m, e };
  }
  const f = path.join(WEB, "backend/src/drops.json");
  if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
  fs.writeFileSync(f, JSON.stringify({ _nguon: "server clone/server1/settings/maplist.ini (NormalDropRate/GoldenDropRate) + settings/droprate/*.ini + npcs.txt Treasure; m = tỉ lệ mỗi con (1-(1-RandRate/RandRange)^Treasure), e = tỉ lệ mỗi lượt bảng tinh anh; chỉ món có trong ky-tran-cac.json (tools/chuan-hoa/roi.mjs --sinh)", _ngay: NGAY, ...out }));

  // ---- trang bị (Genre 0): bảng riêng cho backend/src/drops-tb.json
  // Mỗi bãi: R = RandRange, g0 = [[Detail, Particular, RandRate], …], t = { quái: số lượt Treasure }.
  // Máy chủ tính tỉ lệ mỗi con = 1-(1-tổng(g0)/R)^t rồi bốc 1 dòng theo trọng số RandRate (như engine: mỗi lượt bốc 1 lần trong RandRange).
  const tb = {};
  for (const [zid, B] of Object.entries(DROPS).filter(([k]) => !k.startsWith("_"))) {
    const t = {}; let g0 = [], R = 0;
    for (const mob of Object.keys(B.m || {})) {
      const T = bangRoi(fileCua(zid, mob) || "");
      if (T) { R = T.R; g0 = T.it.filter((x) => x.g === 0).map((x) => [x.d, x.p, x.r]); }
      t[mob] = Number((npcs[+mob] || {}).Treasure) || 0;
    }
    if (g0.length) tb[zid] = { R, g0, t };
  }
  const ft = path.join(WEB, "backend/src/drops-tb.json");
  fs.writeFileSync(ft, JSON.stringify({ _nguon: "settings/droprate/*.ini — dòng Genre=0 (trang bị) + cột Treasure của npcs.txt (tools/chuan-hoa/roi.mjs --sinh)", _ngay: NGAY, ...tb }));
  // Bảng tra cứu client giữ xác suất mỗi lượt, không phải xác suất mỗi con
  // của drops.json. Đồng bộ q từ cùng nguồn; không suy đoán lại bảng tinh anh ta.
  for (const [zid, B] of Object.entries(RDB)) {
    for (const mob of Object.keys(B.q || {})) {
      const T = bangRoi(fileCua(zid, mob) || "");
      const npc = npcs[+mob];
      if (!T || !npc) continue;
      B.q[mob] = [Number(npc.Treasure) || 0, Object.fromEntries(bangMs(T))];
    }
  }
  RDB_DOC._nguonQuaiThuong = "server clone/server1/settings/maplist.ini + settings/npcs.txt Treasure + settings/droprate/*.ini; tools/chuan-hoa/roi.mjs --sinh (q); ta giữ nguyên";
  RDB_DOC._ngayQuaiThuong = NGAY;
  fs.writeFileSync(path.join(WEB, "assets/data/roi-dac-biet.json"), JSON.stringify(RDB_DOC));
  console.log(`[roi] --sinh trang bị: ${Object.keys(tb).length} bãi có bảng Genre 0 -> backend/src/drops-tb.json`);
  console.log(`[roi] --sinh: ${Object.keys(out).length} bãi, ${sinhMon} dòng món; bỏ qua (client chưa có định nghĩa): ${[...boQua.keys()].join(", ") || "không"}; bản cũ: drops.json.bak_chuanhoa`);
}
const nhip = docWeb("backend/src/api/nhip.js"), coTien = /hero\.gold\s*(\+)?=/.test(nhip), coTb = /roiTrangBi/.test(nhip);
const kq = tomTat("roi", { bai: Object.keys(DROPS).filter((k) => !k.startsWith("_")).length, monSo: tongSo, khop: pct(khop, tongSo), thieuWeb, thuaWeb, lechTl, lechLuot, webCoTienTuQuai: coTien ? 1 : 0, webCoTrangBiTuQuai: coTb ? 1 : 0 });
const md = `# Chi tiết mảng 5 — Rơi đồ

Sinh bởi \`tools/chuan-hoa/roi.mjs\` ngày ${NGAY}. Nguồn chuẩn: \`settings\\maplist.ini\` (\`<bãi>_NormalDropRate\`) + \`settings\\droprate\\*.ini\` + cột \`Treasure\` của \`npcs.txt\` (máy chủ PC). Web: \`backend/src/drops.json\` (máy chủ web, \`api/nhip.js\`) và \`assets/data/roi-dac-biet.json\`.

## 1. Phạm vi rơi đồ của web

- \`api/nhip.js\` chỉ tung các món **ms (Genre 6/Detail 1)** và **qk (Genre 4)** trong \`drops.json\` — mỗi món 1 lần/con. Từ bản chuẩn hoá, xác suất trong bảng = tỉ lệ *mỗi con* = 1−(1−RandRate/RandRange)^Treasure (trước đó: tỉ lệ một lượt, bỏ qua Treasure).
- **Tiền rơi từ quái**: ${coTien ? "CÓ (từ vòng 6) — `GH.roi` trong `gioihan.js`: mỗi lượt Treasure 4%, số lượng = cấp quái × 50 × ngẫu nhiên 0,5–1,5, cộng vào `hero.gold` ở `nhip.js`. Đây là **hệ số web chọn**, vì cách engine chia lượt giữa tiền và đồ nằm trong `jx_linux_y` (không có trong script); đo `so_nhip.vang` rồi chỉnh." : "không có (nhip.js không cộng `hero.gold`)"} **Trang bị (Genre 0)**: ${coTb ? "CÓ (từ vòng 6b) — tỉ lệ mỗi con lấy đúng bảng PC (`drops-tb.json`: 1-(1-tổng RandRate Genre 0/RandRange)^Treasure); món chọn theo `do-goc.json` cùng loại + tầng cấp gần cấp quái, dòng xanh gieo theo `dong-xanh.json` (luật 1,3,5 tiền tố / 2,4,6 hậu tố, trọng số theo loại món) — `backend/src/trangbi.js`. Ba hệ số engine không có: `GH.roi.trangBi` (lechCap, xanh, soDong)." : "KHÔNG — nhip.js không gọi trang bị"}. Bản PC cũ dùng máy chủ \`may-chu\` (đã bỏ) trả \`dat\` (tiền/đồ trên đất) — client \`main.js\` vẫn còn nhánh vẽ \`j.dat\` nhưng Cloudflare không gửi.
- Bỏ qua số lượt \`Treasure\`: PC tung *Treasure* lượt/con, web 1 lần cho mỗi món.

## 2. Bảng món ms theo bãi × quái (so 100%: ${tongSo} cặp bãi–quái–món)

Khớp ${khop}/${tongSo} (${pct(khop, tongSo)}); PC có web thiếu ${thieuWeb}; web có PC không ${thuaWeb}; lệch tỉ lệ > 1%: ${lechTl}; số lượt (Treasure) client ghi khác PC: ${lechLuot}.

${dong.length ? bangMd(["Bãi", "Quái", "Món", "PC (mỗi lượt)", "Web", "Ghi chú"], dong) : "Không có lệch."}

## 3. Cơ cấu bảng rơi của PC theo bãi (tỉ lệ mỗi lượt = tổng RandRate/RandRange)

${bangMd(["Bãi", "Tên", "Tệp", "RandRange", "MoneyRate", "Nhóm món (tỉ lệ mỗi lượt)"], tomBai)}

## 4. Mô phỏng 100.000 con mỗi mức cấp (bãi chính, quái đầu bảng)

PC: mỗi lượt bốc 1 số trong [0, RandRange) rồi dò bảng cộng dồn (theo cấu trúc tệp). **Chưa kiểm chứng**: cách engine chia lượt giữa tiền và đồ (\`MoneyRate\`, \`MoneyScale\`, \`MagicRate\`, cấp đồ \`Min/MaxItemLevel(Scale)\`) nằm trong mã \`jx_linux_y\` (\`KNpc\`/\`KItemDropRate\`), không có trong script — nên cột tiền PC chỉ ghi tham số, không ghi số.

${bangMd(["Bãi", "Cấp", "Quái", "PC trang bị/con", "Web trang bị/con", "PC ms/con", "Web ms/con", "PC món khác/con", "PC tiền", "Web tiền"], mp)}

## 5. Kết luận

- Món ms: dữ liệu web sinh từ bảng client, so với bảng máy chủ: xem mục 2.
- **P0 — thiếu hẳn trang bị và tiền rơi từ quái** ở bản Cloudflare. Cần quyết định của người dùng (thêm nhánh rơi tiền/trang bị vào \`nhip.js\` cần công thức engine hoặc chọn hệ số riêng cho web) — xem BAO-CAO mục "Quyết định cần chọn".
`;
ghiBaoCao("chi-tiet-roi.md", md);
export default kq;
