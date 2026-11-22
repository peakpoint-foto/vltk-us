// Endpoint /api/nv  (tách từ index.js)
import { SO_O, json, loi } from "../util.js";
import { GH, canhBao } from "../gioihan.js";
import LIMIT from "../skill-gioi-han.json";
import { taoHeroMoi } from "../hero-moi.js";
import { ZONE_RIENG } from "../zone.js";
import { tradeSchema } from "../trade-schema.js";
import {roomRewardSchema} from '../room-rewards.js';
import {canonicalAttributes} from '../character-attributes.js';
import {privateFarmEnrolled} from '../private-farm-legacy.js';
import {privateManaEnabled} from '../private-mana.js';
import {privatePositionEnabled} from '../private-position.js';

// Audit 22/11/2026 (F08): mỗi autosave (30 giây/người) từng chạy COUNT(*) toàn bảng users và gọi đó là "online".
// Nay đếm người thật sự trực tuyến (bảng online, cùng cửa sổ 3 phút như CAU_ONLINE), cache 60 giây mỗi isolate.
const onlineCache = new WeakMap();
async function demTrucTuyen(db) {
  const hit = onlineCache.get(db);
  if (hit && Date.now() - hit.at < 60000) return hit.n;
  const row = await db.prepare("SELECT COUNT(*) AS n FROM online WHERE luc > datetime('now','-3 minutes')").first().catch(() => null);
  const n = Number(row?.n) || 0;
  onlineCache.set(db, { at: Date.now(), n });
  return n;
}
const serverPositionOwned=hero=>privateFarmEnrolled(hero)||privateManaEnabled(hero)||privatePositionEnabled(hero);

// Kiểm "nhân vật tự khai" khi lưu (11/11/2026): trước đây client gửi attr/skills/diemTk… sao lưu vậy.
// - attr: tổng điểm đã cộng ≤ 5 × (cấp − 1) + điểm thêm (tiemNangThem)
// - skills: mỗi chiêu phải có trong skills.json, cấp ≤ giới hạn riêng và ≤ cấp nhân vật − req + 1;
//   tổng điểm kỹ năng đã dùng ≤ 1 × (cấp − 1) + điểm thêm (mt), trừ các chiêu LUYEN (không tốn điểm)
// - diemTk / pd / va / vinhDu / tayLuyen / tinSu / cotCo: máy chủ giữ (chỉ API thưởng / phòng mới được đổi)
// Vi phạm -> giữ bản trong DB + canh_bao (client cũ không bị đá, chỉ không ghi được số ảo).
function kiemNhanVat(env, ten, hero, truoc) {
  const lvl = Math.max(1, Number(hero.lvl) || 1), loi = [];
  // ---- attr
  // Legacy saves may carry numeric strings; canonicalize before any addition and
  // reject arrays/booleans/negative/fractional allocations instead of coercing them.
  const normalizedAttr = canonicalAttributes(hero.attr);
  if (normalizedAttr) hero.attr = normalizedAttr;
  else { loi.push('attr không hợp lệ'); hero.attr = truoc.attr; }
  const a = hero.attr || {};
  const dung = ["str", "dex", "vit", "eng"].reduce((t, k) => t + Math.max(0, Number(a[k]) || 0), 0);
  const tong = LIMIT.ptsMoiCap * (lvl - 1) + Math.max(0, Number(hero.tiemNangThem) || 0);
  if (dung > tong) { loi.push(`attr ${dung} > ${tong}`); hero.attr = truoc.attr; }
  // ---- skills
  const sk = hero.skills && typeof hero.skills === "object" ? hero.skills : {};
  const min = hero.skMin && typeof hero.skMin === "object" ? hero.skMin : {};
  const luyen = new Set(LIMIT.luyen);
  let tieu = 0, sai = null;
  for (const [id, v] of Object.entries(sk)) {
    const cap = Math.max(0, Number(v) || 0), g = LIMIT.chieu[String(id)];
    if (!g) { sai = `${id} không có trong skills.json`; break; }
    const toiDa = Math.max(Number(min[id]) || 0, Math.min(g.max, lvl - g.req + 1));
    if (cap > Math.max(0, toiDa)) { sai = `chiêu ${id} cấp ${cap} > ${toiDa}`; break; }
    if (!luyen.has(Number(id))) tieu += Math.max(0, cap - (Number(min[id]) || 0));
  }
  const skTong = LIMIT.skPtsMoiCap * (lvl - 1) + Math.max(0, Number(hero.mt) || 0);
  if (sai) { loi.push(sai); hero.skills = truoc.skills; }
  else if (tieu > skTong) { loi.push(`điểm kỹ năng ${tieu} > ${skTong}`); hero.skills = truoc.skills; }
  else {
    // KHÔNG được GIẢM cấp chiêu (tránh đổi chiêu miễn phí / hoàn điểm); máy chủ nâng cấp qua `luyen`
    const db = truoc.skills && typeof truoc.skills === "object" ? truoc.skills : {};
    const moi = hero.skills && typeof hero.skills === "object" ? hero.skills : {};
    let giam = 0;
    for (const id of new Set([...Object.keys(db), ...Object.keys(moi)])) {
      const cu = Math.max(0, Number(db[id]) || 0), cl = Math.max(0, Number(moi[id]) || 0);
      if (cl < cu) { moi[id] = cu; giam++; }
    }
    hero.skills = moi;
    if (giam) loi.push(`${giam} chiêu bị giảm cấp — giữ mức cũ`);
  }
  // ---- điểm do máy chủ giữ
  for (const k of ["diemTk", "pd", "va", "vinhDu", "tayLuyen", "tinSu", "cotCo"]) {
    if (JSON.stringify(hero[k] ?? null) !== JSON.stringify(truoc[k] ?? null)) {
      loi.push(`${k} do máy chủ giữ`);
      hero[k] = truoc[k];
      if (hero[k] === undefined) delete hero[k];
    }
  }
  // ---- trường gốc (chỉ số nền, hệ, ô): client không được đổi
  for (const k of ["start", "series"]) {
    if (JSON.stringify(hero[k] ?? null) !== JSON.stringify(truoc[k] ?? null)) {
      loi.push(`${k} do máy chủ giữ`);
      hero[k] = truoc[k];
    }
  }
  if (loi.length) canhBao(env, ten, "nv-so-ao", loi.join("; ").slice(0, 280));
  // điểm còn lại do MÁY CHỦ tính (client hay gửi số khác; đây là số dẫn xuất, không phải quyết định)
  const attrs = ["str", "dex", "vit", "eng"].reduce((t, k) => t + Math.max(0, Number((hero.attr || {})[k]) || 0), 0);
  hero.pts = Math.max(0, LIMIT.ptsMoiCap * (lvl - 1) + Math.max(0, Number(hero.tiemNangThem) || 0) - attrs);
  hero.skPts = Math.max(0, skTong - Math.min(tieu, skTong));
}

// Các trường gốc của nhân vật: chỉ máy chủ đặt (lúc tạo / API riêng). Client gửi đổi -> giữ bản DB.
// KIỂM PHÁT HÀNH 11/11/2026: danh sách "MÁY CHỦ GIỮ" mở rộng — PUT chỉ còn ghi được phần client thật sự quyết (attr trong quỹ,
// cài đặt giao diện…). Vị trí chỉ do luồng di chuyển/API riêng ghi; PUT giữ mốc DB.
const CHU_MAY = ["viTri", "repute", "taskPc", "npcStates", "gold", "xu", "bag", "equip", "dat", "datSeq", "lvl", "exp", "va", "diemTk", "pd", "srv", "nvDaily", "vd", "tl", "ph",
  "tiemNangThem", "skMin", "mt", "kyNangThem", "tt", "books", "skills", "name", "fac", "facKey", "series", "start", "slot", "created",
  "v", "sex", "server", "id", "luc", "sap", "buff", "camp", "rank", "curCamp", "lastFaction", "factionRevPos", "factionArrival", "revival",
  // Q&A 11/11/2026 "client → máy chủ": kho đồ + khoá/mật mã + tiến trình trước đây do client tự khai (PUT lưu nguyên) nay máy chủ giữ
  "ruong", "ruongPhu", "tuiTM", "tmHet", "tienRuong", "ruongMo", "coMk", "khoa", "xoaMk", "xoaMkNgay", "locDo", "pld", "satThu", "luyen", "lostSkills", "lostFac", "svSkills"];
// bản tóm tắt hiển thị do máy chủ gửi (trạng thái thật ở bảng minh_chu / da_tau): không lưu vào nhân vật
const BO_LUU = ["mc", "dtc", "npcOnlineSeconds"];
const KHOA_HOP_LE = /^[A-Za-z_][A-Za-z0-9_]{0,31}$/;
const VUOT_KHOI = { moiKhoa: 40000, tong: 200000 };   // trường lạ: mỗi khoá ≤ 40 KB, cả hero ≤ 200 KB (D1: 2 MB/hàng)

// Dựng bản lưu từ (client, DB): lấy phần client được quyết, đè phần máy chủ giữ, lọc trường lạ.
export function hopNhat(env, ten, hero, truoc) {
  const moi = {}, bo = [];
  let tong = 0;
  for (const [k, v] of Object.entries(hero)) {
    if (CHU_MAY.includes(k) || BO_LUU.includes(k)) continue;
    if (!KHOA_HOP_LE.test(k)) { bo.push(k.slice(0, 20)); continue; }
    const kich = JSON.stringify(v === undefined ? null : v).length;
    if (kich > VUOT_KHOI.moiKhoa || tong + kich > VUOT_KHOI.tong) { bo.push(k + "(" + kich + ")"); continue; }
    tong += kich; moi[k] = v;
  }
  // Routine saves include client display coordinates; ignoring them must not
  // produce a warning write for every legitimate movement/save race.
  const doi = CHU_MAY.filter((k) => !["slot", "v", "id", "luc", "viTri"].includes(k) && JSON.stringify(hero[k] ?? null) !== JSON.stringify(truoc[k] ?? null));
  for (const k of CHU_MAY) { if (truoc[k] === undefined) delete moi[k]; else moi[k] = truoc[k]; }
  // Only the shared-mode UI preference is editable for the current saved zone.
  // Never replace coordinates, invent a missing position or apply stale-zone preferences.
  const z0 = Number((truoc.viTri || {}).z);
  {
    const vt = hero.viTri, cu = truoc.viTri;
    if (cu && typeof cu === "object" && !Array.isArray(cu) && vt && typeof vt === "object" && !Array.isArray(vt)
      && Number.isInteger(cu.z) && vt.z === cu.z && (vt.c === undefined || vt.c === 0 || vt.c === 1)) {
      moi.viTri = { ...cu };
      if (vt.c === undefined) delete moi.viTri.c;
      else moi.viTri.c = vt.c;
    }
  }
  if (moi.zone != null && ZONE_RIENG.has(Number(moi.zone)) && Number(moi.zone) !== z0) moi.zone = truoc.zone ?? null;
  // Pulse/service writers own managed map position. A delayed preference save
  // must never restore the previous map while retaining the new srv.vt anchor.
  if(serverPositionOwned(truoc)){
    if(truoc.viTri===undefined)delete moi.viTri;
    else moi.viTri=truoc.viTri;
  }
  if (doi.length) canhBao(env, ten, "nv-tai-san", `client gửi đổi ${doi.join(",")} — giữ bản trong DB`.slice(0, 280));
  if (bo.length) canhBao(env, ten, "nv-truong-la", `bỏ ${bo.join(",")}`.slice(0, 280));
  return moi;
}

export async function nhanVat(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
  // ---- nhân vật
  const mnv = goc.match(/^nv\/(\d+)$/);
  if (mnv) {
    const slot = Number(mnv[1]);
    if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
    if (phuong === "POST") {
      const { hero: tho } = await request.json().catch(() => ({}));
      if (!tho || !tho.name) return loi(400, "Thiếu nhân vật");
      const co = await env.DB.prepare("SELECT id FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      if (co) return loi(409, "Ô đã có nhân vật");
      let hero;
      if (env.TEST_MODE === "1") {      // chỉ staging/local: nạp nguyên hero thử (bộ test cần dựng sẵn nhân vật cấp cao)
        hero = tho; hero.v = 1; hero.slot = slot; hero.created = hero.created || Date.now(); hero.last = Date.now();
      } else {
        const kq = taoHeroMoi(slot, tho);
        if (kq.loi) return loi(400, kq.loi);
        hero = kq.hero;
      }
      // tên duy nhất (không phân biệt hoa thường): INSERT … WHERE NOT EXISTS là một câu nguyên tử (TEST_MODE: bộ test dùng tên trùng)
      if (env.TEST_MODE === "1") {
        await env.DB.prepare("INSERT INTO characters (user_id, slot, data) VALUES (?, ?, ?)").bind(nd.id, slot, JSON.stringify(hero)).run();
        return json({ hero });
      }
      const r = await env.DB.prepare("INSERT INTO characters (user_id, slot, data) SELECT ?, ?, ? WHERE NOT EXISTS " +
        "(SELECT 1 FROM characters WHERE lower(json_extract(data, '$.name')) = lower(?))")
        .bind(nd.id, slot, JSON.stringify(hero), hero.name).run();
      if (!r.meta || r.meta.changes !== 1) return loi(409, "Tên nhân vật đã có người dùng");
      return json({ hero });
    }
    if (phuong === "PUT") {
      const { hero } = await request.json().catch(() => ({}));
      if (!hero || typeof hero !== "object" || Array.isArray(hero)) return loi(400, "Thiếu nhân vật");
      const clientLast = Number(hero.last) || 0;   // mốc bản client đang giữ, phải đọc TRƯỚC khi ghi đè
      hero.slot = slot; hero.last = Date.now();
      let kep = null;
      const saved = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      let savedHero=null;try{if(saved)savedHero=JSON.parse(saved.data);}catch{ /* retain the existing malformed-row repair path */ }
      // Explicit admin tools remain separate; ordinary gameplay autosaves must
      // retain server-owned private ledgers even for an administrator account.
      // Admin tools write directly; ordinary autosaves must still merge server-owned
      // fields and the live PvE run. Only the test fixture may replace a character.
      // Audit 22/11/2026 (F03): realm-compat used to let admin autosaves write gold/xu/lvl verbatim;
      // the merge now applies in every mode, so only TEST_MODE fixtures (staging/local) bypass it,
      // and never for a character whose position the server already manages.
      const cu = nd.admin && env.TEST_MODE === '1' && (!savedHero || !serverPositionOwned(savedHero)) ? null : saved;
      let ghi = hero;
      if (cu) {
        const truoc=savedHero;
        if (truoc) {
          // quản trị vừa sửa thẳng DB (qua / qua-tat / cap / phai / luyen) — xem quantri.js danhDauQluc:
          // trong 2 phút sau đó, bản client đang giữ là cũ nên KHÔNG ghi đè; trả bản trong DB để client nạp lại.
          const qluc = Number((truoc.srv || {}).qluc) || 0;
          if (qluc > clientLast && Date.now() - qluc < 120000) {
            truoc.last = qluc;
            return json({ ok: true, boQua: true, nv: truoc });
          }
          const lvlCu = Math.max(1, Number(truoc.lvl) || 1), lvlClient = Number(hero.lvl) || 1;
          if (lvlClient > lvlCu) canhBao(env, nd.ten, "luu-lvl", `lvl ${lvlCu} -> ${lvlClient} (cấp chỉ máy chủ nâng)`);
          const vangClient = Number(hero.gold) || 0;
          if (vangClient > (Number(truoc.gold) || 0)) canhBao(env, nd.ten, "luu-vang", `vàng ${truoc.gold} -> ${vangClient}`);
          ghi = hopNhat(env, nd.ten, hero, truoc);
          ghi.slot = slot; ghi.last = hero.last;
          // lvl/exp/books… đã lấy từ DB ở trên; sách học được (books) → chiêu cấp 1 (đọc sách là học, không tính điểm)
          const books = Array.isArray(ghi.books) ? ghi.books.slice(0, 80) : [];
          if (books.length) {
            ghi.skills = ghi.skills && typeof ghi.skills === "object" ? ghi.skills : {};
            for (const id of books) if (!(Number(ghi.skills[String(id)]) > 0) && LIMIT.chieu[String(Number(id) | 0)]) ghi.skills[String(id)] = 1;
          }
          kiemNhanVat(env, nd.ten, ghi, truoc);   // attr trong quỹ (quỹ nay do máy chủ giữ), điểm còn lại do máy chủ tính
          if (lvlClient !== lvlCu) kep = { lvl: ghi.lvl, exp: ghi.exp };
        }
      }
      // Admin autosaves still cannot smuggle rolled attributes or skip canonicalisation.
      if(!cu&&savedHero)kiemNhanVat(env, nd.ten, ghi, savedHero);
      await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
        .bind(JSON.stringify(ghi), nd.id, slot).run();
      const online = await demTrucTuyen(env.DB.raw || env.DB);
      return json({ ok: true, online: Math.max(1, online), ...(kep ? { kep } : {}) });
    }
    if (phuong === "DELETE") {
      await tradeSchema(env.DB.raw);
      await roomRewardSchema(env.DB.raw);
      const deleted = await env.DB.prepare("DELETE FROM characters WHERE user_id = ? AND slot = ? AND NOT EXISTS (SELECT 1 FROM giao_dich WHERE (a_user = ? AND (a_slot = ? OR a_slot IS NULL)) OR (b_user = ? AND (b_slot = ? OR b_slot IS NULL))) AND NOT EXISTS (SELECT 1 FROM room_rewards WHERE user_id = ? AND slot = ? AND claimed = 0)")
        .bind(nd.id, slot, nd.id, slot, nd.id, slot,nd.id,slot).run();
      if (!deleted.meta?.changes) {
        const remains = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
        if (remains) return loi(409, "Hãy kết thúc giao dịch và nhận thưởng còn chờ trước khi xóa nhân vật");
      }
      return json({ ok: true });
    }
    return loi(405, "Không hỗ trợ");
  }
}
