
import {nextTkAttack} from './tk-attack.js';



import { JxChar } from "../char/jx-char.js";
import {DrinkQueue} from './drink-queue.js';
import {TravelQueue} from './travel-queue.js';
import {sendTravel} from './travel-client.js';
import {CharacterView} from './character-view.js';
import {applyWorldHealth} from './canonical-health.js';
import { NpcPack } from "../npc/npc-pack.js";
import { GameMap, ldist } from "./map.js";
import { GameAudio } from "./audio.js";
import { World } from "./world.js";
import { canPixel, datPixel } from "./pixel-snap.js";
import { Hud, popup } from "./hud.js";
import { DevTool, DEV_ON } from "./devtool.js";
import { QuanTri, loaThongBao } from "./quantri.js";
import { UiWins } from "./uiwin.js";
import { GameWindows } from "./windows.js";
import {soNhapHud,navigateSoNhap} from "./sonhap-hud.js";
import { soNhapSkills } from "./so-nhap-skill.js";
import { npcLuckView } from "./npc-luck.js";
import { alignZoneLevels } from "./map-levels.js";
import { Hotkeys } from "./hotkeys.js";
import { FxPack } from "./fx.js";
import { doHoaThap, datDoHoaThap, dprToiDa, doFps } from "./dohoa.js";   // M5: chế độ đồ họa thấp
import { moBaoLoi } from "./baoloi.js";                                   // A: báo lỗi trong game
import { RoiPack } from "./roi.js";
import { ItemDB, looksOf, syncRanged, isPotion, isPhu, benMax, benCua, weaponKind, laVatTk } from "./itemdb.js";
import {registeredRevival,selectRevivalPoints} from "./revival.js";
import {filterFunctionalNpcs} from "./npc-functions.js";
import {daTauMenu,daTauState} from "./da-tau-ui.js";
import {syncServerLevel} from "./server-progress.js";
import {applyCanonicalHealthReply,applyManaSnapshot,initializeMana} from "./resource-sync.js";
import { NpcDialog, setTextColors, richText } from "./npcdlg.js";
import { fixPoints, mobStats, hamChieu, datLuyen, LUYEN, MOC } from "./rules.js";
import { Net } from "./net.js";
import { TienIch } from "./tienich.js";
import { SvChieu } from "./svchieu.js";import { fmtMoney } from "./money.js";
import { chuanAuto, oTrong, coCho, hopLoc } from "./auto.js";
import { TroThu } from "./trothu.js";
import { HuongDan } from "./huongdan.js"; 
import { NhomZalo } from "./nhomzalo.js"; 

import { VoCongPack, kindOf, isHeal, suaVoCong, auraGhep } from "./vocong.js";
import { ZoneLoading } from "./loading.js";
import { datMocNhan, datCocDao, MocNhanPanel } from "./mocnhan.js";
import { dangKy as dangKySW, taiTruoc } from "./tai-truoc.js";
import { DienThoai } from "./dienthoai.js";
import { chamGiu } from "./chamgiu.js";
import { BieuCam } from "./bieucam.js";
import { BossTG } from "./bosstg.js";
import { SanNhim } from "./sannhim.js";
import { QuaiCanh } from "./quaicanh.js";
import { VaDoi } from "./vadoi.js";
import { ViemDe, VdDoi, laVd } from "./viemde.js"; 
import { QuaiChung } from "./quaichung.js";
import { TuLam } from "./tulam.js";
import { PhongHoa } from "./phonghoa.js";
import { TongKim, laZoneTk } from "./tongkim.js"; 

// V5 UI flag (D-c): MẶC ĐỊNH BẬT. Ghi đè: ?ui=v4 | ?ui=v5, localStorage.vl_uiV5 = "0" | "1".
// Công tắc từ xa B2 (`sv.uiV5 === false` từ /api/toi) TẮT V5 ngay cả khi localStorage/query muốn bật,
// để rollback không cần deploy. Kiểm lại khi đã đăng nhập (sự kiện vl:me từ net.js).
function apDungUiV5() {
  try {
    // Đổi class có thể đổi markup HUD: xoá chữ ký NGAY, mọi nhánh return đều phải dựng lại.
    if (window.P && P.hud) P.hud._nvSig = null;
    const sv = (window.Net && Net.me && Net.me.sv) || {};
    if (sv.uiV5 === false) { document.body.classList.remove("ui-v5"); return; }
    const q = new URLSearchParams(location.search), mode = q.get("ui");
    if (mode === "v4") { document.body.classList.remove("ui-v5"); localStorage.setItem("vl_uiV5", "0"); return; }
    if (mode === "v5") { document.body.classList.add("ui-v5"); localStorage.setItem("vl_uiV5", "1"); return; }
    if (localStorage.getItem("vl_uiV5") === "0") { document.body.classList.remove("ui-v5"); return; }
    document.body.classList.add("ui-v5");
  } catch {}
}
apDungUiV5();
window.__apDungUiV5 = apDungUiV5;
document.addEventListener("vl:me", apDungUiV5);
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const SLOT_N = 3, SLOT_PTR = "vlidle.slot"; 



const SETTINGS_KEY = "vlidle.settings", SETTINGS_DEF = { mobShadow: true, bright: 50, music: 45, sound: 70, showName: true, showLife: false, muted: false, hieuUngNguoi: true };

const SERVERS = [
  { id: 1, n: "Đồ xanh", d: "Chơi Đồ xanh thuần + ngựa cổ điển tại Siêu Quang. Lối chơi nguyên bản." },
  { id: 2, n: "Hoàng Kim", d: "Thêm Đồ Hoàng Kim môn phái, An Bang, Định Quốc…, Bạch Kim môn phái." },
  { id: 3, n: "Tất cả", d: "Mọi trang bị của client: Thanh Câu, Kim Đao, Bạch Hổ, Xích Lân…, ngựa mới." },
];
const SERIES = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
const SERIES_COL = ["#f3d35b", "#6fd46a", "#5fb8ff", "#ff6a3a", "#c8965a"]; 
const ACTS = ["NormalStand1", "FightStand", "NormalRun", "FightRun", "Attack1", "Attack2", "Magic", "Wound", "Die", "SitDown"]; 

const P = {}; 
let world = null, hero = null, cam = { x: 0, y: 0 };
let travelQueue=null,travelBusy=false;
const characterView=new CharacterView();
const cv = $("#cv"), ctx = cv.getContext("2d");

function show(id) {
  if (id !== "s-select") $("#s-select .entry-dialog[open]")?.close();
  $$(".screen").forEach((s) => s.classList.toggle("on", s.id === id));
  $("#hud").classList.toggle("on", id === null);
}

async function boot() {
  dangKySW(); 
  const msg = (s) => ($("#load-msg").textContent = s);
  const j = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); });

  const L = LOADING.start(null, "Đang lấy dữ liệu từ máy chủ…");
  try {
    msg("Đang lấy dữ liệu từ máy chủ…");
    const [jx, npc, maps, mons, chr, skills, audio, ui, hud, win, mobstats, fx, revive, maplist, full, npcDlg, skIcons, mapNpcs, skillTip, pack, , roi, vc, vatBanDo, trangThai, npcThem, pldData, satData, vaData, ttData, lkData, tinData, bcData, btgData, phData] = await Promise.all([
      JxChar.load("assets/web/jxchar/"), NpcPack.load("assets/web/npc/"), j("assets/web/map/map.json"),
      j("assets/data/monsters.json"), j("assets/data/char.json"), j("assets/web/skill/skills.json"), GameAudio.load(), j("assets/ui/ui.json"), Hud.load(), UiWins.load(),
      j("assets/data/mobstats.json"), 
      FxPack.load(), 
      j("assets/data/revive.json"), 
      j("assets/data/maplist.json"), 
      j("assets/web/map/full/index.json").catch(() => null), 
      j("assets/data/npcdialog.json"), 
      j("assets/web/icon/skill-icons.json"), 
      j("assets/data/mapnpcs.json").catch(() => null), 
      j("assets/web/skill/tip.json").catch(() => null), 
      j("assets/server.json").catch(() => null), 
      ItemDB.load(), 
      RoiPack.load().catch(() => null), 
      VoCongPack.load().catch(() => null), 
      j("assets/data/vat-ban-do.json").catch(() => null), 
      j("assets/ui/trang-thai.json").catch(() => null), 
      j("assets/data/npc-them.json").catch(() => null), 
      j("assets/data/phong-lang-do.json").catch(() => null), 
      j("assets/data/sat-thu.json").catch(() => null), 
      j("assets/data/vuot-ai.json").catch(() => null), 
      j("assets/data/tay-tuy.json").catch(() => null), 
      j("assets/data/luyen-ky-nang.json").catch(() => null), 
      j("assets/data/tin-cap-nhat.json").catch(() => null), 
      j("assets/ui/bieu-cam.json").catch(() => null), 
      j("assets/data/boss-tg.json").catch(() => null), 
      j("assets/data/phong-hoa.json").catch(() => null), 
    ].map((p) => L.track(p, 1)));
    if (npcThem && npcDlg) Object.assign(npcDlg.scripts, npcThem.scripts || {});
    themXaPhuTayTuy(npcDlg); themLeQuan(npcDlg);
    BieuCam.nap(bcData);
    P.bossTg = btgData;
    P.phongHoa = phData; PhongHoa.D = phData;
    if (full) mergeFullMaps(maps, hud, full);
    alignZoneLevels(maps.zones, maplist);
    if (skillTip) setTextColors(skillTip.colors); 
    Object.assign(P, { jx, npc, maps, mons: mons.mons, reach: mons.reach, chr, only: (pack && pack.server) || null, factions: skills.factions, skillDb: suaVoCong(skills.skills), skillIcon: skIcons.skills, skillTip, npcDlg, mapNpcs, vatBanDo, trangThai, npcThem, pld: pldData, satThu: satData, vuotAi: vaData, tayTuy: ttData, luyenKy: (lkData && lkData.ky) || {}, tin: (tinData && tinData.tin) || [], audio, ui, hud, win, mobstats, fx, roi, vc, revive, maplist, settings: loadSettings(), dev: { speed: 1 } });
    window.__P = P;                      // hook kiểm thử (dữ liệu bản đồ/vùng/quái) — không dùng trong gameplay
    // Bản web tự chủ: bảo đảm mỗi vùng có danh sách quái HỢP LỆ.
    // maplist của bản gốc có sẵn zone.m nhưng id có thể không nằm trong monsters.json
    // (spawnMob: P.mons[id] không có -> trả null -> vùng không có quái, world.mobs = 0).
    // Town rosters start empty. diemQuai only enables explicitly published native
    // Country wildlife, such as Ba Lang; generic zone-mobs fallback cannot enable it.
    try {
      const zm = await j("assets/data/zone-mobs.json");
      const hopLe = (arr) => (arr || []).filter((id) => P.mons[id]);
      for (const z of P.maps.zones) {
        if (z.kind === "thành" || z.kind === "thôn") { z.m = []; z.boss = null; continue; }
        let m = hopLe(z.m);
        if (!m.length) m = hopLe(zm[z.id]);
        if (m.length) z.m = m;
      }
    } catch (e) { /* thiếu tệp: giữ nguyên dữ liệu gốc */ }
    datLuyen(P.skillDb, P.factions); 
    P.audio.setVolume("music", P.settings.music / 100); P.audio.setVolume("sfx", P.settings.sound / 100); if (P.settings.muted) P.audio.setMuted(true); applyBright();

    document.documentElement.style.setProperty("--jxcur", P.hud.cursorCss(0));
    document.body.classList.add("jxcur");
    keys = new Hotkeys(P.hud.M.hotkeys, keyAct);
  } catch (e) { L.end(); msg("Lỗi: " + e.message + " — mở game bằng Chay_Game.bat (node chay-game.js)"); return; }
  addEventListener("pointerdown", () => P.audio.unlock(), { capture: true });
  addEventListener("keydown", () => P.audio.unlock(), { capture: true });

  for (const u of ["chon-may-chu/selectsever.webp", "entry-redesign/character-courtyard.webp", ...Object.values(P.ui.focus).map((x) => x.file)]) new Image().src = "assets/ui/" + u;
  Net.onLost = kicked;

  Net.wsNghe("btg", (m) => BossTG.capNhat(m.b));
  Net.wsNghe("rtb", (m) => ruongNhan(m.ds)); 
  Net.wsNghe("snh", (m) => SanNhim.capNhat(m.s)); 
  Net.wsNghe("mcv", (m) => QuaiCanh.capNhat(m.s)); 


  Net.wsNghe("chieu", (m) => {
    const w = world; if (!w || P.settings.hieuUngNguoi === false || !hero || m.ten === hero.name) return;
    const e = m.pt != null ? [...w.ptKhac.values()].find((c) => c.chu === m.ten && c.so === m.pt) : w.others.get(m.ten); 
    if (!e || ldist(e.x, e.y, w.player.x, w.player.y) > 1200) return;
    w.chieuAo(m.id, m.lv, e, [m.px - m.x + e.x, m.py - m.y + e.y]);
  });
  BossTG.api = { msg: (t, k) => (k === "canh" ? P.hud.canh(t) : P.hud.msg(t, MAU_TIN[k])), bao: (h) => GW && GW.bao(h), ketQua: (ds) => GW && GW.ketQuaBoss(ds), tenMon: (k) => (ItemDB.item(k) || {}).n || k, fmt: fmtSo };
  SanNhim.api = { msg: (t, k) => P.hud.msg(t, MAU_TIN[k]), canh: (t) => P.hud.canh(t), tenMon: (k) => (ItemDB.item(k) || {}).n || k, fmt: fmtSo };

  TuLam.api = { hero: () => hero, world: () => world, msg: (t) => P.hud.msg(t), canh: (t) => P.hud.canh(t),
    boKet: () => { if (thanh && performance.now() - thanh.t0 > 20000) { thanh = null; if (world) { world.holdMove = false; world.resting = false; } } }, 
    ban: () => !!(zoneLoad || thanh || diXe || bossDi || (world && world.bossGan(false))), veThanh, lamThanh: (why) => { thanh = { buoc: "di", t0: performance.now(), why }; },
    xe: (o) => { diXe = { z: o.thanh || o.bai || 0, t0: 0, c: !!o.c, ...(o.thanh ? { thanh: 1 } : {}), ...(o.sat ? { sat: 1 } : {}) }; },
    baiTreo, thanhVe: () => (shopTown() || townZone() || {}).id, laThanh: (z) => TOWN_KINDS.has(z.kind), laBai: (z) => FARM_KINDS.has(z.kind) && !z.chiThuyen, laQc: (id) => laQc({ id }), moBai: (id) => { const z = P.maps.zones.find((x) => x.id === id); return !!z && moBai(z); },
    npcDt: (w) => w.npcs.find((n) => n.script && /seasonnpc\.lua$/i.test(n.script)) || null, npcSat: (w) => w.npcs.find((n) => n.sat) || null,
    satBoss: (nv) => (P.satThu && P.satThu.boss[nv]) || null, applyServer, luu: save,
    veNha: (o) => { if (o.x != null) hero.diemCu = { z: o.z, x: o.x, y: o.y, ...(o.c ? { c: 1 } : {}) }; diXe = { z: o.z, t0: 0, c: !!o.c }; }, batAuto: () => { if (world && !world.auto) toggleAuto(); } };

  Net.wsNghe("vt", (m) => { if (world) world.themMoc(m.ten, m.tr); }); 
  Net.wsNghe("va", (m) => VaDoi.capNhat(m.p));
  Net.wsNghe("vah", (m) => VaDoi.viTri(m.q));
  Net.wsNghe("vat", (m) => VaDoi.trangThai(m.st));
  Net.wsNghe("vd", (m) => VdDoi.capNhat(m.p)); Net.wsNghe("vdh", (m) => VdDoi.viTri(m.q)); Net.wsNghe("vdt", (m) => VdDoi.trangThai(m.st)); Net.wsNghe("vdc", (m) => ViemDe.chieu(m)); 

  Net.wsNghe("qc", (m) => QuaiChung.capNhat(m.p));
  Net.wsNghe("qch", (m) => QuaiChung.viTri(m.q, m.ts, m.d)); 
  Net.wsNghe("qct", (m) => QuaiChung.trangThai(m.st));

  Net.wsNghe("ph", (m) => PhongHoa.capNhat(m.p));
  Net.wsNghe("phh", (m) => PhongHoa.viTri(m.q, m.ts));
  Net.wsNghe("pht", (m) => PhongHoa.trangThai(m.st));
  Net.wsNghe("phLich", (m) => { PhongHoa.lich = m.l; });

  Net.wsNghe("tkMo", (m) => TongKim.moPhong(m));
  Net.wsNghe("tk", (m) => TongKim.capNhat(m.p));
  Net.wsNghe("tkh", (m) => TongKim.viTri(m.q, m.ts, m.d)); 
  Net.wsNghe("tkc", (m) => TongKim.chieu(m.c));
  Net.wsNghe("tkt", (m) => TongKim.trungMinh(m));
  Net.wsNghe("tkst", (m) => TongKim.trangThai(m.st));
  Net.wsNghe("tkk", (m) => TongKim.giet(m.k));
  Net.wsNghe("tkhn", (m) => TongKim.hoiTu(m)); 
  Net.wsNghe("tkBuff", (m) => TongKim.nhanBuff(m)); 
  Net.wsNghe("lichHd", () => { if (HD) HD.taiLich(); }); 
  PhongHoa.api = { msg: (t, mau) => P.hud.msg(t, typeof mau === "string" && mau[0] === "#" ? [1, 3, 5].map((i) => parseInt(mau.slice(i, i + 2), 16)) : undefined), veThanh: () => phVeThanh(),

    duoiMM: () => { const mm = P.hud && P.hud.mm; let b = 0; if (mm) for (const e of mm.querySelectorAll("*")) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(); if (r.height && r.bottom > b) b = r.bottom; } return b; } };
  TongKim.api = { msg: PhongHoa.api.msg, duoiMM: PhongHoa.api.duoiMM, ten: () => (hero ? hero.name : ""), o: () => (hero ? hero.slot | 0 : 0), dt: () => !!(DT && DT.on), fps: () => fpsLast,
    attackTicket: frame => {
      if(!hero||frame.cid!==travelQueue?.active?.cid||frame.epoch!==(hero.srv?.travelEpoch??0))throw Error('Phiên đánh đã thay đổi — hãy vào lại chiến trường');
      return nextTkAttack(sessionStorage,frame,travelQueue.active.stream);
    },
    qt: () => !!(Net.me && Net.me.admin), 
    taiLai: () => { if (world && !zoneLoad) gotoZone(world.zone, { at: [world.player.x, world.player.y] }); }, 
    veBienKinh: (cau) => tkVeBienKinh(cau) }; 

  Net.wsNghe("buaDoi", (m) => { if (world) world.buaTuDoi(m.id, m.lv); });
  VaDoi.api = { sinh: (w, s, vt) => { const B = VaDoi.p && P.vuotAi && P.vuotAi.cap.find((c) => c.cap === VaDoi.p.cap); if (!B) return null; const m = vaQuai(w, B, { id: s[1], lv: s[2], he: s[3], ten: s[4], hp: s[5], boss: s[8], at: vt ? [vt.x, vt.y] : [s[6], s[7]] }); if (m) m.home = [s[6], s[7]]; return m; } };

  VdDoi.api = { sinh: (w, s, vt) => { const m = vaQuai(w, { dot: [] }, { id: s[1], lv: s[2], he: s[3], ten: s[4], hp: s[5], boss: s[8], at: vt ? [vt.x, vt.y] : ViemDe.diem(w, s[6], s[7]) }); if (m) { m.home = ViemDe.diem(w, s[6], s[7]); m.vd = 1; m.dmg = [s[9], s[10]]; m.ar = s[11]; m.def = s[12]; if (s[13] > 0) m.res = Object.fromEntries(Object.entries(m.res).map(([k, r]) => [k, Math.min(r, s[13])])); } return m; } };
  ViemDe.api = { P, hero: () => hero, world: () => world, NPCD: () => NPCD, GW: () => GW, applyServer, diPld, travel:travelAction, richText, pulsing: () => pulsing, zoneLoad: () => zoneLoad, giayMs, dungVat: (b, them) => dungVat(b, them), MAU_KN: MAU_TIN.kn };
  Net.onWarn = (t) => { if (world && hudMounted) P.hud.msg(t); };
  startScreen().finally(() => L.end()); 
}

function fail(e) {
  console.error(e); LOADING.giu = false; LOADING.end(); show("s-load"); $("#load-msg").textContent = "Lỗi: " + (e && e.message || e);
  const b = $("#load-lai"); if (b) { b.style.display = ""; b.onclick = () => location.reload(); } 
}



async function startScreen() {
  let ok;
  try { ok = await Net.check(); } catch (e) { return loginScreen("Không vào được máy chủ: " + e.message); }
  if (ok) selectScreen(); else loginScreen();
}
function loginScreen(err = "") {
  show("s-login");
  $("#lg-err").textContent = err;

  if (!err) Net.call("GET", "trang-thai").then((j) => { if (j && j.baoTri && !$("#lg-err").textContent) $("#lg-err").textContent = j.baoTri.cau; }).catch(() => {});
  $("#lg-sv").textContent = (SERVERS.find((s) => s.id === P.only) || {}).n || "";
  // ô "Nhớ tài khoản" của khung client: nhớ riêng TÊN tài khoản trên máy này (không lưu mật khẩu)
  let nho = ""; try { nho = localStorage.getItem("vlidle.tk") || ""; } catch {}
  $("#lg-remember").checked = !!nho; if (nho && !$("#lg-name").value) $("#lg-name").value = nho;
  $("#lg-huy").onclick = () => { $("#lg-name").value = ""; $("#lg-pass").value = ""; $("#lg-err").textContent = ""; $("#lg-remember").checked = false; try { localStorage.removeItem("vlidle.tk"); } catch {} $("#lg-name").focus(); };
  $("#lg-form").onsubmit = async (e) => {
    e.preventDefault();
    const ten = $("#lg-name").value.trim(), mk = $("#lg-pass").value;
    if ($("#lg-ok").disabled) return;
    if (!ten || !mk) { $("#lg-err").textContent = "Nhập tên tài khoản và mật khẩu"; return; }
    $("#lg-ok").disabled = true; $("#lg-ok").textContent = "Đang đăng nhập…"; $("#lg-err").textContent = "";
    try { await Net.login(ten, mk); try { if ($("#lg-remember").checked) localStorage.setItem("vlidle.tk", ten); else localStorage.removeItem("vlidle.tk"); } catch {} $("#lg-pass").value = ""; P.audio.ui("click"); selectScreen(); }
    catch (er) { $("#lg-err").textContent = er.message; }
    finally { $("#lg-ok").disabled = false; $("#lg-ok").textContent = "Đăng nhập"; }
  };
  ($("#lg-name").value ? $("#lg-pass") : $("#lg-name")).focus();
}

function kicked(t) {
  if (world) stopGame();
  hero = null;
  loginScreen(t);
}


const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CS = { sel: 0, del: -1, slots: [] };

const facOf = (h) => (h.fac == null ? { n: "Vô Môn Phái", series: h.series } : P.factions.find((x) => x.id === h.fac));

function selectScreen() {


  $("#lg-pass").value = "";
  CS.slots = [...Array(SLOT_N).keys()].map(loadSlot);
  CS.del = -1;
  let ptr = -1; try { ptr = +localStorage.getItem(SLOT_PTR); } catch {}
  CS.sel = Number.isInteger(ptr) && CS.slots[ptr] ? ptr : Math.max(0, CS.slots.findIndex(Boolean));
  $("#cs-row").innerHTML = CS.slots.map((h, i) => {
    const f = h && facOf(h);
    const valid = h && f;
    const series = ["kim", "moc", "thuy", "hoa", "tho"][f?.series];
    const sex = h?.sex === "f" ? "nu" : "nam";
    const picture = valid && series ? `<img class="entry-avatar" alt="" src="assets/ui/entry-redesign/roster-${series}-${sex}.webp">` : '<span class="entry-empty" aria-hidden="true">+</span>';
    return `<button type="button" class="cs-slot" data-i="${i}" aria-pressed="false"><span class="entry-stage">${picture}</span><span class="entry-nameplate"><strong>${valid ? esc(h.name) : "Vị trí trống"}</strong><small>${valid ? `Cấp ${h.lvl | 0 || 1} · ${esc(f.n)}` : "Tạo nhân vật mới"}</small></span></button>`;
  }).join("");
  $$("#cs-row .cs-slot").forEach((el) => {
    el.onclick = (event) => {
      const slot = +el.dataset.i;
      if (slot === CS.sel) {
        if (event.detail > 0 && (event.pointerType === "touch" || DienThoai.bat())) csEnter();
        return;
      }
      CS.sel = slot;
      P.audio.ui("click");
      csPanel();
    };
    el.ondblclick = () => { CS.sel = +el.dataset.i; csEnter(); };
  });
  show("s-select");
  csPanel();
}

function csPanel() {
  $$("#cs-row .cs-slot").forEach((el) => {
    const selected = +el.dataset.i === CS.sel;
    el.classList.toggle("on", selected);
    el.setAttribute("aria-pressed", String(selected));
  });
  const h = CS.slots[CS.sel], f = h && facOf(h), del = CS.del === CS.sel;
  const sv = h && SERVERS.find((x) => x.id === h.server);
  const co = !!(h && f); // ô đang chọn có nhân vật
  const cap = co ? `Cấp ${h.lvl | 0 || 1} · ${esc(f.n)} · ${SERIES[f.series]}` : "Hãy tạo nhân vật để bước vào giang hồ";
  const them = co ? `Ngân lượng ${fmtMoney(h.gold || 0)} · Lần chơi cuối ${h.last ? new Date(h.last).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "-"}${sv ? " · " + esc(sv.n) : ""}` : "";
  // thanh dưới + nút + mũi tên: hình và tọa độ của client PC (dn-jx.css); nút xám = chưa dùng được
  $("#cs-panel").innerHTML = `
    <div class="entry-details"><strong>${co ? esc(h.name) : `Vị trí ${CS.sel + 1} · trống`}</strong>
      <span>${cap}</span>${them ? `<small>${them}</small>` : ""}<small>Tài khoản: ${esc(Net.me.ten)}</small></div>
    <div class="entry-actions">
      <button class="entry-btn primary" id="${co ? "cs-go" : "cs-new"}">${co ? "Vào trò chơi" : "Tạo nhân vật"}</button>
      ${co ? '<button class="entry-btn" id="cs-del">Xóa nhân vật</button>' : ""}
      <button class="entry-btn" id="cs-out">Đăng xuất</button>
    </div>
    ${del && co ? `<dialog class="entry-frame entry-dialog" aria-labelledby="entry-delete-title">
      <h2 id="entry-delete-title">Xóa nhân vật</h2>
      <p>Xóa vĩnh viễn <b>${esc(h.name)}</b> (cấp ${h.lvl | 0 || 1})? Không thể khôi phục.</p>
      <div class="entry-delete-error" role="status"></div>
      <div class="entry-actions"><button class="entry-btn" id="cs-deln" autofocus>Hủy</button><button class="entry-btn danger" id="cs-dely">Xác nhận xóa</button></div>
    </dialog>` : ""}`;
  const dialog = $(".entry-dialog");
  const cancelDelete = () => { CS.del = -1; csPanel(); $("#cs-del")?.focus(); };
  if (dialog) {
    dialog.showModal();
    dialog.oncancel = (event) => {
      event.preventDefault();
      if (!$("#cs-dely").disabled) cancelDelete();
    };
  }
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = () => { P.audio.ui("click"); fn(); }; };
  on("#cs-go", csEnter);
  on("#cs-new", csEnter);
  on("#cs-del", () => { CS.del = CS.sel; csPanel(); });
  on("#cs-deln", cancelDelete);
  on("#cs-dely", async () => {
    const confirm = $("#cs-dely"), cancel = $("#cs-deln"), slot = CS.sel;
    if (confirm.disabled) return;
    confirm.disabled = cancel.disabled = true;
    confirm.textContent = "Đang xóa…";
    try { await Net.remove(slot); selectScreen(); $("#cs-row .on")?.focus(); }
    catch (e) {
      if (e.ma !== "het-phien") {
        dialog.querySelector(".entry-delete-error").textContent = e.message;
        confirm.disabled = cancel.disabled = false;
        confirm.textContent = "Xác nhận xóa";
        cancel.focus();
      }
    }
  });
  on("#cs-out", async () => { await Net.logout(); loginScreen(); });
}


let csVao = false;
function csEnter() {
  if (csVao) return;
  const h = CS.slots[CS.sel];
  try { localStorage.setItem(SLOT_PTR, String(CS.sel)); } catch {}
  if (!h) return serverScreen(CS.sel);
  hero = h; csVao = true; enterGame().catch(fail).finally(() => { csVao = false; });
}

addEventListener("keydown", (e) => {
  if (!$("#s-select").classList.contains("on") || CS.del >= 0 || !e.target.closest?.("#cs-row")) return;
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  e.preventDefault();
  CS.sel = (CS.sel + (e.key === "ArrowLeft" ? SLOT_N - 1 : 1)) % SLOT_N;
  csPanel();
  $("#cs-row .on")?.focus();
});

// ---------- chọn server ----------
function serverScreen(slot) {
  show("s-server");
  const L = SERVERS.filter((s) => !P.only || s.id === P.only);
  let cur = L[0];
  $("#servers").innerHTML = L.map((s) => `<button type="button" class="sv-row entry-btn" data-id="${s.id}" aria-pressed="false">${esc(s.n)}</button>`).join("");
  // danh sách + khung tên / mô tả bên phải như client PC: bấm 1 lần = chọn, Xác nhận (hoặc bấm đúp) = sang tạo nhân vật
  const pick = (id) => {
    cur = L.find((s) => s.id === id) || L[0];
    $$("#servers .sv-row").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.id === cur.id)));
    $("#sv-nm").textContent = cur.n; $("#sv-d").textContent = cur.d;
  };
  $$("#servers .sv-row").forEach((b) => { b.onclick = () => { P.audio.ui("click"); pick(+b.dataset.id); }; b.ondblclick = () => createScreen(cur.id, slot); });
  $("#sv-ok").onclick = () => { P.audio.ui("click"); createScreen(cur.id, slot); };
  $("#sv-back").onclick = () => selectScreen();
  pick(cur.id);
}




const NOVICE_LV = 10;

const CAMP = { shaolin: "Chính phái", tianwang: "Tà phái", tangmen: "Trung lập", wudu: "Tà phái", emei: "Chính phái", cuiyan: "Trung lập",
  gaibang: "Chính phái", tianren: "Tà phái", wudang: "Chính phái", kunlun: "Trung lập", huashan: "Trung lập" };


const SERIES_FLAVOR = [
  "Ngoại công cương mãnh, cận chiến dũng mãnh vô song.",
  "Thân pháp phi phàm, ám khí cơ quan và độc sát trí mạng.",
  "Kiếm pháp băng sát làm chậm và trị liệu cứu nhân độ thế.",
  "Chưởng pháp và đao pháp bạo liệt, hỏa thiêu liên hoàn cuồng bạo.",
  "Kiếm khí lợi đánh, nội lực hư thực huyền diệu, quyền pháp vô song.",
];
const GAME_VER = "0.1.0";

function taiAnhTaoNv() {
  for (const u of ["tao_nv/newchar.webp", ...Object.values(P.ui.focus).map((x) => x.file)]) new Image().src = "assets/ui/" + u;
}
function createScreen(server, slot) {
  taiAnhTaoNv();
  const st = { sex: "m", s: 0 };
  $("#cc-ver").textContent = "Ver. " + GAME_VER;
  $("#cc-name").value = ""; $("#cc-err").textContent = "";
  $("#cc-series").innerHTML = SERIES.map((n, i) => `<button type="button" class="entry-btn cc-se" data-se="${i}" aria-label="Hệ ${n}" aria-pressed="false">${n}</button>`).join("");
  const sync = () => {

    const facs = P.factions.filter((f) => f.series === st.s && !f.nhap), ok = facs.length > 0;
    $$("#s-create .cc-char").forEach((el) => {
      const sx = el.dataset.sx, sp = P.ui.focus[st.s + sx];
      el.setAttribute("aria-pressed", String(sx === st.sex));
      const i = el.querySelector("i");
      i.style.width = sp.frames * 100 + "%";
      i.style.backgroundImage = `url('assets/ui/${sp.file}')`;
      i.style.animation = `ccWalk ${(sp.frames * 0.12).toFixed(2)}s steps(${sp.frames}) infinite`;
    });
    $$("#cc-series .cc-se").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.se === st.s)));
    const list = facs.map((f) => {
      const note = CAMP[f.key]; // server1 tiếp dẫn và AddFaction chỉ kiểm ngũ hành

      return `${f.n.replace(/ phái$/, "").replace(/ môn$/, " Môn")} (${note})`;
    });
    const join = list.length > 1 ? list.slice(0, -1).join(", ") + " hoặc " + list[list.length - 1] : list[0];
    $("#cc-detail").textContent = `Hệ ${SERIES[st.s]}: Có thể gia nhập ${join}. ${SERIES_FLAVOR[st.s]}`;
    $("#cc-warn").textContent = ok ? "" : `Hệ ${SERIES[st.s]} không có môn phái nhận đệ tử ${st.sex === "f" ? "nữ" : "nam"}. Hãy chọn lại giới tính hoặc hệ khác!`;
    $("#cc-ok").disabled = !ok;
  };
  $$("#s-create .cc-char").forEach((el) => (el.onclick = () => { st.sex = el.dataset.sx; P.audio.ui("click"); sync(); }));
  $$("#cc-series .cc-se").forEach((b) => (b.onclick = () => { st.s = +b.dataset.se; P.audio.ui("click"); sync(); }));
  $("#cc-cancel").onclick = () => { P.audio.ui("click"); selectScreen(); };
  const ok = async () => {
    if ($("#cc-ok").disabled) return;
    const name = $("#cc-name").value.trim().replace(/\s+/g, " ").slice(0, 14);
    if (name.length < 2) { $("#cc-err").textContent = "Tên nhân vật cần ít nhất 2 ký tự"; $("#cc-name").focus(); return; }
    const start = P.chr.start.find((s) => s.series === st.s && s.sex === (st.sex === "f" ? 1 : 0));


    const h = { v: 1, slot, name, server: 0, sex: st.sex, fac: null, facKey: null, series: st.s, lvl: 1, exp: 0, gold: 0, start, looks: {}, attr: { str: 0, dex: 0, vit: 0, eng: 0 }, pts: 0, skPts: 0, zone: null };
    $("#cc-ok").disabled = true; $("#cc-err").textContent = "";
    try { await Net.create(slot, h); }
    catch (e) { if (e.ma !== "het-phien") { $("#cc-err").textContent = e.message; $("#cc-ok").disabled = false; $("#cc-name").focus(); } return; }
    hero = loadSlot(slot);
    P.audio.ui("levelup"); enterGame().catch(fail);
  };
  $("#cc-ok").onclick = ok;
  $("#cc-name").onkeydown = (e) => { if (e.key === "Enter") ok(); };
  sync();
  show("s-create");
  $("#s-create").scrollTop = 0;
  if (!DienThoai.bat()) $("#cc-name").focus({ preventScroll: true });
}


const mainZones = () => P.maps.zones.filter((z) => z.kind === "chính" && !z.chiThuyen).sort((a, b) => a.lo - b.lo); 


const capVao = (z) => (FARM_KINDS.has(z.kind) ? Math.max(1, (z.lo | 0) - (luat().thieuCap | 0)) : 1);
const moBai = (z) => Net.server ? true : (hero.lvl || 1) >= capVao(z); 
const chuaMo = (z) => `Cần đạt cấp ${capVao(z)} mới vào được ${z.n}`;


const START_ZONE = 53;



async function enterGame() {
  LOADING.start(null, "Đang vào game…"); LOADING.giu = true;
  try { await taiTruoc(LOADING, P, hero).catch(() => {}); LOADING.start(null, "Đang vào game…"); await vaoGame(); } finally { LOADING.giu = false; LOADING.end(); }
}
async function vaoGame() {
  if (Net.server) { Net.ganDanh(hero, hero.slot | 0); SvChieu.mount(() => world, hero, (id) => (P.skillDb[id] || {}).n || null); } window.__p1world = () => world; window.__p1soNoi = () => ({ soNoi: (world && world.soNoi ? world.soNoi.length : -1), actors: world ? [...world.others.values()].map((e) => [e.name, e.hp, e.hpMax]) : [] });
    // kiểm tra vẽ: thanh máu quái + số sát thương bay lên (không cần vòng lặp hình đang chạy)
    window.__p1ve = () => {
      if (!world) return "no world";
      const cv = document.createElement("canvas"); cv.width = 400; cv.height = 320;
      const ctx = cv.getContext("2d");
      const dmg = { kind: "other", name: "ThuNghiem", x: 200, y: 220, top: 150, hp: 40, hpMax: 100, sex: 0, look: {}, dir: 0, t: 0, act: "stand", cp: 0 };
      world.drawHeroLabel(ctx, dmg);
      const band = ctx.getImageData(140, 130, 120, 30).data;
      let barPixels = 0;
      for (let i = 3; i < band.length; i += 4) if (band[i] > 0) barPixels++;
      world.others.set("__t", dmg);
      world.soSatThuong("__t", 123);
      const soNoi = world.soNoi.length;
      world.drawSoNoi(ctx);
      world.others.delete("__t");
      const probe = world.P.jx.look({ sex: "m", helm: 18, armor: 10, weapon: 5, hose: 0 });
      return { barPixels, soNoi, lookParts: probe.parts, lookNotes: (probe.notes || []).slice(0, 2) };
    };
    // D2: vẽ một khung thật ra canvas rồi trả PNG (không cần requestAnimationFrame của tab)
    window.__p1anh = async (opt) => {
      opt = opt || {};
      if (!world) return "no world";
      try {
        const W = opt.w || 960, H = opt.h || 600;
        const cv = document.createElement("canvas");
        cv.width = W; cv.height = H;
        const ctx = cv.getContext("2d");
        const p = world.player;
        // actor phụ đặt cạnh nhân vật nếu payload không kèm toạ độ (để ảnh có thanh máu + số sát thương)
        const others = (opt.others || []).map((a) => {
          const first = (a.tr && a.tr[0]) || [];
          const hasPos = first[1] || first[2];
          return Object.assign({}, a, { tr: hasPos ? a.tr : [[Date.now(), p.x + 90, p.y, 0]] });
        });
        if (others.length) {
          world.setOthers(others);
          // nạp hình cho look mới (như vòng lặp game vẫn làm) rồi mới vẽ
          for (const e of world.others.values()) {
            if (e.look) { try { await world.P.jx.ensure(e.look, "NormalStand1"); } catch (x) { /* thiếu hình: bỏ qua */ } }
          }
        }
        for (const d of opt.dmg || []) world.soSatThuong(d[0], d[1]);
        const cam = { x: p.x - W / 2, y: p.y - H / 2 };
        world.draw(ctx, cam, W, H);
        return cv.toDataURL("image/png");
      } catch (e) {
        return "loi ve: " + e.message;
      }
    };
    window.__p1ngoai = (list) => {
      if (!world) return "no world";
      world.setOthers(list || []);
      return [...world.others.values()].slice(0, 4).map((e) => ({
        n: e.name, sex: e.sex, parts: e.look ? e.look.parts : null, riding: e.look ? e.look.riding : null,
      }));
    }; 
  show("Đang vào game…"); $("#load-msg").textContent = "Đang vào game…";
  pending.kills.length = 0; pending.at.length = 0; pending.nhat.length = 0; pending.deaths = 0;
  travelQueue=null;
  pldLich=null;pldTrip=null;
  if(Net.server)pending.uong=new Map();
  else{
    let storage;try{storage=sessionStorage;}catch{}
    const queue=new DrinkQueue(storage),enteringHero=hero;pending.uong=queue;
    queue.open(`${Net.me.ten}:${hero.slot|0}`);
    const opened=await Net.call('POST','drink-stream',{o:hero.slot|0});
    if(hero!==enteringHero||pending.uong!==queue)return;
    Object.assign(hero,opened.nv);queue.bind(opened.drinks);bagMinus(queue);
    characterView.bind(opened.character);
    const trips=new TravelQueue(storage);trips.open(`${Net.me.ten}:${hero.slot|0}:${opened.drinks.cid}`);
    if(!trips.bind(opened))throw Error('Không khôi phục được yêu cầu chuyển bãi — hãy vào lại nhân vật');
    travelQueue=trips;
    if(trips.pending){
      let recovered;
      try{recovered=await sendTravel(trips,(packet,opt)=>Net.travel(enteringHero.slot|0,packet,opt));}
      catch(error){if(!error.reconciled)throw error;recovered=error.reconciled;P.hud.msg(error.message);}
      if(hero!==enteringHero||travelQueue!==trips)return;
      Object.assign(hero,recovered.nv);queue.ack(recovered.drinks);bagMinus(queue);
      characterView.observe(recovered);
    }
    portalView();
  }
  syncRanged(hero);
  ptTheo = null;   
  chuanAuto(hero, potHp); thanh = null; diXe = null;
  thuongCho = []; thuongDau = true; thuongVe = -1; P.hud.datThuong(0); 
  ItemDB.vuKhi = luat().vuKhi || null; 
  if (hero.oChieu) delete hero.oChieu.phim; 
  const zs = mainZones(), v = hero.viTri, cu = v && P.maps.zones.find((z) => z.id === v.z && moBai(z) && vaoDuoc(z));

  const tkDi = v && P.maps.zones.some((z) => z.id === v.z && laTk(z)) ? await tkDangNhap() : null;
  const zone = (tkDi && tkDi.zone) || cu || P.maps.zones.find((z) => z.id === START_ZONE) || zs.find((z) => z.id === hero.farmZone) || [...zs].reverse().find((z) => z.lo <= hero.lvl) || zs[0];
  await gotoZone(zone, tkDi ? (tkDi.at ? { at: tkDi.at } : {}) : { ...(cu && Number.isFinite(v.x) && Number.isFinite(v.y) ? { at: [v.x, v.y] } : {}), ...(cu && v.c ? { chung: true } : {}) }); 
  world.auto = false;

  { const p = world.player; p.goal = null; p.path = null; p.target = null; p.loot = null; p.talkTo = null; p.manual = false; }


  const tiepDanh = !!hero.tuDanh && FARM_KINDS.has(world.zone.kind) && world.player.hp > 0;
  if (tiepDanh) { world.auto = true; world.neo = [world.player.x, world.player.y]; }
  mountHud();
  if (DT) DT.vaoGame(); 
  P.hud.datBoCuc(hero.auto.boCuc); 
  setHudMap();


  skillHud();
  P.hud.setAuto(world.auto);
  P.hud.setToggle("Horse", !!(hero.looks && hero.looks.horse) && !hero.rideOff); 
  show(null);
  daTau({viec:"ds"},true); // restore persisted daily task without opening a dialogue
  P.hud.msg(`${hero.name} vào ${world.zone.n}${world.chung ? ` (quái chung)` : ""}. Bấm đất để đi, bấm quái để đánh · Space: tự đánh · F1: giúp đỡ · đi bãi luyện công: nói chuyện với Xa phu, về thành: Thổ Địa Phù`);
  if (tiepDanh) P.hud.msg("Tự đánh: Bật — lần trước thoát game lúc đang tự đánh (Space để tắt)");

  { const moi = tinChuaXem(); GW.datTinMoi(moi.length > 0); if (moi.length) P.hud.msg(`Có ${moi.length} tin cập nhật mới — mới nhất: ${moi[0].ten} (${moi[0].ngay}). Bấm Esc → Tin cập nhật để xem.`, [255, 217, 78]); }

  if (hero.xoaMk) {
    const s = String(hero.xoaMk), so = (t) => +new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
    const xoa = so(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) + 7 * 864e5), nay = so(Date.now() + 7 * 3600e3);
    if (nay === xoa) P.hud.msg("Hôm nay là ngày xác nhận xóa pass rương — đến Lệ quân (Ba Lăng huyện) để xác nhận, qua hôm nay đăng ký sẽ bị hủy");
    else if (nay < xoa) P.hud.msg(`Pass rương sẽ được xóa vào ngày ${ngayXoaMk(xoa)} — đúng ngày đến Lệ quân xác nhận, nếu không đăng ký xóa pass rương sẽ bị hủy`);
  }
  saveCleanup();
  if (!looping) { looping = true; requestAnimationFrame(loop); }
}


function leaveGame() {
  P.audio.ui("click");
  save(); Net.flush();
  const o = hero.slot | 0;
  Net.leave(o, false, takePending()).then((j) => { if (j && j.nv && Net.me && Net.me.nv[o]) Object.assign(Net.me.nv[o], j.nv); });
  stopGame();
  selectScreen();
}
function stopGame() {
  zoom = 1; fpsEl.textContent = "";
  if (dev) dev.toggle(false);
  qt.toggle(false);
  Net.wsDong(); BossTG.thoat(); SanNhim.thoat(); QuaiCanh.thoat(); VaDoi.thoat(); VdDoi.thoat(); 
  if (HD) { HD.dong(); HD.L = null; HD.api.chamDo(false); } 
  if (mocNhan) mocNhan.update(null); 
  P.hud.keoBang(false); 
  document.querySelector(".qt-loa")?.classList.remove("on"); 
  if (GW) GW.closeAll();
  if (NPCD) NPCD.close();
  P.dev.speed = 1;
  world = null; simAt = 0; P.audio.stopMusic();
}



const LOADING = new ZoneLoading();
const MAP_EST = 2.5e6, ACT_EST = 60e3, TILE_EST = 1.5e6; 






let zoneLoad = null, zoneToi = null, chungToi = false; 
const TAI_PHAN = { quai: 30000, nguoi: 20000, o: 15000 };
const DUNG_YEN = 10000; 


const coHanP = (p, ms, ten, L) => {
  if (L) L.luc = performance.now();
  let xong = false;
  const bao = (t) => () => { if (!xong) console.warn(`Tải ${ten}: ${t} — vào bài trước, tải tiếp sau`); };
  return Promise.race([Promise.resolve(p).catch((e) => console.warn(" lỗi:" + ten + " lỗi:", e)), new Promise((r) => setTimeout(r, ms)).then(bao(`quá ${ms / 1000} giây`)),
    ...(L ? [L.dungYen(DUNG_YEN).then(bao(`thanh tải đứng yên ${DUNG_YEN / 1000} giây`))] : [])]).finally(() => { xong = true; });
};
function gotoZone(zone, opt = {}) {
  if (zoneLoad) return zoneLoad;
  Net.privateFarmLifecycle?.leave(world);
  const L = LOADING.start(zone.n);
  zoneToi = zone.id; chungToi = !!opt.chung && laQc(zone);
  zoneLoad = loadZone(zone, opt, L)
    .catch((e) => { console.warn("Đổi bản đồ lỗi — thử lại:", e); return new Promise((r) => setTimeout(r, 1500)).then(() => loadZone(zone, opt, LOADING.start(zone.n))); })
    .finally(() => { zoneLoad = null; zoneToi = null; chungToi = false; L.end(); });
  return zoneLoad;
}
function portalView() {
  if(Net.server||!hero)return;
  const point=hero.srv?.portal;
  if(point)hero.diemCu={z:point.z,x:point.x,y:point.y,...(point.c===1?{c:1}:{})};
  else delete hero.diemCu;
}
async function loadTravelSnapshot(snapshot,opt={}) {
  const point=snapshot.nv?.viTri,z=P.maps.zones.find(zone=>zone.id===point?.z);
  if(!z)throw Error('Chưa có bản đồ máy chủ xác nhận — hãy tải lại game');
  if(snapshot.travel?.moved===false&&snapshot.travel.effectEpoch===snapshot.character?.epoch&&world?.zone.id===point.z&&!!world.chung===(point.c===1)){
    world.player.x=point.x;world.player.y=point.y;if(snapshot.health)applyCanonicalHealthReply(hero,world,pending.uong.cid,snapshot.health);if(snapshot.nhipBo?.mana)applyManaSnapshot(hero,world,pending.uong.cid,snapshot.nhipBo.mana,pending.uong.size>0);return;
  }
  await gotoZone(z,{...opt,health:snapshot.health,at:[point.x,point.y],chung:point.c===1});
}
function restoreTravelPending(extra,w) {
  if(!extra)return;
  pending.kills.unshift(...extra.k);pending.at.unshift(...extra.at);pending.nhat.unshift(...extra.nhat);pending.deaths+=extra.chet;
  if(extra.hit&&w.hitLog)w.hitLog.unshift(...extra.hit);
  if(extra.hao&&w.hao)for(let i=0;i<3;i++)w.hao[i]=(w.hao[i]||0)+(extra.hao[i]||0);
  if(extra.luyen&&w.luyenDem)for(const [id,n]of extra.luyen)w.luyenDem.set(id,(w.luyenDem.get(id)||0)+n);
}
async function travelAction(action,opt={}) {
  const h=hero,w=world,queue=travelQueue;
  if(!h||!w||!queue||travelBusy||zoneLoad)throw Error('Đang chuyển bãi — hãy chờ xác nhận');
  const requestOrigin={z:w.zone.id,epoch:h.srv?.travelEpoch??0};
  travelBusy=true;let ownsPulse=false,reply;
  try{
    const until=performance.now()+10000;
    while(pulsing){if(performance.now()>until)throw Error('Đang cập nhật vị trí — hãy thử lại');await new Promise(resolve=>setTimeout(resolve,25));if(hero!==h||world!==w)return false;}
    pulsing=true;ownsPulse=true;
    if(!queue.pending){
      const p=w.player,extra=takePending(w.zone.id),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
      try{
        const accepted=await Net.pulse(h.slot|0,{z:w.zone.id,x:p.x,y:p.y,hp:Math.round(p.hp*100/p.hpMax),mp:Math.round(p.mp*100/p.mpMax),...(w.chung?{c:1}:{})},extra,{signal:controller.signal});
        if(hero!==h||world!==w)return false;
        receivePulse(accepted,w,w.zone.id,Net.tinId!=null,extra?.at);
      }catch(error){if(hero===h&&world===w)restoreTravelPending(extra,w);throw error;}
      finally{clearTimeout(timer);}
      if(action.kind==='revive'||action.kind==='activity-exit'){
        const deathController=new AbortController(),deathTimer=setTimeout(()=>deathController.abort(),20000);
        try{
          const info=await Net.travel(h.slot|0,{kind:'revive-info'},{signal:deathController.signal});
          if(hero!==h||world!==w)return false;
          if(applyServer(info)===false)throw Error('Trạng thái nhân vật đã thay đổi — hãy thử lại');
          reply=info;
          if(info.activity||action.activity||action.kind==='activity-exit'){
            if(!info.activity||action.activity&&action.activity!==info.activity.kind||info.nv.viTri.z!==requestOrigin.z||info.character.epoch!==requestOrigin.epoch)throw Error('Lượt hoạt động đã thay đổi — hãy kiểm tra lại');
            action={...action,activity:info.activity.kind,run:info.activity.run};
          }
          if(action.kind==='revive'){
            if(!info.death?.dead||typeof info.death.id!=='string'||info.health?.hp!==0)throw Error('Máy chủ chưa xác nhận trọng thương — đã cập nhật lại sinh lực');
            action={...action,death:info.death.id};
          }else if(info.death?.dead)throw Error('Nhân vật đang trọng thương — hãy chọn hồi sinh');
        }finally{clearTimeout(deathTimer);}
      }
      queue.prepare(action,h);
      reply=null; // An info read is not confirmation of the newly sent effect.
    }else P.hud.msg('Đang kiểm tra chuyến đi trước — không tạo chuyến mới');
    reply=await sendTravel(queue,(packet,options)=>Net.travel(h.slot|0,packet,options));
    if(hero!==h||world!==w||travelQueue!==queue)return false;
    if(applyServer(reply)===false)reply={nv:hero};portalView();
    if(reply.travel?.kind==='ferry')xuLyPld(reply,true);
  }catch(error){
    if(error.reconciled&&hero===h&&world===w&&travelQueue===queue){reply=applyServer(error.reconciled)===false?{nv:hero}:error.reconciled;portalView();}
    if(ownsPulse){pulsing=false;ownsPulse=false;nhipLuc=performance.now();}
    if(reply)await loadTravelSnapshot(reply,opt);
    throw error;
  }finally{if(ownsPulse){pulsing=false;nhipLuc=performance.now();}travelBusy=false;}
  await loadTravelSnapshot(reply,opt);return true;
}


async function loadZone(zone, opt, L) {
  const chung = !!opt.chung && laQc(zone);




  if (laTk(zone)) await coHanP(TongKim.napDuLieu(), 5000, "dữ liệu Tống Kim"); 
  const npcs = zoneNpcs(zone);
  const mobTypes = [...(zone.m || []), ...(zone.boss != null ? [zone.boss] : [])].map((id) => P.mons[id] && P.mons[id].anim).filter(Boolean);
  const types = mobTypes.concat(npcs.map((n) => n.type).filter(Boolean)); 
  P.npc.retain(types);
  if (NPCD) NPCD.close();

  const mapPart = L.part(MAP_EST), actPart = L.part(ACTS.length * ACT_EST), tilePart = (P.maps.maps[zone.map] || {}).tiles ? L.part(TILE_EST) : null;
  const [map] = await Promise.all([GameMap.load(P.maps, zone.map, undefined, mapPart).then((m) => { mapPart(1); return m; }), coHanP(P.npc.ensureAll(mobTypes, (p, b) => L.track(p, b)), TAI_PHAN.quai, "hình quái", L)]);

  const cur = world && world.player.hp > 0 ? { hp: world.player.hp / world.player.hpMax, mp: world.player.mp / world.player.mpMax } : {};


  const oDi = (a) => { if (!a) return null; if (map.walkable(a[0], a[1])) return a; const i = map.grid ? map.nearestCell(a[0], a[1], 12) : -1; return i >= 0 ? map.center(i) : null; };
  const oVao = oDi(diemVao(zone)), atVao = opt.revive ? null : oVao;
  let atOpt = oDi(opt.at);
  if (atOpt && oVao && zone.bo && map.vung(atOpt[0], atOpt[1]) !== map.vung(oVao[0], oVao[1])) atOpt = null; 
  const w = new World(P, map, zone, hero, { npcs, vcOpen: vcOpen(), canBang: luat().canBang, noiCong: luat().noiCong, quaiVC: luat().quaiVoCong, tanThu: luat().tanThu, tuiHoi: luat().tuiHoi, buffs: opt.revive ? null : carryBuffs(), diem: diemQuai(zone), suKien: laThuyen(zone) || laAi(zone) || laVd(zone) || laPh(zone) || laTk(zone) || chung,
    ...(opt.revive ? { at: atOpt || revivePoint(zone, map), hp: REVIVE_HP, rest: true } : { ...cur, ...(TOWN_KINDS.has(zone.kind) ? { at: revivePoint(zone, map) } : {}), ...(atVao ? { at: atVao } : {}), ...(atOpt ? { at: atOpt } : {}), ...(opt.rest ? { rest: true } : {}) }) });
  if(!Net.server){
    const saved=hero.srv?.mau;
    const health=opt.health||(hero.srv?.chet||saved?{hp:hero.srv?.chet?0:saved.hp,hpMax:w.player.hpMax,mp:saved?.mp??0,mpMax:w.player.mpMax}:null);
    if (!(opt.revive && (!health || health.hp <= 0))) applyWorldHealth(w,health); // hồi sinh: giữ REVIVE_HP, không lấy lại sinh lực 0 của phiên vừa chết
  }
  w.chung = chung; 
  w.qcManh = chung ? (luat().quaiChung || {}).manh || null : null; 
  w.satDat = (luat().satThu || {}).dat || null; 
  w.baiTrain = FARM_KINDS.has(zone.kind); w.tangIch = luat().tangIchDoi || null; 


  if (!w.chiaBuff()) { let bo = false; for (const [k, b] of w.player.buffs) if (b.tuDoi) { w.player.buffs.delete(k); bo = true; } if (bo) w.refreshStats(false); }
  initializeMana(hero,w,pending.uong.cid,world);
  datMocNhan(w, zone, P); 
  if (laDao(zone)) datCocDao(w, zone, P); 
  if (world) { w.auto = world.auto; w.dev = world.dev; w.doiTen = world.doiTen; w.luyenDem = world.luyenDem; } 
  if (world && !opt.revive) { w.player.potHp = world.player.potHp; w.player.potMp = world.player.potMp; } 
  w.onLevel = (lvl, n) => {
    const mo = mainZones().filter((z) => capVao(z) > lvl - n && capVao(z) <= lvl).map((z) => z.n);
    P.audio.ui("levelup"); P.hud.msg(`Lên cấp ${lvl}! +${n * 5} điểm tiềm năng, +${n} điểm kỹ năng${mo.length ? " — Đã mở bài " + mo.join(", ") : ""}`); save();

    const moc = (luat().thuongCap || []).filter((c) => c > lvl - n && c <= lvl);
    if (moc.length) P.hud.msg(`Đạt mốc thưởng thăng cấp ${moc.join(", ")} — mở Nhận thưởng — Thưởng thăng cấp để nhận quà`, MAU_TIN.tien);
  };


  w.onAnToan = (an) => TongKim.laTran() || laTk(zone) ? null : TongKim.laTo() ? P.hud.msg(an ? "Vào doanh trại phe mình — khu an toàn, không đánh nhau được" : "Rời doanh trại — vào trận") : P.hud.msg(an ? `Vào khu vực an toàn của ${zone.n} — trạng thái phi chiến đấu, không thể đánh nhau` : `Rời khu vực an toàn — trạng thái chiến đấu`);

  w.onTalk = (n) => {
    if (n.viec === "ruong") return Net.server || laPh(zone) || laTk(zone) ? GW && GW.openStore() : moKhoGoi(n);
    if (n.tkHau) return tkQuanY(n); 

    { const bd = /[\\/](song|jin)_(signup|shop)\.lua$/.exec(n.script || ""); if (bd) return tongKimNpc(bd[2] === "shop" ? { viec: "qn" } : { viec: "mo", phe: bd[1] === "jin" ? 1 : 0 }, n); }
    if (n.tk) return tongKimNpc({ viec: n.tk === "qn" ? "qn" : "mo" }, n); 
    if (n.ph) return phNpc(n); 
    if (n.name === "Vệ binh Thành môn" && zone.id === PH_THANH) return phongHoaVe(n); 
    if (n.sap) return GW && GW.cho.xemSap(n.sap); 
    if (n.script && /seasonnpc\.lua$/i.test(n.script)) return daTau({ viec: "mo" }); 
    const soNhapGuide = { "s1:passerby_liunanyun": "liunanyun", "s1:passerby_aoyunzong": "aoyunzong", "s1:passerby_tuoba": "tuoba" };
    if (soNhapGuide[n.script]) return soNhapGoi(soNhapGuide[n.script]);
    if ((zone.id === 80 && n.script === "s1:duong-chau-pharmacy") || (zone.id === 162 && n.script === "s1:dai-ly-pharmacy")) return duocDiemGoi();
    if (zone.id === 176 && n.script === "s1:thai-cong-cong") return vanNhiGoi("ds", undefined, "thai-cong-cong");
    if (zone.id === 100 && n.script === "s1:van-nhi") return vanNhiGoi();
    if (zone.id === 37 && n.script?.endsWith("汴京_路人11傅南冰对话.lua") && [10, 20, 30].includes(Number(hero.taskPc?.[1002]))) return longKhiGoi();
    if (zone.id === 162 && n.script === "s1:mochou" && [10, 20, 30].includes(Number(hero.taskPc?.[1001]))) return longKhiGoi("ds", undefined, "mochou", 1001);
    if (n.script?.endsWith("路人_武林盟传人.lua")) {
      if ([340, 350].includes(Number(hero.taskPc?.[1000]))) return soNhapGoi("truyennhan");
      return phucDuyen({ viec: "mo" });
    }
    if (n.pld) return pld({ viec: "mo", bo: n.pld.bo, ben: n.pld.ben }); 
    if (n.sat) return satThu({ viec: "mo" }); 
    if (n.pq) return phuQuy({ viec: "mo" }); 
    if (n.vd) return ViemDe.goi({ viec: "mo" }); 
    if (n.rtb) return moRuongTb(n.rtb); 
    if (n.mc) return n.mc === "su" ? minhChu({ viec: "mo" }) : n.mc === "thu" ? minhChu({ viec: "nguoi", ai: n.name }, n.name) : haiCay(n); 
    if (n.tay) return tayTuy({ viec: "mo" }); 
    if (!NPCD || !NPCD.open(n)) P.hud.msg(`${n.name}: hội thoại chưa làm`);
  }; 


  w.onKill = (m) => { pending.kills.push([w.zone.id, m.id, m.lvl, m.va ? 4 : m.sat ? 3 : m.boss ? 1 : m.ta ? 2 : 0, m.series, Math.round(m.x), Math.round(m.y), m.ptGiet ? 1 : 0, Math.round(m.hpMax || 0), Math.max(0, Math.round((m.hpMax || 0) - (m.hp || 0))), m.lastSkill | 0, m.lastCrit ? 1 : 0]); pending.at.push([m.x, m.y, w]); };
  w.onDeath = () => { if (!laAi(zone) && !laVd(zone) && !laPh(zone) && !laTk(zone) && !TongKim.laTo()) pending.deaths++; }; 
  w.onTkChet = () => TongKim.chet(); 
  w.onPick = (d) => pending.nhat.push(d.g); 
  w.onSkMsg = (t) => P.hud.canh(t); 
  w.potFull = () => potTotal() >= (luat().mang || 60); 
  w.laQt = !!(Net.me && Net.me.admin); 


  w.theo = () => (TuLam.chiem ? null : theoCua(w));
  w.onBuaDoi = (ten, id, lv) => Net.wsGui({ t: "buaDoi", ten, id, lv }); 
  w.onSkills = () => { skillHud(); save(); }; 
  w.onSkillHud = () => skillHud(); 
  baiMoi = zone.id; 

  const town = townZone();
  if (town || Net.server) w.onRevive = () => deathBox(town);

  w.onRested = () => {

    if (laPh(w.zone) && (!w.auto || phO())) { thanh = null; w.holdMove = false; return; }
    if (thanh && thanh.buoc !== "nghi") return; 
    const treo = !!thanh; thanh = null;


    if (world === w && w.auto && (bossSauThanh() || TuLam.sauThanh())) { w.holdMove = false; return; }
    veBai(w, treo);
  };


  if (FARM_KINDS.has(zone.kind)) { thanh = null; diXe = null; }
  world = w;
  if(!Net.server&&laThuyen(zone)){
    const refresh=()=>{if(world===w)pld({viec:'lich'});};
    if(zoneLoad)zoneLoad.then(refresh,()=>{});else queueMicrotask(refresh);
  }
  await Net.privateFarmLifecycle?.enter(w,{onPulse:j=>receivePulse(j,w,w.zone.id,true),preservePotion:()=>pending.uong.size>0});
  if (ptTheo) w.datPhanThan(ptTheo); 
  datBossSat();

  w.onBtg = (m, v) => BossTG.trung(m, v);
  w.onNhim = (m, v) => SanNhim.trung(m, v); 

  w.onVaDoi = (m, v, pt, sk) => (m.ph ? PhongHoa.trung(m, v) : m.qc ? QuaiChung.trung(m, v, pt) : m.vd ? VdDoi.trung(m, v, sk) : VaDoi.trung(m, v, sk)); 
  w.onVaTT = (m) => (m.ph ? PhongHoa.ttMoi(m) : m.qc ? QuaiChung.ttMoi(m) : m.vd ? VdDoi.ttMoi(m) : VaDoi.ttMoi(m));
  w.onNgoai = (m, dt) => (m.ph ? PhongHoa.ngoai(m, dt) : QuaiChung.ngoai(m, dt)); 
  w.onDanhNpc = (m, p) => PhongHoa.danhNpc(m, p); 

  w.onChieu = (id, lv, x, y, pt, so) => TongKim.laTo() && w.tk ? w.tk.guiChieu("", id, lv, x, y, pt[0], pt[1], "") : Net.wsGui({ t: "chieu", id, lv, x: Math.round(x), y: Math.round(y), px: Math.round(pt[0]), py: Math.round(pt[1]), ...(so != null ? { pt: so } : {}) }); 
  BossTG.ganWorld(w);
  SanNhim.ganWorld(w);
  ruongDat(); 
  w.onMcv = (m, v) => { if (window.__mcv) window.__mcv.world++; QuaiCanh.trung(m, v); }; 
  QuaiCanh.ganWorld(w);
  Net.wsMo({ t: "vao", o: hero.slot | 0, zone: zone.id, chung: chung ? 1 : 0, ten: hero.name }); 
  VaDoi.ganWorld(laAi(zone) ? w : null);
  VdDoi.ganWorld(laVd(zone) ? w : null);
  QuaiChung.ganWorld(chung ? w : null);
  PhongHoa.ganWorld(laPh(zone) ? w : null);
  TongKim.ganWorld(w); 
  if (chung && hudMounted) P.hud.msg(`${zone.n} — bãi quái chung: cùng đánh với người chơi khác, chia EXP theo sát thương`, MAU_TIN.kn);
  if (w.auto) w.neo = [w.player.x, w.player.y]; 



  if (w.auto && TOWN_KINDS.has(zone.kind)) {
    w.tamDung = true;
    const bt = BossTG.b && !BossTG.b.ket && BossTG.b.bai === zone.id ? BossTG.b : null, sn = SanNhim.s && !SanNhim.s.ket && SanNhim.s.ds.some((r) => r[1] === zone.id && !r[8]);
    if (!thanh && !diXe) P.hud.msg(`Tự đánh tạm dừng ở ${zone.n} (không đánh mốc nhân) — ra bãi luyện công sẽ tự đánh tiếp${bt ? `; boss thế giới ${bt.ten} ${bt.noi || "ngoài thành"} — tới gần boss là tự đánh boss` : ""}${sn ? "; đang có Nhóm bảo phủ ngoài thành — tới gần nhóm là tự đánh nhóm" : ""}`);
  }
  hero.zone = zone.id; save();
  const look = world.player.look;
  let nAct = 0;
  await coHanP(Promise.all(ACTS.map((a) => P.jx.ensure(look, a).finally(() => actPart(++nAct / ACTS.length)))), TAI_PHAN.nguoi, "hình nhân vật", L); 
  P.audio.playMapMusic(zone.map);
  snapCam();
  if (tilePart) { const tw = map.warm(cam, vw / zoom, vh / zoom); let n = 0; tilePart(tw.length ? 0 : 1); await coHanP(Promise.all(tw.map((p) => p.then(() => tilePart(++n / tw.length)))), TAI_PHAN.o, "ở ảnh bản đồ", L); }

  const gan = world.npcs.filter((n) => n.type && !n.obj && n.x > cam.x - 200 && n.x < cam.x + vw / zoom + 200 && n.y > cam.y - 60 && n.y < cam.y + vh / zoom + 250);
  if (gan.length) await coHanP(Promise.all(gan.map((n) => P.npc.ensure(n.type, "hình NPC"))), TAI_PHAN.quai, "hình NPC", L);
  if (hudMounted) { setHudMap(); skillHud(); }
}




function vcOpen() {
  // Nhân vật vô môn phái vẫn dùng được quyền pháp đã học từ Võ sư.
  if (hero && hero.fac == null) return true;
  const L = luat().voCong || ["shaolin", "emei"], f = hero && hero.fac != null && P.factions.find((x) => x.id === hero.fac);
  return !!f && (L.includes("*") || L.includes(f.key));
}

function carryBuffs() {
  if (!world || world.player.hp <= 0 || !world.player.buffs.size) return null;
  const m = new Map(); for (const [k, b] of world.player.buffs) m.set(k, { ...b, until: b.until - world.time });
  return m;
}


const donThuong = () => { const k = weaponKind(hero); return k >= 100 ? 2 : k === 2 || k === 3 ? 1 : 53; };
const DON_TEN = { 53: "Công kích vật lý", 1: "Công kích vật lý (trường binh)", 2: "Công kích vật lý (ám khí)" };
const donO = () => { const id = donThuong(); return { ic: P.skillIcon[id] || null, n: DON_TEN[id], tip: `<color=Yellow>${DON_TEN[id]}<color>
Đòn thường của vũ khí đang cầm — ${id === 2 ? "sát thương theo Thân pháp" : "sát thương theo Sức mạnh"}
Bấm Q W E để chọn chiêu khác` }; };
function skillHud() {
  if (!hudMounted || !hero) return;
  const O = hero.oChieu || {}, one = (id) => { const s = id && P.skillDb[id]; return s ? { ic: P.skillIcon[id] || null, n: s.n } : null; };
  P.hud.setSkills({ left: one(O.trai) || donO(), right: one(O.phai) }); 
  if (P.vc) for (const id of [O.trai, O.phai, ...quick().map((q) => q && q.s)]) if (id) P.vc.warm(id);
}

function skillsUsable() {
  if (!GW || !hero || !P.vc) return [];
  return GW._skillList(hero).filter((id) => ((hero.skills || {})[id] | 0) > 0 && P.vc.sk(id)).map((id) => ({ id, n: P.skillDb[id].n, lv: hero.skills[id] | 0, kind: kindOf(P.skillDb[id], P.skillDb), heal: isHeal(P.skillDb[id], hero.skills[id] | 0) }))
    .filter((x) => x.kind !== "passive" && x.kind !== "other");
}
function setSkill(side, id) {
  const O = (hero.oChieu = hero.oChieu || {}), k = side === "left" ? "trai" : "phai";
  O[k] = id || 0;
  if (world) { world.player.once = null; world.refreshStats(false); } 
  skillHud(); save();
}



function skillPick(side, anchor) {

  if (DT && DT.on && DT.oKhoa) return handUse(side);
  const old = document.querySelector(".jx-skpick"); if (old) { old.remove(); if (old.dataset.side === side) return; }
  if (!hero) return;
  if (!P.vc) return P.hud.msg("Võ công: thiếu gói assets/web/vocong (node cong-cu/dung-vo-cong.mjs)");
  const O = (hero.oChieu = hero.oChieu || {}), cur = side === "left" ? O.trai : O.phai;
  const list = skillsUsable().filter((x) => side === "right" || ((x.kind === "attack" || x.kind === "curse") && (P.vc.sk(x.id) || {}).lr !== 2));
  const m = document.createElement("div"); m.className = "jx-skpick"; m.dataset.side = side;
  m.innerHTML = [{ id: 0, n: side === "left" ? "Đòn thường" : "Bỏ trống" }, ...list].map((x) => {
    const ic = x.id ? P.skillIcon[x.id] : side === "left" && P.skillIcon[donThuong()]; 
    return `<div data-id="${x.id}" class="${(cur || 0) === x.id ? "on" : ""}">${ic ? `<img src="assets/web/icon/${ic}" alt="" draggable="false">` : `<span>${x.n}</span>`}</div>`;
  }).join("") + `<p>${list.length ? "Bấm để chọn ô chiêu hay dùng: kéo từ bảng Võ công (F5) vào thanh dùng nhanh 1–9" : "Chưa học chiêu nào dùng được (F5 Võ công: cộng điểm)"}${vcOpen() ? "" : " — phái này đang soát võ công — đánh vẫn đòn thường"}</p>`;
  m.onclick = (e) => { const d = e.target.closest("[data-id]"); if (!d) return; P.audio.ui("click"); if (GW) GW._hideSkTip(); setSkill(side, +d.dataset.id); m.remove(); };


  m.onmousemove = (e) => { const d = e.target.closest("[data-id]"); if (!GW) return; if (d && +d.dataset.id) GW._skillTipAt(+d.dataset.id, e); else GW._hideSkTip(); };
  m.oncontextmenu = (e) => { e.preventDefault(); m.onmousemove(e); };
  m.onmouseleave = () => GW && GW._hideSkTip();
  popup(m, anchor.getBoundingClientRect(), "up");
}



function quickPick(i, anchor) {
  const old = document.querySelector(".jx-skpick"); if (old) { old.remove(); if (old.dataset.o === String(i)) return; }
  if (!hero || !anchor) return;
  const L = quick(), cur = L[i], sk = P.vc ? skillsUsable() : [], mon = [];
  for (const b of hero.bag || []) if ((isPotion(b) || laPhu(b.k)) && !mon.includes(b.k)) mon.push(b.k);
  const o = (attr, inner, on) => `<div ${attr}${on ? ' class="on"' : ""}>${inner}</div>`, img = (ic) => `<img src="assets/web/icon/${esc(ic)}" alt="" draggable="false">`;
  const m = document.createElement("div"); m.className = "jx-skpick"; m.dataset.o = i;
  m.innerHTML = (cur ? o('data-go="1"', "<span>Gỡ khỏi ô</span>") : "")
    + sk.map((x) => o(`data-s="${x.id}"`, P.skillIcon[x.id] ? img(P.skillIcon[x.id]) : `<span>${esc(x.n)}</span>`, cur && cur.s === x.id)).join("")
    + mon.map((k) => o(`data-k="${esc(k)}"`, img(ItemDB.item(k).ic) + `<b>${potCount(k)}</b>`, cur && cur.k === k)).join("")
    + `<p>Ô ${i + 1}: ${sk.length || mon.length ? `bấm chiêu / thuốc / Thổ Địa Phù để đặt${DT && DT.on ? " — giữ để xem" : ""}` : "chưa có chiêu chủ động hay thuốc / Thổ Địa Phù trong túi"}</p>`;
  const tat = () => { if (GW) { GW._hideSkTip(); GW._hideTip(); } };
  m.onclick = (e) => {
    const d = e.target.closest("[data-s], [data-k], [data-go]"); if (!d) return;
    P.audio.ui("click"); tat(); m.remove();
    if (d.dataset.go) { L[i] = null; P.hud.msg(`Gỡ khỏi ô ${i + 1}`); }
    else {
      const q = d.dataset.s ? { s: +d.dataset.s } : { k: d.dataset.k }, was = L.findIndex((x) => x && (q.s ? x.s === q.s : x.k === q.k));
      if (was >= 0 && was !== i) L[was] = null;
      L[i] = q; if (q.s && P.vc) P.vc.warm(q.s);
      P.hud.msg(`Đặt ${q.s ? P.skillDb[q.s].n : ItemDB.item(q.k).n} vào ô ${i + 1}`);
    }
    save(); quickHud();
  };
  m.onmousemove = (e) => {
    const d = e.target.closest("[data-s], [data-k]"); if (!GW) return;
    if (d && d.dataset.s) { GW._hideTip(); GW._skillTipAt(+d.dataset.s, e); } else if (d && d.dataset.k) { GW._hideSkTip(); GW._showTip({ k: d.dataset.k, n: potCount(d.dataset.k) }, e); } else tat();
  };
  m.oncontextmenu = (e) => { e.preventDefault(); m.onmousemove(e); };
  m.onmouseleave = tat;
  popup(m, anchor.getBoundingClientRect(), "up");
}

function skillSlotTip(side, e) {
  if (!GW) return;
  const O = (hero && hero.oChieu) || {}, id = side === "left" ? O.trai : side === "right" ? O.phai : null;
  if (id && P.skillDb[id]) GW._skillTipAt(id, e); else GW._hideSkTip();
}



function mergeFullMaps(maps, hud, full) {
  for (const [k, m] of Object.entries(full.maps)) {
    maps.maps[k] = m;
    if (m.mini) hud.M.minimap.maps[k] = { file: "../../web/map/" + m.mini.file, w: m.mini.w, h: m.mini.h, from: "client" }; 
  }
  if (full.jmoFiles) maps.jmoFiles = full.jmoFiles;
  Object.assign(maps.jmo, full.jmo || {});
  for (const z of full.zones) if (!maps.zones.some((x) => x.map === z.map)) maps.zones.push(z);
}
const TOWN_KINDS = new Set(["thành", "thôn"]);


const FARM_KINDS = new Set(["chính", "phụ"]);
const REVIVE_HP = 0.1; 



const townZone = () => P.maps.zones.find((z) => z.id === START_ZONE) || P.maps.zones.find((z) => z.kind === "thành");


const AUTO_BACK = 5;
// Hồi sinh theo máy chủ: đóng phiên game rồi nạp lại trang (máy chủ tự đặt nhân vật về điểm hồi sinh khi vào lại); web không phạt, không tự cộng máu
async function svHoiSinh() {
  try { if (await Net.hanh("hoisinh")) await new Promise((r) => setTimeout(r, 1200)); } catch (e) { /* bỏ qua */ } // op 116 NpcReviveCommand: server tự hồi sinh nhân vật trước khi thoát phiên
  try { await fetch("api/thoat", { method: "POST", keepalive: true }); } catch (e) { /* bỏ qua */ }
  location.reload();
}
let revivePending = false; // đang chờ hồi sinh: bấm OK lần nữa không mở thêm lượt về thành
let reviveAck = false; // máy chủ chưa nhận nhịp hồi sinh: bỏ bản sinh lực 0 của phiên vừa chết
function deathBox(town) {
  if (TongKim.laTo() || revivePending) return; 
  reviveAck = false; // chết lần mới: đồng bộ lại sinh lực máy chủ, không chờ nhịp hồi sinh cũ
  if (NPCD) NPCD.close(); 
  const w = P.win.get("info2"), S = P.win.strings;
  w.sticky = true;
  w.set("Info", (S.G_MSG_RENASCENCE || "Bạn đã bị trọng thương!").trim()).set("OK", (S.G_MSG_BACK_TO_TOWN || "Về thành dưỡng sức").trim());

  if (Net.server) w.set("Info", "Bạn đã bị trọng thương!").set("OK", "Hồi sinh"); // máy chủ thật: nút = vào lại game (svHoiSinh)
  if (world && laVd(world.zone) && (hero.vd && hero.vd.hn) > 0) w.set("Info", "Trên hành trang đại hiệp có Hành nhân, có thể hồi sinh được 1 lần. Tại nơi xuất phát của bảo tàng bấm hồi sinh.").set("OK", "Hồi sinh");
  const go = () => {
    clearTimeout(w._t);
    if (revivePending) return;
    w.hide();
    if (!world || world.player.hp > 0) { w.sticky = false; return; }
    if (Net.server) { revivePending = true; P.audio.ui("click"); return svHoiSinh().catch(() => { revivePending = false; }); } // chế độ máy chủ thật: chết/hồi sinh do máy chủ quyết, web chỉ thoát phiên để vào lại
    if (laThuyen(world.zone)) { P.audio.ui("click"); return revive({kind:'revive'}); }
    if (laAi(world.zone)) { P.audio.ui("click"); return revive({kind:'revive',activity:'va'}); }
    if (laVd(world.zone)) { P.audio.ui("click"); return revive({kind:'revive',activity:'vd'}); }
    if (laPh(world.zone)) { P.audio.ui("click"); return revive({kind:'revive'}); }
    if (FARM_KINDS.has(world.zone.kind)) { hero.farmZone = world.zone.chiThuyen ? world.zone.goc : world.zone.id; hero.farmChung = world.chung ? 1 : 0; }

    // rồi mới dưỡng sức
    const treo = world.auto, to = registeredRevival(hero,P.maps.zones,P.revive)?.zone || (treo && shopTown()) || townZone() || town;
    if (treo) thanh = { buoc: "di", t0: performance.now(), why: "trọng thương" };
    P.audio.ui("click"); P.hud.msg(`Về ${to.n} dưỡng sức`);
    return revive({kind:'revive',z:to.id});
  };
  const revive = action => {
    revivePending = true;
    return travelAction(action,{rest:true,revive:action.z != null}).catch(error=>{
      P.hud.canh(error.message);
      if(world?.player.hp<=0)w.show();
    }).finally(() => {
      revivePending = false;
      if (world?.player.hp > 0) { reviveAck = true; w.hide(); w.sticky = false; }
    });
  };
  w.on("OK", go); w.show();
  // hook kiểm thử (chỉ ?test=1): bấm OK hộp "Bị trọng thương" y như người chơi bấm
  if (/[?&]test=1\b/.test(location.search)) window.__hoiSinh = () => go();
  clearTimeout(w._t);
  if (world.auto) w._t = setTimeout(() => { if (w.visible) go(); }, AUTO_BACK * 1000);
}



function revivePoint(zone, map) { const l = revivePoints(zone, map); return l.length ? l[Math.floor(Math.random() * l.length)] : null; }
function revivePoints(zone, map) { return selectRevivalPoints(zone,map,P,hero); }









function saveCleanup() {
  if (hero.lostFac) { P.hud.msg(`Phái ${hero.lostFac} đã bỏ (game còn 10 phái) — ${hero.name} về Vô Môn Phái, điểm kỹ năng đã trả lại`); delete hero.lostFac; save(); }
  if (hero.lostSkills) { P.hud.msg(`Bỏ ${hero.lostSkills} chiêu không còn trong game (kỹ năng 180+) — điểm kỹ năng đã trả lại`); delete hero.lostSkills; save(); }
  haChieu();
}


function haChieu() {
  const ha = hamChieu(hero, P.skillDb);
  if (!ha.length) return;
  for (const [id, cu, moi] of ha) {
    const ten = (P.skillDb[id].n || "").trim(), moc = MOC.get(id) || 0;
    P.hud.msg(!moi && hero.lvl < moc ? `${ten}: chiêu mức ${moc} — cấp ${moc} mới học (như client), trả lại ${cu} điểm kỹ năng` : `${ten}: cấp ${cu} — ${moi} (cấp chiêu — cấp nhân vật — ${P.skillDb[id].req || 0} + 1) — trả lại ${cu - moi} điểm kỹ năng`);
  }
  if (world) world.refreshStats(false);
  skillHud(); save();
  if (GW) GW.refresh(true);
}


function zoneNpcs(zone) {
  const m = P.maps.maps[zone.map], c = m && m.client, s = P.maps.scale, them0 = (c && P.npcThem && P.npcThem.maps[c.id]) || [];

  if (laPh(zone)) return phNpcs(); 
  if (laTk(zone)) return tkNpcs(); 
  const L = c && c.region && ((P.mapNpcs && P.mapNpcs.maps[c.id]) || (them0.length ? { talk: [] } : null));
  if (!L) return [];
  const xy = (n) => ({ x: (n.x - c.region[0] * 512) * s, y: ((n.y - c.region[1] * 1024) / 2) * s });
  const vat = (P.vatBanDo && P.vatBanDo.maps[c.id]) || [], them = (P.npcThem && P.npcThem.maps[c.id]) || []; 

  return [...filterFunctionalNpcs([...L.talk, ...them],P.npcDlg,c.id).map((n) => ({ key: n.dlg || null, script: n.script, name: n.name, type: n.res, role: n.kind, ...(n.pld ? { pld: n.pld } : {}), ...(n.sat ? { sat: 1 } : {}), ...(n.tay ? { tay: 1 } : {}), ...(n.pq ? { pq: 1 } : {}), ...(n.vd ? { vd: 1 } : {}), ...(n.mc ? { mc: n.mc } : {}), ...(n.tk ? { tk: n.tk } : {}), ...xy(n) })),
    ...vat.map((o) => ({ obj: o.id, viec: o.viec, script: o.script, name: o.ten, role: "talk", ...xy(o) }))];
}

let openingStorage=null;
async function moKhoGoi(n){
  const actor=hero,w=world;if(!actor||!w||!GW||(openingStorage?.actor===actor&&openingStorage.w===w)||n.viec!=="ruong"||!n.script)return;
  const request={actor,w,n};openingStorage=request;
  try{
    const result=await Net.moKho(actor.slot|0,n.script);
    if(hero!==actor||openingStorage!==request)return;
    applyServer(result);
    if(world===w&&w.player.hp>0&&ldist(w.player.x,w.player.y,n.x,n.y)<=220&&result.openStore)GW.openStore();
  }catch(e){if(hero===actor&&e.ma!=="het-phien")P.hud.msg(e.loi||e.message);}
  finally{if(openingStorage===request)openingStorage=null;}
}
let NPCD = null;
function npcApi() {
  return {
    hero: () => hero, factions: () => P.factions, msg: (t) => P.hud.msg(t), click: () => P.audio.ui("click"),
    chat: (ch, name, t) => P.hud.chat(ch, name, t),
    join(key) {
      return Net.nhapPhai(hero.slot | 0, { phai: key }).then((j) => {
        applyServer(j); fixPoints(hero);
        if (world) { world.vcOpen = vcOpen(); world.refreshStats(false); }
        skillHud(); quickHud(); if (GW) GW.refresh(true);
        return j;
      });
    },
    setCamp: (n) => { hero.camp = n; save(); },
    sale: (id) => !!GW && GW.openShop(id),
    fn: (id) => xaPhuFn(id) || chucNangFn(id),
    anOpt: (id) => id === "BanDoSatThu" && !satNv(), 
    setRank: (n) => { hero.rank = n; save(); },

    travel: (id) => { const m = P.maplist.maps[id]; P.hud.msg(`${m ? m.name : "Bản đồ " + id}: chưa có trong game`); },
  };
}



function setHudMap() {
  const m = P.maps.maps[world.zone.map], c = m && m.client, reg = c && c.region ? c.region : [0, 0], s = P.maps.scale;
  const fromClient = (X, Y) => [((X + 0.5) * 256 - reg[0] * 512) * s, (((Y + 0.5) * 512 - reg[1] * 1024) / 2) * s];
  P.hud.setMap({ key: world.zone.map, name: world.zone.n + (world.chung ? " (chung)" : ""), toClient: (x, y) => [Math.floor((reg[0] * 512 + x / s) / 256), Math.floor((reg[1] * 1024 + (2 * y) / s) / 512)], fromClient });
  world.fromClient = fromClient; 
}


let hudMounted = false;


const ONLINE = { PK: "PK", Rec: "Ghi hình" };
function mountHud() {
  if (hudMounted) return;
  hudMounted = true;
  P.hud.mount($("#hud"), {
    onButton(k, on) {
      P.audio.ui("click");
      if (GW.toggle(k)) return; 
      if (k === "Horse") return toggleHorse(on);
      if (k === "Sit") {
        if (on && world.riding()) { P.hud.setToggle("Sit", false); return P.hud.canh("Lúc cỡi ngựa không thể thiền tọa!"); } 
        if (!world.sit(on)) P.hud.setToggle("Sit", false);
        return;
      }
      if (k === "Auto") return toggleAuto();
      if (k === "TroThu") return TT && TT.toggle();
      if (k === "HuongDan") return HD && HD.toggle(); 
      if (k === "PhanThan") return;   
      if (k === "NhomZalo") return NZ && NZ.toggle(); 
      if (k === "NhanThuong") return nhanThuong();
      if (k === "XepHang") return GW.openXepHang();
      if (k === "SendBtn") return P.hud.send();

      if (k === "Face") { const inp = P.hud.bot.querySelector(".jx-input"); if (!BieuCam.mo(P.hud.bot.querySelector('[data-k="Face"]'), (ma) => { BieuCam.chen(inp, ma); inp.focus(); })) P.hud.msg("Biểu cảm: thiếu gói assets/ui/bieu-cam (node cong-cu/dung-bieu-cam.mjs)"); return; }
      if (k === "Exchange") return gdLam({ viec: "mo", on: on ? 1 : 0 });
      if (k === "ChoTroi") return GW.cho.moBang(); 
      if (ONLINE[k]) return P.hud.msg(ONLINE[k] + ": cần máy chủ chơi nội bộ — làm khi dựng máy chủ");
    },
    display: {
      zooms: ZOOMS,
      sizes: Object.keys(SCENE_SIZES).map((size) => [size, size === "auto" ? "Vừa cửa sổ" : size.replace("x", " × ")]),
      current: () => ({ zoom, size: sceneSize }),
      setZoom: setSceneZoom,
      setSize: setSceneSize,
      low: () => doHoaThap(),                       // M5: công tắc "Đồ họa thấp"
      setLow: (v) => { datDoHoaThap(v); resize(); }, // đổi là áp ngay (DPR + hiệu ứng), không cần tải lại
      baoLoi: () => moBaoLoi({ P, hero: () => hero, world: () => world }),   // A: lớp "Báo lỗi"
      fullscreen: toggleFullscreen,
    },
    onSend: sendChat,
    onMapClick: (x, y) => world && world.clickGround(x, y),
    onMoi: moiTraLoi, 
    onGoto: diToaDo, onNhiemVu: bamNhiemVu, onDoi: () => { P.audio.ui("click"); P.win.get("team").show(); }, 
    onSlot: quickClick, onSlotMenu: quickMenu, onSlotTip: quickTip,
    onSkillSlot: skillPick, onSkillTip: skillSlotTip, onSlotDown: quickDown,
    onBoCuc: (k) => { P.audio.ui("click"); boCuc(k); }, 
  });
  GW = new GameWindows(P.win, {

    P, hero: () => hero, world: () => world, save, saveSettings, oThanh: () => !!world && TOWN_KINDS.has(world.zone.kind), doi: (b) => doiLam(b), msg: (t) => P.hud.msg(t), leaveGame, toggleAuto, toggleSound, get dev() { return devOn() ? dev : null; }, applyBright, doItem, thuongDN, xepHang: () => Net.xepHang(),
    applyLooks: () => world && world.applyLooks(), help: showHelp, baoLoi: () => moBaoLoi({ P, hero: () => hero, world: () => world }), drink, dungPhu: (b) => dungPhu(b), dungVat: (b) => dungVat(b), luat, bought: quickAdd, troThu: () => TT && TT.open(), nhiemVu: () => (hero && world ? nhiemVuDs() : []), bamNv: (k) => bamNhiemVu(k),
    tin: () => P.tin || [], tinXem: () => (hero && hero.auto && hero.auto.tinXem) | 0, daXemTin, quanTri: () => !!(Net.me && Net.me.admin), qtBang: () => qt, 
    gd: (b) => gdLam(b), 
    cho: (b) => choLam(b), moSap: (on) => moSap(on), 
    dragSkill: (e, id) => dragBegin(e, { s: id, ic: P.skillIcon[id] }),
    skillsChanged: (newId) => { if (world) world.refreshStats(false); skillHud(); if (newId && !(hero.oChieu || {}).trai) P.hud.msg(DT && DT.on ? "Chọn chiêu đánh: chạm nút khóa cạnh ô kỹ năng (mở khóa) rồi chạm ô T" : "Chọn chiêu đánh: bấm ô kỹ năng tay trái (T) ở thanh dưới"); },
  });

  NPCD = new NpcDialog(P.win, P.npcDlg, npcApi());
  TT = new TroThu(P.win, { P, net: Net, hoi: (...a) => GW.hoi(...a), hero: () => hero, world: () => world, save, saveSettings, msg: (t) => P.hud.msg(t), doItem, farmZones: () => P.maps.zones.filter((z) => FARM_KINDS.has(z.kind) && !z.chiThuyen).sort((a, b) => a.lo - b.lo || (a.kind === "chính" ? -1 : 1)), moBai: (z) => moBai(z), capVao, coChung: (z) => laQc(z), treo: treoStart, shown: (o) => P.hud.setTroThu(o),
    doi: () => doiTt, boCuc, dangKeo: () => !!P.hud.dangKeo, dt: () => DT, hz: () => rafHz, khungNen: () => khungNen, datKhungNen,
    skills: skillsUsable, skillsChanged: () => { if (world) world.refreshStats(false); skillHud(); },

    bossTg: () => BossTG.b, phLich: () => PhongHoa.lich || null, coBai: (id) => P.maps.zones.some((z) => z.id === id), tl: () => hero && TuLam.tl(hero) && { ...TuLam.tl(hero), gia: (hero.tl && hero.tl.gia) || { dt: 10, st: 5 } },

    traCuu: () => (HD ? HD.TC : null), layTraCuu: () => HD && HD.layTc(), moTraCuu: (muc, q) => { if (!HD) return; HD.tim = q || ""; HD.open(1, muc); },
    lichHd: () => (HD ? HD.L : null), 
    moTl: moKhoaTuLam, tlNut: (loai) => { TuLam.nut(loai); if (TT) TT.render(); }, tlChay: (loai) => TuLam.chay(loai), tlBatDau: () => { TuLam.batDau(); if (TT) TT.render(); }, tlDang: () => TuLam.dang || (TuLam.s.dtDung ? "Đã thôi Dã Tẩu: " + TuLam.s.dtDung : TuLam.s.stDung ? "Đã thôi Sát thủ: " + TuLam.s.stDung : "") });
  HD = new HuongDan(P.win, { P, net: Net, hero: () => hero, nguHanh: (h, lai) => TT.nguHanhDom(h, lai), openTin: () => GW.openTin(), dangMo: (on) => P.hud.setHuongDan(on), chamDo: (co) => P.hud.chamHuongDan(co),
    diBai: (id) => { const z = P.maps.zones.find((x) => x.id === id); if (z) xeToi(z); }, // M4: "Đến" trong tab Map luyện cấp = nhờ Xa phu (cùng đường với NPC)
    tcXong: () => { if (TT && TT.w.visible) TT.render(); } });

  NZ = new NhomZalo(P.win, { P, msg: (t) => P.hud.msg(t) });
  // G0: Phân Thân đã gỡ — không tạo khung PT.
  P.hud.setInfo(() => ({ server: (SERVERS.find((s) => s.id === (hero && hero.server)) || {}).n || "-", online: Net.online || 1, ping: Net.ping }));


  const dtChe = DienThoai.cheDo();
  if (dtChe) DT = new DienThoai({ P, cv, hero: () => hero, world: () => world, GW: () => GW, TT: () => TT, toggleAuto, facOf, tinMoi: tinChuaXem, thuongCho: () => thuongCho, help: showHelp, baoLoi: () => moBaoLoi({ P, hero: () => hero, world: () => world }), joy: joyMove, vut: () => throwHeld(true),
    fps: () => fpsLast, ping: () => Net.ping, online: () => Net.online, mt: dtChe === "mt" });
  chamGiu(() => GW, () => !!(DT && DT.on), P.win); 
}
let GW = null; 
let DT = null; 
let hangCap = null; 
let buffLuc = 0; 

const buffChiSo = (b) => Object.keys(b || {}).filter((k) => { const T = b[k] > 0 && ItemDB.buffDef(k); return !!(T && (T.khang || T.attrs)); }).sort().join(); 
let TT = null; // khung Trợ Thủ (src/game/trothu.js)
let HD = null; 

let NZ = null; 

let ptTheo = null;
function phanThanTheo(tt) { ptTheo = tt; if (world && world.datPhanThan) world.datPhanThan(tt, hero); }


const NET_CH = new Set(["CH_WORLD", "CH_NEARBY", "CH_CITY", "CH_TEAM"]);
function sendChat(ch, t) {
  if (ch === "CH_TEAM" && !doiTt) return P.hud.canh("Bạn chưa có đội ngũ — lập nhóm / vào nhóm rồi mới nói được ở Tần số đội ngũ");
  if (!NET_CH.has(ch)) { P.hud.chat(ch, hero.name, t, true); return P.hud.msg("Kênh này chưa có trên máy chủ — tin chỉ hiện ở máy mình. Nói với mọi người: kênh Phụ cận / Thành thị / Thế giới"); }
  Net.chat(hero.slot | 0, ch, t).then(() => P.hud.chat(ch, hero.name, t, true)).catch((e) => { if (e.ma !== "het-phien") P.hud.msg("Chưa gửi được: " + e.message); });
}


function henGio(fn, ms) {
  try { const w = new Worker(new URL("./dong-ho-nen.js", import.meta.url)); let chay = false; w.onmessage = () => { chay = true; fn(); }; w.onerror = () => { if (!chay) { chay = true; setInterval(fn, ms); } }; w.postMessage(ms); return; } catch { /* T022 */ }
  setInterval(fn, ms);
}






const SAMPLE_MS = 100, NHIP_CACH = 1000, BOSS_MS = 250;   // kiểm phát hành 11/11/2026: 450 → 1000 ms (giảm một nửa số yêu cầu/ghi D1)
// F12 (12/11/2026): tab ẩn thì giãn nhịp lên 3000 ms cho đỡ tốn pin/mạng. Máy chủ kẹp mỗi nhịp tối đa
// ONL.giayNhipToiDa = 10 s nên nhịp 3 s vẫn tính ĐỦ giờ online (thongke.js).
const NHIP_CACH_AN = 3000;
const trail = [];
const ptTrail = new Map(); 
let pulsing = false, nhipLuc = -1e9, bossLuc = -1e9;
henGio(async () => {
  if (!world || !hero || !Net.me) { trail.length = 0; return; }
  if(travelBusy||travelQueue?.pending)return;
  const bay = performance.now();
  if (bay - bossLuc >= BOSS_MS) { bossLuc = bay; BossTG.tick(); SanNhim.tick(); QuaiCanh.tick(); } 
  const w = world, p = w.player;

  const moc = [Math.round(bay), Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.dir, p.act, p.atkN || 0, p.attack === "Attack2" ? 2 : p.attack === "Magic" ? 3 : 1, p.target ? 1 : 0,
    ...(p.target ? [Math.round(p.target.x), Math.round(p.target.y), p.target.vaDoi | 0] : [])];
  trail.push(moc);
  if (trail.length > 12) trail.shift();
  if (w.phanThan.length || ptTrail.size) {
    for (const k of [...ptTrail.keys()]) if (!w.phanThan.some((a) => a.id === k)) ptTrail.delete(k);
    for (const a of w.phanThan) { const L = ptTrail.get(a.id) || ptTrail.set(a.id, []).get(a.id); L.push([Math.round(bay), Math.round(a.x * 10) / 10, Math.round(a.y * 10) / 10, a.dir, a.act, a.atkN || 0, a.attack === "Attack2" ? 2 : a.attack === "Magic" ? 3 : 1, a.fight ? 1 : 0]); if (L.length > 12) L.shift(); }
  }


  Net.wsGui({ t: "vt", tr: [moc] });
  if (pulsing || bay - nhipLuc < (document.hidden ? NHIP_CACH_AN : NHIP_CACH)) return;
  nhipLuc = bay; pulsing = true;
  Net.privateFarmLifecycle?.tick(w);
  const pulseHero=hero,tr = trail.splice(0), bai = baiMoi, extra = takePending(bai);
  baiMoi = null;
  try {
    const daNhan = Net.tinId != null; 


    const zn = zoneToi ?? w.zone.id, dv = datChung.w === w && datChung.z === zn ? datChung.v : -1, bst = BossTG.layNhip(), nst = SanNhim.layNhip(), mcv = QuaiCanh.layNhip(), vad = VaDoi.layNhip(), vdd = VdDoi.layNhip(), qcd = QuaiChung.layNhip(), phd = PhongHoa.layNhip();

    const chv = choV.w === w && choV.z === zn ? choV.v : 0;
    // While the destination loads, the coordinates still belong to the previous map.
    const viTriNhip = zn === w.zone.id ? { x: Math.round(p.x), y: Math.round(p.y) } : {};
    const j = await Net.pulse(hero.slot | 0, { zone: zn, ...viTriNhip, ...((zoneToi != null ? chungToi : w.chung) ? { c: 1 } : {}), lvl: hero.lvl, look: looksOf(hero), tr: w.svTr ? w.svTr(tr) : tr, auto: w.auto ? 1 : 0,
      hp: Math.round((p.hp * 100) / p.hpMax), mp: Math.round((p.mp * 100) / p.mpMax), vs: w.vongPhat(), bl: w.buaPhat(),
      ...(w.phanThan.length ? { pt: w.phanThan.map((a) => ({ i: a.id, tr: (ptTrail.get(a.id) || []).splice(0), vs: a.vs || [], bl: a.bl || [] })) } : {}) }, { ...extra, dv, chv, tc: Math.round(performance.now()), nd: 1, ...(bst ? { bst } : {}), ...(nst ? { nst } : {}), ...(mcv ? { mcv } : {}), ...(vad ? { vad } : {}), ...(vdd ? { vdd } : {}), ...(qcd ? { qcd } : {}), ...(phd ? { phd } : {}) }); 
    if(hero===pulseHero)receivePulse(j,w,zn,daNhan,extra && extra.at);
  } catch (e) {
    Net.ping = null;
    if (bai != null && baiMoi == null) baiMoi = bai;
    if (hero===pulseHero&&e.net && extra) { pending.kills.unshift(...extra.k); pending.at.unshift(...extra.at); pending.nhat.unshift(...extra.nhat); pending.deaths += extra.chet; if(!pending.uong.batch)for (const [u, n] of extra.uong) pending.uong.set(u, (pending.uong.get(u) || 0) + n); if (extra.luyen && world) for (const [id, n] of extra.luyen) world.luyenDem.set(id, (world.luyenDem.get(id) || 0) + n); } // Web drink intents remain persisted until ACK.
  } finally { pulsing = false; }
}, SAMPLE_MS);



function receivePulse(j,w,zn,daNhan,at) {
  if(!Net.server&&(!characterView.accepts(j)||j.drinks&&pending.uong.accepts&&!pending.uong.accepts(j.drinks)))return;
  const p=w.player;
    if (world === w) { w.svSync ? w.svSync(j) : w.setOthers(j.ai); w.phe = j.cp ?? null; } if (world === w && Net.server && j.tt && j.tt.src === "db" && j.tt.hpMax > 0) { p.hpMax = j.tt.hpMax; p.hp = Math.max(Net.server && j.tt.hp <= 0 ? 0 : 1, Math.min(j.tt.hp, j.tt.hpMax)); if (j.tt.mpMax > 0) { p.mpMax = j.tt.mpMax; p.mp = Math.max(0, Math.min(j.tt.mp, j.tt.mpMax)); } }
    // sát thương server báo (op 90): số bay lên đầu người bị đánh + nhắc trong khung chat
    if (j.dmg && j.dmg.length) {
      const tenTheoId = new Map((j.ai || []).map((a) => [a.id, a.name]));
      for (const [v, id] of j.dmg) if (v > 0) {
        P.hud.msg("Sát thương " + v + " -> " + id);
        if (world === w && tenTheoId.get(id)) w.soSatThuong(tenTheoId.get(id), v, id);
      }
    }
    // sát thương người khác / NPC gây lên quái trong tầm nhìn: chỉ cộng vào máu ước lượng (không bay số)
    if (world === w && j.dmgAll && w.svMobs) for (const [v, id] of j.dmgAll) { const m = w.svMobs.get(id); if (m && v > 0) w.svHit(m, v); }
    if (j.gh) ghimNhan(j.gh); 
    ghimDau = false;
    if ("doi" in j) doiApply(j.doi);
    if ("gd" in j) gdApply(j.gd);
    if (j.dc && world === w && w.zone.id === zn) { w.datChung(j.dc.ds); Object.assign(datChung, { w, z: zn, v: j.dc.v }); }
    if (j.cho && world === w && w.zone.id === zn) { Object.assign(choV, { w, z: zn, v: j.cho.v }); sapNhan(w, j.cho.ds); }
    if (j.dat && world === w) for (const v of j.dat) if (v.z == null || v.z === w.zone.id) w.drop(v.x, v.y, { g: v.g, tuoi: v.tuoi || 0.01, ...(v.tien ? { gold: v.tien } : { item: v }) });
    if (hudMounted) for (const m of j.tin) { P.hud.chat(m.ch, m.name, m.text); if (m.qt && daNhan) loaThongBao(m.text); } 
    applyServer(j, at);
}
const pending = { kills: [], at: [], nhat: [], deaths: 0, uong: new Map() };
Net.drinkPacket=o=>!Net.server&&hero&&(hero.slot|0)===o&&pending.uong.batch?pending.uong.batch(256):undefined;
let baiMoi = null;

const datChung = { w: null, z: null, v: -1 };

const choV = { w: null, z: null, v: 0 };

function takePending(bai) {
  const hz = world && world.hao, hao = hz && (hz[0] || hz[1] || hz[2]) ? hz.splice(0, 3, 0, 0, 0) : null;

  const lk = world && world.luyenDem && world.luyenDem.size ? [...world.luyenDem] : null;
  // hit = ý định từng đòn đánh quái (mã quái, mã chiêu, chí mạng) — máy chủ cộng dồn sát thương PvE
  const hit = world && world.hitLog && world.hitLog.length ? world.hitLog.splice(0, 300) : null;
  // Phong Hỏa: gửi sát thương KÈM NHỊP nữa (dự phòng khi kênh tức thời đổi bãi/đứt) — máy chủ vẫn tự tính sát thương
  const ph = PhongHoa && PhongHoa.laTo && PhongHoa.laTo() ? PhongHoa.layNhip() : null;
  if (!pending.kills.length && !pending.deaths && !pending.uong.size && !pending.nhat.length && bai == null && !hao && !lk && !hit && !ph) return undefined;
  if (lk) world.luyenDem.clear();
  const r = { k: pending.kills.splice(0, 200), chet: pending.deaths, uong: pending.uong.batch?pending.uong.batch():[...pending.uong], nhat: pending.nhat.splice(0), ...(hit ? { hit } : {}), ...(ph ? { ph } : {}), ...(bai != null ? { bai } : {}), ...(hao ? { hao } : {}), ...(lk ? { luyen: lk } : {}) };
  pending.deaths = 0; if(!pending.uong.batch)pending.uong.clear();
  Object.defineProperty(r, "at", { value: pending.at.splice(0, r.k.length) }); 
  return r;
}





const MAU_TIN = { kn: [0, 255, 0], tien: [0, 220, 220], do: [255, 96, 96], ghim: [255, 154, 60] };


let ghimDau = true;
function ghimNhan(g) {
  P.hud.ghim(g);
  if (g.t && !ghimDau) P.hud.msg(`[Ghim] ${g.t}`, MAU_TIN.ghim);
}





const TEN_THUONG = { dn: "Đồng nhập nhận thưởng", cap: "Thưởng thăng cấp", onl: "Online nhận thưởng", pd: "Phúc duyên" };
let thuongCho = [], thuongDau = true, thuongVe = -1; 
function capNhatThuong(ds) {
  if (!hudMounted) { thuongCho = ds; return; } 
  const cu = thuongCho; thuongCho = ds;
  if (thuongVe !== ds.length) { thuongVe = ds.length; P.hud.datThuong(ds.length); }
  const moi = thuongDau ? ds : ds.filter((k) => !cu.includes(k) && k !== "onl");
  if (moi.length) P.hud.msg(`${thuongDau ? `Còn ${ds.length} phần thưởng chưa nhận` : "Có phần thưởng mới"}: ${moi.map((k) => TEN_THUONG[k]).join(", ")} — ${DT && DT.on ? "chạm Giang hồ — Nhận thưởng" : "bấm nút Nhận thưởng (dưới bản đồ nhỏ)"}.`, MAU_TIN.tien);
  thuongDau = false;
}
const mauMon = (m) => { const M = (P.roi && P.roi.M.mau) || []; return M[m.db ? 2 : m.d ? 3 : 0] || [255, 255, 255]; };
const fmtSo = (n) => Math.round(n).toLocaleString("vi-VN");




function applyServer(j, at) {
  if (!j || !hero) return false;
  if(!Net.server&&!characterView.accepts(j))return false;
  if(j.drinks&&pending.uong.ack){if(!pending.uong.accepts(j.drinks))return false;pending.uong.ack(j.drinks);}
  // máy chủ kéo vị trí về (di chuyển quá nhanh — nhip.js GH.diChuyen): đặt lại hero web đúng chỗ máy chủ nhận
  if (j.nhipBo && j.nhipBo.vt && world) {
    const p = world.player; p.x = j.nhipBo.vt.x; p.y = j.nhipBo.vt.y; p.path = null; p.goal = null; p.target = null;
    if (P.hud && P.hud.canh) P.hud.canh("Máy chủ kéo vị trí về (di chuyển quá nhanh).");
  }
  // máy chủ sửa máu/nội lực (hồi ảo hoặc tụt quá nhanh): đặt lại thanh máu theo số máy chủ
  // máy chủ nâng cấp chiêu (GH.luyen): áp cấp chiêu + điểm kỹ năng còn lại
  if (j.nhipBo && j.nhipBo.skills && hero) {
    hero.skills = j.nhipBo.skills;
    if (j.nhipBo.skPts != null) hero.skPts = j.nhipBo.skPts;
    if (world) world.refreshStats(false);
    skillHud();
  }

  if ("btg" in j) BossTG.capNhat(j.btg);
  if (j.ntc) capNhatThuong(j.ntc); 
  if (j.rtb) ruongNhan(j.rtb); 
  if (j.btgThuong) BossTG.thuong(j.btgThuong);

  if ("snh" in j) SanNhim.capNhat(j.snh);
  if ("mcv" in j) QuaiCanh.capNhat(j.mcv); 
  if (j.snThuong) { if (window.__snThuong !== undefined) window.__snThuong = j.snThuong; SanNhim.thuong(j.snThuong); }


  if ("vaPhong" in j) VaDoi.capNhat(j.vaPhong);
  if (j.vaKq) {
    const r = j.vaKq;
    if (r.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(r.kn)} điểm kinh nghiệm.`, MAU_TIN.kn, true);
    for (const t of r.tin || []) P.hud.msg(t);
    if (world) for (const m of r.nhan || []) if (world.zone.id === m.z) world.drop(m.x, m.y, { g: m.g, item: m });
  }
  if (j.vaDi) { for (const t of j.vaDi.tin || []) P.hud.msg(t); if (j.vaDi.di) diPld(j.vaDi.di); }

  if ("vdPhong" in j) VdDoi.capNhat(j.vdPhong);
  if (j.vdKq) ViemDe.thuong(j.vdKq);
  if (j.vdDi) { for (const t of j.vdDi.tin || []) P.hud.msg(t); if (j.vdDi.di) diPld(j.vdDi.di); }


  if (j.qcKq) {
    const r = j.qcKq;
    if (r.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(r.kn)} điểm kinh nghiệm.`, MAU_TIN.kn, true);
    for (const t of r.tin || []) P.hud.msg(t);
    if (world) for (const m of r.nhan || []) if (world.zone.id === m.z) world.drop(m.x, m.y, { g: m.g, item: m });
    if (world) for (const o of r.roi || []) if (world.zone.id === o.z) world.drop(o.x, o.y, { g: o.g, gold: o.tien });
  }

  if (j.phKq) {
    const r = j.phKq, kk = r.kn - (r.thang | 0);
    if (kk > 0) P.hud.msg(`Bạn nhận được ${fmtSo(kk)} điểm kinh nghiệm.`, MAU_TIN.kn, true);
    for (const t of r.tin || []) P.hud.msg(t, r.thang ? MAU_TIN.kn : undefined);
    if (world) for (const m of r.nhan || []) if (world.zone.id === m.z) world.drop(m.x, m.y, { g: m.g, item: m }); 
  }

  if (j.luyen) {
    hero.luyen = j.luyen.exp || {}; hero.skills = hero.skills || {};
    let doiCap = false;
    for (const [id, lv] of Object.entries(j.luyen.lv || {})) if ((hero.skills[id] | 0) !== lv) { hero.skills[id] = lv; doiCap = true; }
    if (doiCap) { if (world) world.refreshStats(false); skillHud(); if (GW) GW.refresh(true); }
  }
  for (const [id, cu, moi] of j.luyenLen || []) P.hud.msg(`${((P.skillDb[id] || {}).n || "Kỹ năng").trim()} luyện thành công: cấp ${cu} — ${moi}`, MAU_TIN.kn);
  const previousLevel=hero.lvl;
  if (j.tui) { Object.assign(hero, j.tui); bagMinus(pending.uong); syncRanged(hero); if (world) world.applyLooks(); skillHud(); } 
  if (j.nv) {
    Object.assign(hero, j.nv);
    portalView();
    if(pending.uong.batch&&Array.isArray(j.nv.bag))bagMinus(pending.uong);
  }
  const up=syncServerLevel(hero,world,previousLevel);
  if(world&&up<0){fixPoints(hero);world.refreshStats(false);haChieu();}
  for(const t of j.pveKq?.tin||[])P.hud.msg(t,MAU_TIN.kn);
  if(!Net.server&&world){
    const wasDead=world.player.hp<=0;
    const health=j.health||j.nhipBo?.hp;
    if(health&&health.hp>0)reviveAck=false;
    const sot=reviveAck&&health&&health.hp<=0; // máy chủ chưa nhận nhịp hồi sinh: bỏ bản hp 0 của phiên vừa chết
    if(!sot&&applyCanonicalHealthReply(hero,world,pending.uong.cid,health)&&wasDead&&world.player.hp>0){
      const dialog=P.win.get('info2');clearTimeout(dialog._t);dialog.hide();dialog.sticky=false;
    }
  }
  const kq = j.kq;
  if (kq && kq.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(kq.kn)} điểm kinh nghiệm.`, MAU_TIN.kn, true); 

  if (j.chia && j.chia.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(j.chia.kn)} điểm kinh nghiệm (từ tổ đội).`, MAU_TIN.kn, true);
  for (const t of (j.chia && j.chia.tin) || []) P.hud.msg(t);
  for (const t of j.mcTin || []) P.hud.msg(t); 
  if (kq && kq.tin) for (const t of kq.tin) P.hud.msg(t); 
  if (j.nv && world) datBossSat();
  if (kq) {
    const here = (i) => { const a = at && at[i]; return a && a[2] === world ? a : null; };
    for (const m of kq.nhan) { const a = here(m.i); if (a) world.drop(a[0], a[1], { g: m.g, item: m }); }
    for (const [i, g, id] of kq.roi || []) { const a = here(i); if (a) world.drop(a[0], a[1], { g: id, gold: g }); }
  }
  const n = j.nhat;
  if (n) {
    if (world) for (const m of n.nhan) if (m.hoi) world.hoiNgay(m.hoi); 
    for (const m of n.nhan) { if (m.tin) P.hud.msg(m.tin, MAU_TIN.do); else P.hud.msg([["Nhặt được "], [m.sl ? `${m.sl} ${m.n}` : m.n, mauMon(m)], [m.sl ? (m.con ? ` (còn ${m.con} bình trên đất)` : "") : m.d ? ` (${m.d} dùng)` : " (đồ trắng)"]]); if (world && !m.con) world.dropGone(m.g); }
    if (world) for (const g of n.du || []) world.dropBack(g);
    if ((n.du || []).length) P.hud.msg(`Đã mang đủ ${luat().mang || 60} bình thuốc (mọi loại) — thuốc còn lại vẫn nằm trên đất`);
    if (world) { for (const g of n.mat) world.dropGone(g); for (const g of n.day) world.dropBack(g); }
    if (n.day.length) P.hud.msg("Hành trang đã đầy — đồ vẫn nằm trên đất, dọn túi rồi bấm vào đồ để nhặt", MAU_TIN.do);
    if (world) for (const g of n.vang) world.dropGone(g);
    if (n.tien && world) world.text(world.player, `+${n.tien} lượng`, "#ffe680");
    if (n.tien) P.hud.msg(`Bạn nhận được ${fmtSo(n.tien)} lượng bạc!`, MAU_TIN.tien, true); 
  }
  if (j.vut && world) world.drop(j.vut.x, j.vut.y, { g: j.vut.g, chung: 1, item: j.vut }); 

  if (j.hao) {
    for (const n of j.hao.hong) P.hud.msg(`${n} — tổn hại, không thể tiếp tục sử dụng — sửa ở cửa hàng (nút Sửa)`);
    for (const n of j.hao.sap) P.hud.msg(`Những thứ bạn trang bị ${n} — sắp bị hao mòn, xin kịp thời xử lý`);
  }
  if (j.phat) P.hud.msg(`Bạn đã trọng thương: mất ${fmtN(j.phat.exp)} kinh nghiệm${j.phat.gold ? `, ${fmtMoney(j.phat.gold)}` : ""}`);
  if (j.uyThac) baoUyThac(j.uyThac);
  if (j.hang !== undefined) hangCap = j.hang;

  if (j.kn) {
    const K = j.kn; Object.assign(hero, { books: K.books, skMin: K.skMin, kyNangThem: K.kyNangThem, tiemNangThem: K.tiemNangThem, mt: K.mt, tt: K.tt });
    hero.skills = hero.skills || {}; for (const [id, m] of Object.entries(K.skMin)) if ((hero.skills[id] | 0) < m) hero.skills[id] = m;
    hero.pts = null; hero.skPts = null; fixPoints(hero); if (world) world.refreshStats(false); skillHud(); save();
  }
  if (j.buff) { const cu = buffChiSo(hero.buff); hero.buff = j.buff; buffLuc = performance.now(); if (world && buffChiSo(j.buff) !== cu) world.refreshStats(false); } 

  if (j.sap && !(hero.sap && (hero.sap.v | 0) > (j.sap.v | 0))) hero.sap = j.sap; 
  for (const t of j.choTin || []) baoChoTin(t);
  if (j.tui || j.nv || j.sap) { if (Net.me) Net.me.nv[hero.slot | 0] = JSON.parse(JSON.stringify(hero)); if (GW) { GW.refresh(true); if (j.sap) GW.cho.ve(); } }

  if (j.qua && j.qua.length) {
    for (const q of j.qua) P.hud.msg(`Quản trò gửi quà: ${q.ds.join(", ")}${q.loi ? ` — "${q.loi}"` : ""}`, MAU_TIN.tien);
    if (GW) GW.bao(`<color=yellow>Bạn nhận được quà từ quản trò<color>${j.qua.map((q) => `<enter>${q.ds.join(", ")}${q.loi ? `<enter>"${q.loi}"` : ""}`).join("")}`);
  }

  for (const t of j.qtTin || []) P.hud.msg(t, MAU_TIN.tien);
  if (j.qtDi) { P.hud.msg(j.qtDi.tin || "Quản trò — đưa bạn về Ba Lăng", MAU_TIN.tien); diPld({ z: j.qtDi.z }); }
  for (const t of j.onlBao || []) P.hud.msg(t, MAU_TIN.tien); 

  for (const t of j.rxBao || []) P.hud.msg(t, MAU_TIN.tien);
  if (j.pqBao) P.hud.msg(j.pqBao, MAU_TIN.tien); 

  // G0: bỏ xử lý j.pt — Phân Thân đã gỡ khỏi client
  for (const t of j.ptTin || []) P.hud.msg(t, MAU_TIN.tien);



  if (Array.isArray(j.tkTin) && j.tkTin.length) {
    const L = j.tkTin.map((t) => (typeof t === "string" ? t : t && (t.tin || t.t || t.text)) || "").filter(Boolean);
    for (const t of L) P.hud.msg(t.replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW && L.length && !TongKim.laTo()) GW.bao(`<color=yellow>Tống Kim — thưởng cuối trận<color>${L.map((t) => `<enter>${t}`).join("")}`);
  }
  if(j.nhipBo?.mana)applyManaSnapshot(hero,world,pending.uong.cid,j.nhipBo.mana,pending.uong.size>0);
  if(!Net.server)characterView.observe(j);
  return true;
}


function nhanThuong() {
  if (!hero || !NPCD) return;
  if (GW && GW.W.get("loginprize") && GW.W.get("loginprize").visible) return GW.openLoginPrize();
  const co = (k) => TEN_THUONG[k] + (thuongCho.includes(k) ? " <color=green>(có thể nhận)<color>" : ""); 
  NPCD.choose("msgsel", "InfoText", richText("Đại hiệp, xin hãy chọn phần thưởng:", hero.name),
    [[co("dn"), () => GW.openLoginPrize()], [co("cap"), () => thuongCap({ viec: "mo" })], [co("onl"), () => thuongOnline({ viec: "mo" })], [co("pd"), () => phucDuyen({ viec: "mo" })], ["Kết thúc", null]]);
}


function phucDuyen(b) {
  if (!hero) return;
  Net.phucDuyen(hero.slot | 0, b).then((j) => {
    applyServer(j);
    for (const t of j.tin || []) P.hud.msg(t.replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW) GW.refresh(true);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name), j.say.opts.map(([nhan, viec]) => [nhan, viec ? () => phucDuyen({ viec }) : null]));
    if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name)), 0, () => phucDuyen({ viec: "mo" }));
    if (j.shop && GW) { if (NPCD.close) NPCD.close(); GW.openShop(j.shop, "pd"); P.hud.msg(`Thần bí Thương Nhân Liễu Ất: điểm phúc duyên hiện có ${j.diem | 0}`, MAU_TIN.tien); }
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}


function phuQuy(b) {
  if (!hero) return;
  Net.phuQuy(hero.slot | 0, b).then((j) => {
    applyServer(j);
    for (const t of j.tin || []) P.hud.msg(t.replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW) GW.refresh(true);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name, "Thần Tài"), j.say.opts.map(([nhan, viec, n]) => [nhan, viec ? () => phuQuy({ viec, n }) : null]));
    if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, "Thần Tài")), 0, () => phuQuy({ viec: "mo" }));
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}



function minhChu(b, ten = "Hắc Bạch Sứ Giả") {
  if (!hero) return;
  Net.minhChu(hero.slot | 0, b).then((j) => {
    applyServer(j);
    for (const t of j.tin || []) P.hud.msg(t, MAU_TIN.tien);
    if (GW) GW.refresh(true);
    const tiep = (viec) => minhChu({ viec, ...(b.ai ? { ai: b.ai } : {}) }, ten);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name, ten), j.say.opts.map(([nhan, viec]) => [nhan, viec ? () => tiep(viec) : null]));
    if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, ten)), 0, b.ai ? null : () => minhChu({ viec: "mo" }));
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}



let haiDang = null;
function haiCay(n) {
  if (!hero || !world || haiDang || !GW) return;
  const id = n.mc.cay;
  haiDang = { id };
  const p0 = world.player; p0.target = null; if (p0.act === "attack") world.setAct(p0, "stand"); 
  Net.minhChu(hero.slot | 0, { viec: "haiBat", cay: id }).then((j) => {
    const w = world, p = w && w.player;
    if (!p) { haiDang = null; return; }
    const x0 = p.x, y0 = p.y, hp0 = p.hp, t0 = performance.now(), ms = (j.haiGiay || 3) * 1000;
    let tm = 0;
    const het = (ok) => { clearInterval(tm); haiDang = null; GW.tienDo(null); if (!ok) P.hud.msg("Thu thập bị gián đoạn"); };
    GW.tienDo("Đang thu thập", 0);
    tm = setInterval(() => {
      const q = world && world.player;
      if (world !== w || !q || q.hp <= 0 || q.hp < hp0 || q.path || q.goal || Math.hypot(q.x - x0, q.y - y0) > 4 || /attack|magic/.test(q.act || "")) return het(false);
      const k = (performance.now() - t0) / ms;
      GW.tienDo("Đang thu thập", Math.min(1, k));
      if (k < 1) return;
      het(true);
      Net.minhChu(hero.slot | 0, { viec: "hai", cay: id }).then((r) => { applyServer(r); if (r.msg) P.hud.msg(r.msg, MAU_TIN.tien); if (GW) GW.refresh(true); anCay(w, id, r.cd); })
        .catch((e) => { if (e.ma !== "het-phien") P.hud.canh(e.message); });
    }, 50);
  }).catch((e) => { haiDang = null; if (e.ma !== "het-phien") P.hud.canh(e.message); });
}

function anCay(w, id, giay) {
  const i = w.npcs.findIndex((q) => q.mc && q.mc.cay === id); if (i < 0) return;
  const n = w.npcs[i]; w.npcs.splice(i, 1);
  setTimeout(() => { if (world === w && !w.npcs.includes(n)) w.npcs.push(n); }, (giay || 60) * 1000);
}

// M3: hàng 4 NPC Tương Dương (route /api/npc-hang; bảng giá ở backend/src/npc-hang.json lấy từ script PC).
// Menu mở bằng NPCD.choose; mỗi lựa chọn gọi lại route rồi mở lại menu (máy chủ quyết giá/điểm/tồn kho).
function npcHangGoi(npc) {
  if (!hero) return;
  Net.npcHang(hero.slot | 0, { npc, viec: "ds" }).then((j) => {
    const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
    const opts = [];
    for (const x of j.ban || []) {
      opts.push([`Mua ${x.ten} — ${nf(x.gia)} lượng`, () => npcHangLam(`npcHangAct|${npc}|mua|${x.k}|1`)]);
      if (x.webChon) opts.push([`Mua 100 ${x.ten} — ${nf(x.gia * 100)} lượng`, () => npcHangLam(`npcHangAct|${npc}|mua|${x.k}|100`)]); // nguyên liệu: mua theo lô 100
    }
    for (const x of j.mua || []) opts.push([`Bán ${x.ten} — ${nf(x.gia)} lượng/cái`, () => npcHangLam(`npcHangAct|${npc}|ban|${x.k}|1`)]);
    for (const x of j.ghep || []) opts.push([`Ghép ${x.ten}`, () => npcHangLam(`npcHangAct|${npc}|ghep|${x.id}|1`)]);
    for (const x of j.doi || []) opts.push([`Đổi ${x.n} ${x.ten} — ${nf(x.diem)} điểm`, () => npcHangLam(`npcHangAct|${npc}|doi|${x.ra}|1`)]);
    opts.push(["Xong", null]);
    const d = j.diem != null ? `<br>Điểm ${j.donViDiem === "tk" ? "Tống Kim" : "Phúc Duyên"}: <color=yellow>${nf(j.diem)}<color>` : "";
    if (NPCD) NPCD.choose("msgsel", "InfoText", `<b>${j.ten}</b><br>Ngôn lượng: <color=yellow>${nf(j.gold)}<color>${d}`, opts);
  }).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được cửa hàng"));
}
function npcHangLam(id) {
  const [, npc, viec, a, n] = String(id).split("|");
  const body = { npc, viec };
  if (viec === "mua" || viec === "ban") { body.k = a; body.n = Number(n) || 1; }
  if (viec === "ghep") body.id = a;
  if (viec === "doi") body.ra = a;
  Net.npcHang(hero.slot | 0, body).then((j) => {
    applyServer(j);
    if (GW) GW.refresh(true);
    P.hud.msg(j.msg || "Xong");
    npcHangGoi(npc);
  }).catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); npcHangGoi(npc); });
}
// Cụm 1 (12/11): trang bị vàng 3 bậc — 3 NPC Tương Dương (route /api/npc-vang; luật ở backend/src/api/npcvang.js, bảng ở backend/src/do-vang.json).
// Menu mở bằng NPCD.choose; mỗi bước hỏi lại máy chủ (số vật liệu / điểm Vinh Dự / lượng do máy chủ giữ), thao tác xong mở lại menu.
// Cụm 2 (12/11): Thợ Rèn Huyền Tinh (route /api/npc-huyen-tinh, luật ở backend/src/api/npchuyentinh.js; PC npcghephuyentin.lua)
function huyenTinhMo(kq) {
  if (!hero) return;
  Net.npcHuyenTinh(hero.slot | 0, { viec: "ds" }).then((j) => {
    const Y = (s) => `<color=yellow>${s}<color>`;
    const co = (j.dem || []).map((n, i) => (n > 0 ? `Cấp ${i + 1}: ${Y(n)}` : "")).filter(Boolean).join("   ") || "<color=gray>chưa có viên nào<color>";
    const dau = (kq ? kq + "<br><br>" : "") + `${Y("Ghép Huyền Tinh Khoáng Thạch")}<br>2 viên cùng cấp = 1 viên cao hơn. Lên cấp 2..9: ${Y("100%")}; lên cấp 10: ${Y("35%")}, thất bại mất 1 viên.<br>Trong hành trang: ${co}`;
    const lam = (body) => Net.npcHuyenTinh(hero.slot | 0, body).then((r) => {
      applyServer(r);
      if (GW) GW.refresh(true);
      const t = (r.dong || []).map((d) => d.het ? `<color=red>- Dừng trước cấp ${d.cap}: hành trang hết ô trống.<color>` : `- Lên cấp ${d.cap}: thành công ${Y(d.ok)}` + (d.xit ? `, thất bại <color=red>${d.xit}<color>` : "")).join("<br>");
      huyenTinhMo("Kết quả ghép:<br>" + t);
    }).catch((e) => { P.hud.msg(e.loi || e.message || "Không ghép được"); huyenTinhMo(); });
    const opts = [
      ["Ghép an toàn từ cấp 1 lên cấp 9", () => lam({ viec: "antoan" })],
      ["Ghép tất cả lên cấp 10 (cấp 10: 35%)", () => lam({ viec: "tatca" })],
    ];
    const m9 = Math.floor((j.dem && j.dem[8] || 0) / 2);
    if (m9 > 0) opts.push([`Ghép cấp 9 lên cấp 10 (${Math.min(m9, j.toiDa || 500)} lần)`, () => lam({ viec: "cap10", n: Math.min(m9, j.toiDa || 500) })]);
    opts.push(["Kết thúc", null]);
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau, opts);
  }).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
// Cụm 2 (12/11): Thợ Luyện Đồ Xanh — tẩy luyện (route /api/npc-tay-luyen, luật ở backend/src/api/npctayluyen.js; PC npc_tho_luyen_doxanh.lua)
// Chọn món xanh trong túi -> bật/tắt khoá dòng (Đá Giữ Dòng, tối đa 3) -> chọn Thủy Tinh / Phúc Duyên Lộ (tuỳ chọn) -> tẩy luyện.
function tayLuyenMo(man, kq) {
  if (!hero) return;
  man = man || {};
  Net.npcTayLuyen(hero.slot | 0, { viec: "ds" }).then((j) => tayLuyenVe(man, j, kq))
    .catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function tayLuyenVe(man, j, kq) {
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
  const Y = (t) => `<color=yellow>${t}<color>`;
  const HE = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
  const tenMon = (k) => ((ItemDB.item(k) || {}).n) || k;
  const dong = (l) => String(((P.skillTip && P.skillTip.magic) || {})[l[0]] || `${l[0]}: #d1-`).replace(/#[dsxm]1([+\-~]?)/g, (m, sg) => (sg === "+" ? (l[1] > 0 ? "+" + l[1] : "-" + Math.abs(l[1])) : sg === "~" ? String(-l[1]) : String(l[1]))).replace(/#[a-zA-Z]\d[+\-~]?/g, "").replace(/<\/?color(?:=[^>]*)?>/gi, "");
  const dem = j.dem || {};
  const dau0 = (kq ? kq + "<br><br>" : "") + `${Y("Tẩy Luyện Trang Bị Xanh")} — gieo lại các dòng thuộc tính, giữ tối đa 3 dòng bằng Đá Giữ Dòng.<br>Khí Vận: ${Y(j.kv + "/" + j.kvMax)} (đủ ${j.kvMax} điểm: lần kế có 1 dòng lên tối đa) · Đã tẩy: ${Y(j.tong)} lần · Phí lần tới: ${Y(nf(j.phi))} Tiền Đồng (đang có ${nf(j.xu)})`;
  const ket = [["Kết thúc", null]];
  const quay = () => tayLuyenVe({}, j);
  const mon = (j.do || []).find((x) => x.u === man.u);
  if (!mon) { // chọn món
    const muc = (j.do || []).map((x) => [`${tenMon(x.k)} (cấp ${x.cap}, ${x.d.length} dòng)`, () => tayLuyenVe({ u: x.u, khoa: [], tt: "", pd: "" }, j)]);
    if (!muc.length) { if (NPCD) NPCD.choose("msgsel", "InfoText", dau0 + "<br><br>Hành trang chưa có Trang Bị Xanh (món có dòng thuộc tính, cấp đồ 1-10).", ket); return; }
    npcVangDs(dau0 + "<br><br>Chọn Trang Bị Xanh cần tẩy luyện:", muc, man.tr || 0, (t) => tayLuyenVe({ ...man, tr: t }, j), () => tayLuyenVe({}, j));
    return;
  }
  const khoa = man.khoa || [];
  const lt = mon.d.map((l, i) => `${i + 1}. ${dong(l)}${khoa.includes(i + 1) ? " <color=green>(giữ)<color>" : ""}`).join("<br>");
  const phiHT = `Huyền Tinh cấp ${mon.cap} trở lên`;
  const dau = dau0 + `<br><br>${Y(tenMon(mon.k))} (cấp ${mon.cap}${mon.he >= 0 ? ", hệ " + HE[mon.he] : ""}):<br>${lt}<br>Cần: ${phiHT} + ${nf(j.phi)} Tiền Đồng.` + (khoa.length ? `<br>Đang giữ ${khoa.length}/3 dòng.` : "");
  const muc = [];
  for (const c of j.da) {
    if (c.slot > mon.d.length) continue;
    const kd = c.an ? c.k[mon.he] : c.k[0];
    const coDa = kd != null ? (dem[kd] || 0) : 0;
    const bat = khoa.includes(c.slot);
    muc.push([`${bat ? "[x]" : "[ ]"} Giữ dòng ${c.slot} (${c.ten}${c.an && mon.he >= 0 ? " " + HE[mon.he] : ""}, có ${coDa})`, () => {
      const k2 = bat ? khoa.filter((s) => s !== c.slot) : (khoa.length < 3 ? [...khoa, c.slot] : khoa);
      if (!bat && khoa.length >= 3) P.hud.msg("Chỉ được giữ tối đa 3 dòng");
      tayLuyenVe({ ...man, khoa: k2 }, j);
    }]);
  }
  const chu = (ds, hien, truong) => { // vòng chọn: (không) -> loại 1 -> loại 2 ...
    const co = Object.keys(ds).filter((k) => (dem[k] || 0) > 0);
    const cur = man[truong] || "";
    const ke = !cur ? co[0] || "" : (co[co.indexOf(cur) + 1] || "");
    return [`${hien}: ${cur ? tenMon(cur) + " (+" + ds[cur] + "%)" : "không dùng"}${co.length ? "" : " (chưa có)"}`, () => tayLuyenVe({ ...man, [truong]: ke }, j)];
  };
  muc.push(chu(j.thuyTinh, "Thủy Tinh", "tt"), chu(j.phucDuyen, "Phúc Duyên Lộ", "pd"));
  muc.push([`>> TIẾN HÀNH TẨY LUYỆN (${nf(j.phi)} Tiền Đồng)`, () => {
    Net.npcTayLuyen(hero.slot | 0, { viec: "tay", u: mon.u, khoa, tt: man.tt || "", pd: man.pd || "" }).then((r) => {
      applyServer(r);
      if (GW) GW.refresh(true);
      const moi = r.moi.map((l, i) => `${i + 1}. ${dong(l)}${(r.khoa || []).includes(i + 1) ? " (giữ)" : ""}`).join("<br>");
      const vip = r.vipCong > 0 || r.bao > 0 ? `<br>Tích lũy: ${r.vip}, +${r.vipCong}% ưu tiên cấp cao` + (r.bao > 0 ? `, ${r.bao} dòng không khoá đạt cấp ma pháp >= ${r.baoBac}` : "") : "";
      tayLuyenMo({ u: mon.u, khoa: [], tt: "", pd: "" }, `Tẩy luyện thành công! (lần ${r.lan}, may mắn +${r.may}%, Huyền Tinh cấp ${r.ht}, -${nf(r.phi)} Tiền Đồng)${vip}<br>Dòng mới:<br>${moi}<br>${r.hanhVan ? "Khí Vận Hanh Thông đã kích hoạt (về 0 điểm)." : "Khí Vận: " + r.kv + "/" + r.kvMax}`);
    }).catch((e) => { P.hud.msg(e.loi || e.message || "Không tẩy luyện được"); tayLuyenMo(man, e.loi || e.message); });
  }]);
  npcVangDs(dau, muc, man.tr || 0, (t) => tayLuyenVe({ ...man, tr: t }, j), () => tayLuyenVe({}, j));
}
// Cụm 2 (12/11): Thợ Kim Hoàng — trang sức Vô Danh / Càn Khôn / Vô Song + phân tách đồ Hoàng Kim (route /api/npc-kim-hoang; backend/src/api/npckimhoang.js)
function kimHoangMo(man, kq) {
  if (!hero) return;
  man = man || {};
  Net.npcKimHoang(hero.slot | 0, { viec: "ds" }).then((j) => kimHoangVe(man, j, kq))
    .catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function kimHoangLam(body, man) {
  Net.npcKimHoang(hero.slot | 0, body).then((r) => {
    applyServer(r);
    if (GW) GW.refresh(true);
    kimHoangMo(man, r.msg || "Xong");
  }).catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); kimHoangMo(man, e.loi || e.message); });
}
function kimHoangVe(man, j, kq) {
  const Y = (t) => `<color=yellow>${t}<color>`;
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
  const ten = (k) => (j.ten_nl && j.ten_nl[k]) || ((ItemDB.item(k) || {}).n) || k;
  const dem = j.dem || {};
  const goc = () => kimHoangVe({}, j);
  const dau = (kq ? kq + "<br><br>" : "") + "Ta có thể giúp đại hiệp chế tạo và nâng cấp các loại trang sức tuyệt đỉnh, và rã trang bị Hoàng Kim.";
  const ket = [["Kết thúc", null]];
  const mo = (m) => kimHoangVe(m, j);
  if (!man.t) {
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau, [
      ["1. Nâng cấp trang sức (Vô Danh / Càn Khôn)", () => mo({ t: "nang" })],
      ["2. Chế tạo Càn Khôn / Vô Song", () => mo({ t: "che" })],
      ["3. Phân tách trang bị Hoàng Kim", () => mo({ t: "tach" })],
      ["4. Xem bảng nguyên liệu", () => mo({ t: "bang" })],
      ...ket]);
    return;
  }
  const bacTen = { vd: "Vô Danh", ck: "Càn Khôn", vs: "Vô Song" };
  if (man.t === "bang") {
    const dong = () => j.buoc.map((b, i) => `Cấp ${i} > ${i + 1}: ${b[0]}${b[1] > 0 ? " / " + b[1] : ""}`).join("<br>");
    const sz = `${Y("Nâng cấp trang sức Vô Danh")} (${ten(j.nl.vd[0])} / ${ten(j.nl.vd[1])})<br>${dong()}<br><br>${Y("Nâng cấp trang sức Càn Khôn")} (${ten(j.nl.ck[0])} / ${ten(j.nl.ck[1])}): cùng bảng số lượng.<br><br>`
      + `${Y("Chế tạo")}: Càn Khôn Giới Chỉ = Vô Danh Chỉ Hoàn c10 + Giới Chỉ c10; Hạng Liên / Ngọc Bội / Yêu Trụy = 2 món Vô Danh cùng loại c10. Vô Song = 1 Càn Khôn c10 + ${j.vs.lienHoa} ${ten(j.nl.ck[0])} + ${j.vs.nhatThach} ${ten(j.nl.ck[1])} + ${j.vs.banCo} Bàn Cổ Thạch.`;
    if (NPCD) NPCD.choose("msgsel", "InfoText", sz, [["Quay lại", goc], ...ket]);
    return;
  }
  if (man.t === "nang") {
    const muc = (j.trangSuc || []).filter((x) => x.bac !== "vs" && x.cap < 10).map((x) => {
      const [a, c2] = j.buoc[x.cap], [k1, k2] = j.nl[x.bac];
      return [`${x.ten} ${bacTen[x.bac]} cấp ${x.cap} > ${x.cap + 1}: ${a} ${ten(k1)}${c2 > 0 ? " + " + c2 + " " + ten(k2) : ""}`, () => kimHoangLam({ viec: "nang", u: x.u }, { t: "nang", tr: man.tr })];
    });
    const cuaBan = Object.entries(dem).filter(([, n]) => n > 0).map(([k, n]) => `${ten(k)}: ${Y(n)}`).join("  ") || "chưa có nguyên liệu";
    if (!muc.length) { if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "<br><br>Hành trang không có trang sức Vô Danh / Càn Khôn cần nâng (cấp 0-9).<br>Nguyên liệu: " + cuaBan, [["Quay lại", goc], ...ket]); return; }
    npcVangDs(dau + "<br><br>Chọn trang sức cần nâng. Nguyên liệu: " + cuaBan, muc, man.tr || 0, (t) => mo({ t: "nang", tr: t }), goc);
    return;
  }
  if (man.t === "che") {
    const ts = j.trangSuc || [], muc = [];
    const co = (loai, bac, cap) => ts.filter((x) => x.loai === loai && x.bac === bac && x.cap === cap);
    for (const l of j.loai) {
      if (l.ck) {
        const can = l.loai === "gioichi" ? [co("chihoan", "vd", 10)[0], co("gioichi", "vd", 10)[0]] : (() => { const c = co(l.loai, "vd", 10); return [c[0], c[1]]; })();
        const du = can[0] && can[1];
        muc.push([`Chế tạo Càn Khôn ${l.ten}: ${l.loai === "gioichi" ? "Chỉ Hoàn c10 + Giới Chỉ c10" : "2 " + l.ten + " Vô Danh c10"} ${du ? "(đủ)" : "(chưa đủ)"}`,
          () => du ? kimHoangLam({ viec: "chetao", dich: "ck", loai: l.loai, u1: can[0].u, u2: can[1].u }, { t: "che" }) : kimHoangMo({ t: "che" }, "Chưa đủ món Vô Danh cấp 10 để chế tạo")]);
      }
      if (l.vs) {
        const c = co(l.loai, "ck", 10)[0];
        muc.push([`Chế tạo Vô Song ${l.ten}: Càn Khôn c10 + ${j.vs.lienHoa} ${ten(j.nl.ck[0])} + ${j.vs.nhatThach} ${ten(j.nl.ck[1])} + ${j.vs.banCo} Bàn Cổ Thạch ${c ? "" : "(chưa có Càn Khôn c10)"}`,
          () => c ? kimHoangLam({ viec: "chetao", dich: "vs", loai: l.loai, u1: c.u }, { t: "che" }) : kimHoangMo({ t: "che" }, "Chưa có trang sức Càn Khôn cấp 10")]);
      }
    }
    npcVangDs(dau + "<br><br>Chọn công thức chế tạo:", muc, man.tr || 0, (t) => mo({ t: "che", tr: t }), goc);
    return;
  }
  if (man.t === "tach") {
    if (man.u) {
      const x = (j.hk || []).find((h) => h.u === man.u);
      if (!x) return mo({ t: "tach" });
      const n = x.thuong, o = [];
      if (n > 0) o.push([`Rã lấy ${n} Mảnh Trang Bị Hoàng Kim`, () => kimHoangLam({ viec: "phantach", u: x.u, kieu: "manh" }, { t: "tach" })], [`Rã lấy ${nf(n)} Tiền Đồng`, () => kimHoangLam({ viec: "phantach", u: x.u, kieu: "tiendong" }, { t: "tach" })]);
      o.push(["Quay lại", () => mo({ t: "tach" })], ...ket);
      if (NPCD) NPCD.choose("msgsel", "InfoText", `${Y(x.ten)}<br>` + (n > 0 ? `Rã món này sẽ MẤT món đó và nhận ${n} Mảnh hoặc ${n} Tiền Đồng.` : "Trang bị Kim Phong và Thiên Hoàng không thể phân tách!"), o);
      return;
    }
    const muc = (j.hk || []).filter((x) => x.thuong > 0).map((x) => [`${x.ten} (rã ra ${x.thuong})`, () => mo({ t: "tach", u: x.u })]);
    if (!muc.length) { if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "<br><br>Hành trang không có trang bị Hoàng Kim có thể phân tách.", [["Quay lại", goc], ...ket]); return; }
    npcVangDs(dau + "<br><br>Chọn món Hoàng Kim cần phân tách:", muc, man.tr || 0, (t) => mo({ t: "tach", tr: t }), goc);
  }
}
// Cụm 3 (12/11): Công Trạng Quan (điểm Tín Sứ) + Cột Cờ (Chào/Hạ Cờ, Năng Động) — route /api/npc-cong-trang; backend/src/api/npccongtrang.js
function congTrangGoi(npc, body) { return Net.npcCongTrang(hero.slot | 0, { npc, ...body }); }
function tinSuMo(man, kq) {
  if (!hero) return;
  man = man || {};
  congTrangGoi("tin-su", { viec: "ds" }).then((j) => tinSuVe(man, j, kq)).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function tinSuLam(body, man) {
  congTrangGoi("tin-su", body).then((r) => { applyServer(r); if (GW) GW.refresh(true); tinSuMo(man, r.msg || "Xong"); })
    .catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); tinSuMo(man, e.loi || e.message); });
}
function tinSuVe(man, j, kq) {
  const Y = (t) => `<color=yellow>${t}<color>`;
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
  const dau = (kq ? kq + "<br><br>" : "") + `Hiện tại ngươi đang có ${Y(nf(j.tinSu) + " điểm Tín Sứ")}.<br>Ngươi muốn thực hiện giao dịch gì?`;
  const ket = [["Kết thúc", null]], goc = () => tinSuVe({}, j), mo = (m) => tinSuVe(m, j);
  if (!man.t) {
    const opts = j.hang.map((h) => [`Đổi ${h.ten} (${nf(h.gia)} điểm/cái)`, () => mo({ t: "mua", id: h.id })]);
    opts.push(["Đổi vật phẩm lấy điểm Tín Sứ", () => mo({ t: "vat" })], ["Ghép Bàn Cổ Thạch", () => mo({ t: "banco" })], ...ket);
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau, opts);
    return;
  }
  if (man.t === "mua") {
    const h = j.hang.find((x) => x.id === man.id);
    if (NPCD) NPCD.choose("msgsel", "InfoText", `Ngươi muốn đổi bao nhiêu ${h.ten} (giá ${nf(h.gia)} điểm/cái)? Đang có ${Y(nf(j.tinSu))} điểm.`, [
      [`Đổi 1 cái (${nf(h.gia)} điểm)`, () => tinSuLam({ viec: "mua", id: h.id, n: 1 }, { t: "mua", id: h.id })],
      [`Đổi 2 cái (${nf(h.gia * 2)} điểm)`, () => tinSuLam({ viec: "mua", id: h.id, n: 2 }, { t: "mua", id: h.id })],
      ["Quay lại", goc], ...ket]);
    return;
  }
  if (man.t === "vat") {
    const opts = Object.entries(j.nhan).filter(([k]) => (j.dem[k] || 0) > 0).map(([k, ten]) => [`Đổi ${j.dem[k]} ${ten} (+${nf(j.dem[k] * j.moi)} điểm)`, () => tinSuLam({ viec: "doi-vat", k }, { t: "vat" })]);
    if (NPCD) NPCD.choose("msgsel", "InfoText", `${dau}<br><br>Mỗi vật phẩm = ${Y(j.moi + " điểm")}. Ta chỉ nhận Võ Lâm Mật Tịch, Tẩy Tủy Kinh, Cống Nguyệt Phù Dung và Phụng Nguyệt Quả Dung.` + (opts.length ? "" : "<br>Hành trang chưa có vật phẩm nào ta nhận."), [...opts, ["Quay lại", goc], ...ket]);
    return;
  }
  if (man.t === "banco") {
    const b = j.banCo, nt = j.hang.find((x) => x.id === "nhatthach"), lh = j.hang.find((x) => x.id === "lienhoa");
    if (NPCD) NPCD.choose("msgsel", "InfoText", `Ghép ${Y(b.ten)} = ${b.nhatThach} ${nt.ten} + ${b.lienHoa} ${lh.ten}.<br>Ngươi đang có ${j.dem[nt.k] || 0} ${nt.ten} và ${j.dem[lh.k] || 0} ${lh.ten}.`, [
      ["Ghép 1 Bàn Cổ Thạch", () => tinSuLam({ viec: "ban-co" }, { t: "banco" })], ["Quay lại", goc], ...ket]);
  }
}

function cotCoMo(kq) {
  if (!hero) return;
  congTrangGoi("cot-co", { viec: "ds" }).then((j) => cotCoVe(j, kq)).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function cotCoHoi(r, truoc) {   // r.hoi = { cau, sau, dsp[4], n, tong, loai }
  const q = r.hoi, Y = (t) => `<color=yellow>${t}<color>`;
  const cau = `${q.cau} ${Y(".......")}${q.sau ? " " + q.sau : ""}`;
  const dau = (truoc || "") + `${Y("Nghi thức " + (q.loai === 2 ? "Hạ Cờ" : "Chào Cờ"))} - Câu ${q.n}/${q.tong}<br>Hãy chọn lời đúng điền vào chỗ trống:<br><br>${cau}<br><br><color=green>Sai 1 câu là thất bại, phải làm lại từ câu 1.<color>`;
  const opts = q.dsp.map((t, k) => [t, () => congTrangGoi("cot-co", { viec: "tra-loi", k }).then((x) => {
    if (x.sai) { if (NPCD) NPCD.choose("msgsel", "InfoText", `<color=red>${x.msg}<color>`, [["Làm lại từ đầu", () => cotCoBatDau(q.loai)], ["Kết thúc", null]]); return; }
    if (x.hoi) { cotCoHoi(x, "<color=green>Chính xác!<color> "); return; }
    applyServer(x); if (GW) GW.refresh(true); cotCoMo(x.msg);
  }).catch((e) => { P.hud.msg(e.loi || e.message || "Lỗi"); cotCoMo(e.loi || e.message); })]);
  opts.push(["Bỏ dở nghi thức", () => congTrangGoi("cot-co", { viec: "bo-do" }).then(() => cotCoMo()).catch(() => {})]);
  if (NPCD) NPCD.choose("msgsel", "InfoText", dau, opts);
}
function cotCoBatDau(loai) {
  congTrangGoi("cot-co", { viec: "bat-dau", loai }).then((r) => cotCoHoi(r)).catch((e) => { P.hud.msg(e.loi || e.message || "Không bắt đầu được"); cotCoMo(e.loi || e.message); });
}
function cotCoVe(j, kq) {
  const Y = (t) => `<color=yellow>${t}<color>`;
  const dau = (kq ? kq + "<br><br>" : "") + `Hoạt động mỗi ngày - Tích lũy Năng Động:<br>- Chào Cờ / Hạ Cờ: <color=green>+20 điểm<color> và ${Y("200.000 EXP")} mỗi lần<br>- Dã Tẩu (nộp 1 nhiệm vụ): <color=green>+1 điểm<color><br>- Sát Thủ (nộp 1 nhiệm vụ): <color=green>+2 điểm<color><br><br>`
    + `Số ngày đã công dồn hiện tại: <color=green>${j.tich} ngày<color>.<br>Tiến độ Năng Động hôm nay: <color=pink>${j.diem}/100 điểm<color>.<br>${Y("Chào Cờ")} trước 12h  |  ${Y("Hạ Cờ")} sau 18h`;
  if (NPCD) NPCD.choose("msgsel", "InfoText", dau, [
    ["Thực hiện Chào Cờ (Sáng)", () => cotCoBatDau(1)], ["Thực hiện Hạ Cờ (Tối)", () => cotCoBatDau(2)],
    ["Nhận quà Năng Động (50 điểm)", () => congTrangGoi("cot-co", { viec: "nhan-moc", moc: 50 }).then((r) => { applyServer(r); if (GW) GW.refresh(true); cotCoMo(r.msg); }).catch((e) => { P.hud.msg(e.loi || e.message); cotCoMo(e.loi || e.message); })],
    ["Nhận quà Năng Động (100 điểm)", () => congTrangGoi("cot-co", { viec: "nhan-moc", moc: 100 }).then((r) => { applyServer(r); if (GW) GW.refresh(true); cotCoMo(r.msg); }).catch((e) => { P.hud.msg(e.loi || e.message); cotCoMo(e.loi || e.message); })],
    ["Kết thúc", null]]);
}

// Cụm 3 (12/11): Bang hội người chơi + Công Thành Quan — routes /api/bang, /api/cong-thanh (backend/src/api/bang.js, congthanh.js)
function bangMo(man, kq) {
  if (!hero) return;
  man = man || {};
  Net.bang(hero.slot | 0, { viec: "ds" }).then((j) => bangVe(man, j, kq)).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function bangLam(body, man, kq) {
  return Net.bang(hero.slot | 0, body).then((r) => bangVe(man || {}, r, r.msg || kq)).catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); bangMo(man, e.loi || e.message); });
}
function bangVe(man, j, kq) {
  const Y = (t) => `<color=yellow>${t}<color>`;
  const goc = () => bangVe({}, j), mo = (m) => bangVe(m, j), ket = [["Kết thúc", null]];
  const b = j.bang, dau = (kq ? kq + "<br><br>" : "");
  const sims = [];   // trang "Bang Sims 200 Sims" do web tự chế đã bỏ: người hướng dẫn bang hội theo đúng server1 (npc-bang-hoi.mjs)
  if (!b) {
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "Toàn server chưa có bang hội người chơi. Người lập đầu tiên sẽ là bang chủ.", [
      ["Tạo bang hội miễn phí", () => GW.nhapChu({ tieuDe: "Tên bang hội (2-16 ký tự)", toiDa: 16 }).then((ten) => { if (ten) bangLam({ viec: "tao", ten }, {}); })],
      ...sims, ...ket]);
    return;
  }
  const la = b.toiLa, cd = b.chucDanh;
  if (man.t === "ds") return bangDanhSach(man, j, dau);
  if (la < 0) {
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau + `Bang hội người chơi: ${Y(b.ten)}. Bang chủ: ${b.chu}. Thành viên: ${b.soVien}.`, [
      ["Gia nhập bang người chơi", () => bangLam({ viec: "vao" }, {})], ["Xem danh sách thành viên", () => mo({ t: "ds" })], ...sims, ...ket]);
    return;
  }
  if (man.t === "vien") {
    const x = b.vien.find((v) => v.ten === man.ten);
    if (!x) return mo({ t: "ds" });
    const o = [];
    if (la === 4 && !x.toi) {
      for (let c = 0; c <= 3; c++) if (c !== x.chuc) o.push([`Đặt làm ${cd[c]}`, () => bangLam({ viec: "chuc", ten: x.ten, chuc: c }, { t: "ds" })]);
      o.push(["Nhường chức bang chủ", () => bangLam({ viec: "nhuong", ten: x.ten }, {})]);
    }
    if (la >= 3 && !x.toi && x.chuc < la) o.push(["Mời ra khỏi bang", () => bangLam({ viec: "duoi", ten: x.ten }, { t: "ds" })]);
    o.push(["Quay lại", () => mo({ t: "ds" })], ...ket);
    if (NPCD) NPCD.choose("msgsel", "InfoText", `${Y(x.ten)} (cấp ${x.lvl}) - ${cd[x.chuc]}`, o);
    return;
  }
  if (man.t === "giaitan") {
    if (NPCD) NPCD.choose("msgsel", "InfoText", `Giải tán bang ${Y(b.ten)}? Toàn bộ thành viên bị xoá khỏi bang, không hoàn tác được.`, [
      ["Xác nhận giải tán", () => bangLam({ viec: "giai-tan", xacNhan: true }, {})], ["Giữ bang", goc]]);
    return;
  }
  if (man.t === "phe") {
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "Chọn phe cho bang người chơi. Hai bang Sims sẽ nhận ngẫu nhiên hai phe còn lại.", [
      ["Chánh", () => bangLam({ viec: "phe", phe: 1 }, {})], ["Trung", () => bangLam({ viec: "phe", phe: 3 }, {})], ["Tà", () => bangLam({ viec: "phe", phe: 2 }, {})], ["Để sau", goc]]);
    return;
  }
  const o = [["Xem danh sách thành viên", () => mo({ t: "ds" })]];
  if (la === 4) o.push(["Đặt 5 chức danh", () => bangDatChucDanh(cd.slice(), 0)], ["Chọn phe Chánh / Trung / Tà", () => mo({ t: "phe" })], ["Giải tán bang hội", () => mo({ t: "giaitan" })]);
  else o.push(["Rời bang", () => bangLam({ viec: "roi" }, {})]);
  o.push(...sims, ...ket);
  if (NPCD) NPCD.choose("msgsel", "InfoText", dau + `Bang hội người chơi: ${Y(b.ten)}. Bang chủ: ${b.chu}. Thành viên: ${b.soVien}.<br>Chức vụ của ngươi: ${Y(cd[la])}.`, o);
}
function bangDanhSach(man, j, dau) {
  const b = j.bang, cd = b.chucDanh;
  const muc = b.vien.map((v) => [`${v.ten} (cấp ${v.lvl}) - ${cd[v.chuc]}`, () => bangVe({ t: "vien", ten: v.ten }, j)]);
  npcVangDs((dau || "") + `Danh sách thành viên bang ${b.ten} (${b.soVien}):`, muc, man.tr || 0, (t) => bangVe({ t: "ds", tr: t }, j), () => bangVe({}, j));
}
function bangDatChucDanh(ds, i) {
  if (i >= 5) { bangLam({ viec: "chuc-danh", ds }, {}); return; }
  GW.nhapChu({ tieuDe: `Nhập chức danh ${i + 1}/5 (hiện: ${ds[i]})`, toiDa: 16 }).then((t) => {
    if (t == null) return;
    ds[i] = t.trim() || ds[i];
    bangDatChucDanh(ds, i + 1);
  });
}

function congThanhMo(man, kq) {
  if (!hero) return;
  Net.congThanh(hero.slot | 0, { viec: "ds" }).then((j) => congThanhVe(man || {}, j, kq)).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function congThanhLam(body, man) {
  Net.congThanh(hero.slot | 0, body).then((r) => congThanhVe(man || {}, r, r.msg)).catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); congThanhMo(man, e.loi || e.message); });
}
function congThanhVe(man, j, kq) {
  const Y = (t) => `<color=yellow>${t}<color>`;
  const goc = () => congThanhVe({}, j), ket = [["Kết thúc", null]];
  const dau = (kq ? kq + "<br><br>" : "");
  const tran = j.tran ? `<br><br>Trận hiện tại: ${Y(j.tran.ten)} (phe ${j.tran.che}). ${j.tran.doi > 0 ? "Chờ " + Math.floor(j.tran.doi / 60) + " phút " + (j.tran.doi % 60) + " giây." : "Chiến trường chưa mở trên bản web."}` : "";
  if (man.t === "chu") {
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "Chủ thành và hạn giữ thành:<br>" + j.thanh.map((c) => `${c.ten}: ${c.chu}`).join("<br>") + tran, [["Quay lại", goc], ...ket]);
    return;
  }
  if (man.t === "bd") {
    const o = j.thanh.map((c) => [`${c.ten} (${c.chu}, phe ${c.phe})`, () => congThanhLam({ viec: "bao-danh", i: c.i }, {})]);
    if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "Chọn đúng một thành để báo danh. Thành của Sims: mình công." + (j.thanhVien ? "" : "<br><color=red>Ngươi chưa thuộc bang người chơi.<color>"), [...o, ["Để sau", goc]]);
    return;
  }
  if (NPCD) NPCD.choose("msgsel", "InfoText", dau + "Công Thành Quan: chọn chức năng." + tran, [
    ["Bang hội người chơi", () => bangMo()],
    ["Xem chủ thành", () => congThanhVe({ t: "chu" }, j)],
    ["Báo danh chọn một thành", () => congThanhVe({ t: "bd" }, j)],
    ["Báo danh Thất Thành Đại Chiến", () => congThanhVe({}, j, "Thất Thành Đại Chiến chưa mở trên bản web (bản PC có).")],
    ["Vào chiến trường công thành", () => congThanhLam({ viec: "vao" }, {})],
    ["Nhận thưởng công thành", () => congThanhLam({ viec: "thuong" }, {})],
    ...ket]);
}

// Cụm 4 (12/11): NPC sự kiện theo tháng — route /api/npc-su-kien (backend/src/api/npcsukien.js). Chỉ tháng 11 (Tửu Dược Sư) có chức năng; 9/10/12 trả lời đúng câu PC.
function suKienMo(npc, kq) {
  if (!hero) return;
  Net.npcSuKien(hero.slot | 0, { npc, viec: "ds" }).then((j) => suKienVe(npc, j, kq)).catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function suKienLam(npc, body, kq) {
  Net.npcSuKien(hero.slot | 0, { npc, ...body }).then((r) => { applyServer(r); if (GW) GW.refresh(true); suKienMo(npc, r.msg || "Xong"); })
    .catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); suKienMo(npc, e.loi || e.message); });
}
function suKienVe(npc, j, kq) {
  const Y = (t) => `<color=yellow>${t}<color>`;
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
  const dau = (kq ? kq + "<br><br>" : "");
  const ket = [["Thoát", null]];
  if (!j.mo) { if (NPCD) NPCD.choose("msgsel", "InfoText", j.dong, ket); return; }
  if (j.chuaCoWeb) { if (NPCD) NPCD.choose("msgsel", "InfoText", "Sự kiện tháng này đang diễn ra ở bản PC; bản web chưa có chức năng này.", ket); return; }
  const ten = (k) => ((ItemDB.item(k) || {}).n) || k;
  const hoiSo = (tieuDe, toiDa, lam) => GW.chonSo({ tieuDe, ten: "", toiDa: Math.max(1, Math.min(999, toiDa || 999)) }).then((n) => { if (n) lam(n); });
  const goc = () => suKienVe(npc, j, "");
  const co = (k) => (j.dem[k] || 0);
  const thaoDu = Math.min(...j.thao.map(co));
  const nauO = (id) => {
    const r = j.nau[id], gocN = co(r.goc);
    return [`Nấu ${r.ten} (Linh Chi Thảo + Nhân Sâm + Chỉ Huyết Thảo + ${ten(r.goc)})`, () => {
      const dich = Math.min(thaoDu, gocN);
      if (dich < 1) return suKienVe(npc, j, `Không đủ nguyên liệu. Cần mỗi lần: 1 ${ten(j.thao[0])}, 1 ${ten(j.thao[1])}, 1 ${ten(j.thao[2])}, 1 ${ten(r.goc)}.`);
      hoiSo(`Nấu ${r.ten}`, dich, (n) => suKienLam(npc, { viec: "nau", loai: id, n }));
    }];
  };
  const muaO = (id) => {
    const h = j.mua[id];
    return [`Mua ${h.ten} (${h.tien === "gold" ? nf(h.gia / 10000) + " vạn lượng" : h.gia + " Tiền Đồng"}/cái)`, () => {
      const co1 = h.tien === "gold" ? Math.floor(j.gold / h.gia) : Math.floor(j.xu / h.gia);
      if (co1 < 1) return suKienVe(npc, j, h.tien === "gold" ? `Không đủ ${nf(h.gia / 10000)} vạn lượng!` : `Không đủ ${h.gia} Tiền Đồng!`);
      hoiSo(`Mua ${h.ten}`, co1, (n) => suKienLam(npc, { viec: "mua", id, n }));
    }];
  };
  if (NPCD) NPCD.choose("msgsel", "InfoText", dau + `${Y(j.ten + ":")}<br>Nhà giáo là người dẫn lối. Để báo đáp ân sư, bạn có muốn mua dược liệu hoặc nấu rượu quý không?<br>`
    + `Đang có: ${Y(ten(j.thao[0]))} ${co(j.thao[0])}, ${Y(ten(j.thao[1]))} ${co(j.thao[1])}, ${Y(ten(j.thao[2]))} ${co(j.thao[2])}; ${ten("ms:9201")} ${co("ms:9201")}, ${ten("ms:9202")} ${co("ms:9202")}.`,
    [muaO("hlc"), muaO("hc"), nauO("utlt"), nauO("uhct"), ...ket]);
}

const NV_TRANG = 8;
function npcVangMo(npc, man) {
  if (!hero) return;
  man = man || {};
  Net.npcVang(hero.slot | 0, { npc, viec: "ds" }).then((j) => npcVangVe(npc, man, j))
    .catch((e) => P.hud.msg(e.loi || e.message || "Không mở được"));
}
function npcVangLam(npc, body, man) {
  Net.npcVang(hero.slot | 0, { npc, ...body }).then((j) => {
    applyServer(j);
    if (GW) GW.refresh(true);
    P.hud.msg(j.msg || "Xong");
    npcVangMo(npc, man);
  }).catch((e) => { P.hud.msg(e.loi || e.message || "Không thực hiện được"); npcVangMo(npc, man); });
}
// danh sách nhiều mục chia trang: mục = [nhãn, hàm]; trang trước / sau + Quay lại
function npcVangDs(head, muc, trang, doiTrang, quayLai) {
  const opts = muc.slice(trang * NV_TRANG, (trang + 1) * NV_TRANG);
  if (trang > 0) opts.push(["Trang trước", () => doiTrang(trang - 1)]);
  if ((trang + 1) * NV_TRANG < muc.length) opts.push(["Trang sau", () => doiTrang(trang + 1)]);
  opts.push(["Quay lại", quayLai], ["Kết thúc", null]);
  if (NPCD) NPCD.choose("msgsel", "InfoText", head, opts);
}
function npcVangVe(npc, man, j) {
  const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
  const mo = (m) => npcVangMo(npc, m);
  const Y = (s) => `<color=yellow>${s}<color>`;
  if (npc === "tien-dong") {
    const bo = (j.bo || []).find((b) => b.i === man.bo);
    const head = `<b>${j.ten}</b><br>Tiền Đồng: ${Y(nf(j.xu))}`;
    if (!bo) {
      NPCD.choose("msgsel", "InfoText", head, [...(j.bo || []).map((b) => [b.ten, () => mo({ bo: b.i })]), ["Kết thúc", null]]);
    } else {
      const opts = bo.mon.map((m) => [`${m.ten} (${nf(bo.gia)} Tiền Đồng)`, () => npcVangLam(npc, { viec: "mua", bo: bo.i, id: m.id }, man)]);
      opts.push([`Mua cả bộ (${nf(bo.gia * bo.mon.length)} Tiền Đồng)`, () => npcVangLam(npc, { viec: "mua", bo: bo.i, caBo: true }, man)]);
      npcVangDs(head, opts, man.trang || 0, (trang) => mo({ ...man, trang }), () => mo({}));
    }
    return;
  }
  if (npc === "vo-danh") {
    const opts = (j.hang || []).map((x) => [`Mua ${x.ten} (${nf(x.diem)} điểm)`, () => npcVangLam(npc, { viec: "mua", id: x.id }, man)]);
    if (j.loa > 0) opts.push([`Đổi ${j.loa} Loa Truyền Tin lấy Vô Danh Ký Thạch`, () => npcVangLam(npc, { viec: "loa" }, man)]);
    opts.push(["Kết thúc", null]);
    NPCD.choose("msgsel", "InfoText", `<b>${j.ten}</b><br>Điểm Vinh Dự của ngươi: ${Y(nf(j.vinhDu) + " điểm")}`, opts);
    return;
  }
  if (npc === "vo-song") {
    const c1 = j.chiPhi.nangCanKhon, c2 = j.chiPhi.nangVoSong, d = j.dem;
    const opts = [];
    (j.vodanh || []).forEach((x) => opts.push([`Nâng ${x.ten} lên Càn Khôn (${c1.lienHoa} Liên Hoa + ${c1.nhatThach} Nhất Thạch + ${nf(c1.tien)} lượng)`, () => npcVangLam(npc, { viec: "nang", buoc: "cankhon", u: x.u }, man)]));
    (j.cankhon || []).forEach((x) => opts.push([`Nâng ${x.ten} lên Vô Song (${c2.banCo} Bàn Cổ Thạch + ${nf(c2.tien)} lượng)`, () => npcVangLam(npc, { viec: "nang", buoc: "vosong", u: x.u }, man)]));
    opts.push(["Kết thúc", null]);
    NPCD.choose("msgsel", "InfoText", `<b>${j.ten}</b><br>Lượng: ${Y(nf(j.gold))} · Liên Hoa ${Y(d.lienHoa)} · Nhất Thạch ${Y(d.nhatThach)} · Bàn Cổ ${Y(d.banCo)}${(j.vodanh || []).length + (j.cankhon || []).length ? "" : "<br>Chưa có trang bị Vô Danh / Càn Khôn."}`, opts);
    return;
  }
  // truyen-thuyet
  const cp = j.chiPhi, tv = j.tenVat, d = j.dem;
  const dau = `<b>${j.ten}</b><br>Mảnh HK ${Y(d.manh)} · Huyền Tinh 10 ${Y(d.ht10)} · Ký Thạch ${Y(d.ktThach)}`;
  const goc = () => mo({});
  if (!man.t) {
    NPCD.choose("msgsel", "InfoText", dau, [
      ["Chế tạo Hoàng Kim Môn Phái (hệ mới)", () => mo({ t: "che", b: "bo", tr: 0 })],
      ["Chế tạo trang bị Vô Danh", () => mo({ t: "nang", b: "phai", tr: 0 })],
      ["Kết thúc", null]]);
    return;
  }
  if (man.t === "che") {
    if (man.b === "bo") {
      return npcVangDs(`${dau}<br>Chọn bộ Hoàng Kim Môn Phái muốn chế tạo:`, j.hkmp.map((s) => [s.ten, () => mo({ t: "che", b: "mon", bo: s.i })]), man.tr || 0, (t) => mo({ t: "che", b: "bo", tr: t }), goc);
    }
    const s = j.hkmp[man.bo];
    if (man.b === "mon") {
      const opts = s.mon.map((m) => [m.ten, () => mo({ t: "che", b: "xn", bo: man.bo, id: m.id, ten: m.ten })]);
      opts.push(["Quay lại", () => mo({ t: "che", b: "bo", tr: 0 })], ["Kết thúc", null]);
      return NPCD.choose("msgsel", "InfoText", `${dau}<br>Bộ ${Y(s.ten)} — chọn món:`, opts);
    }
    return NPCD.choose("msgsel", "InfoText", `${dau}<br>Chế tạo ${Y(man.ten)} cần ${Y(cp.cheHKMP.manh + " " + tv.manh)} và ${Y(cp.cheHKMP.ht10 + " " + tv.ht10)}.`, [
      ["Chế tạo", () => npcVangLam(npc, { viec: "che", id: man.id }, { t: "che", b: "mon", bo: man.bo })],
      ["Quay lại", () => mo({ t: "che", b: "mon", bo: man.bo })], ["Kết thúc", null]]);
  }
  // nang: Vô Danh
  if (man.b === "phai") {
    return npcVangDs(`${dau}<br>Chọn môn phái muốn nâng cấp trang bị Vô Danh:`, j.vodanh.map((p) => [p.ten, () => mo({ t: "nang", b: "nhanh", p: p.i })]), man.tr || 0, (t) => mo({ t: "nang", b: "phai", tr: t }), goc);
  }
  const p = j.vodanh[man.p];
  if (man.b === "nhanh") {
    const opts = p.nhanh.map((n, i) => [n.ten, () => mo({ t: "nang", b: "mon", p: man.p, n: i })]);
    opts.push(["Quay lại", () => mo({ t: "nang", b: "phai", tr: 0 })], ["Kết thúc", null]);
    return NPCD.choose("msgsel", "InfoText", `${dau}<br>${Y(p.ten)} — chọn hệ phái nghiên cứu:`, opts);
  }
  const nh = p.nhanh[man.n];
  if (man.b === "mon") {
    const opts = nh.mon.map((m) => [m.ten, () => mo({ t: "nang", b: "xn", p: man.p, n: man.n, id: m.id, ten: m.ten })]);
    opts.push(["Quay lại", () => mo({ t: "nang", b: "nhanh", p: man.p })], ["Kết thúc", null]);
    return NPCD.choose("msgsel", "InfoText", `${dau}<br>${Y(p.ten + " — " + nh.ten)} — chọn trang bị Vô Danh:`, opts);
  }
  // xác nhận + chọn phôi
  const c2 = cp.nangVoDanh, phoi = j.hkmpTrongTui || [];
  const opts = phoi.map((x) => [`Dùng ${x.ten} làm phôi`, () => npcVangLam(npc, { viec: "nang", id: man.id, u: x.u }, { t: "nang", b: "mon", p: man.p, n: man.n })]);
  opts.push(["Quay lại", () => mo({ t: "nang", b: "mon", p: man.p, n: man.n })], ["Kết thúc", null]);
  NPCD.choose("msgsel", "InfoText", `${dau}<br>Nâng cấp ${Y(man.ten)} cần: 1 trang bị Hoàng Kim Môn Phái (hệ mới) bất kỳ làm phôi, ${Y(c2.manh + " " + tv.manh)} và ${Y(c2.ktThach + " " + tv.ktThach)}.${phoi.length ? "" : "<br>Trong hành trang chưa có trang bị Hoàng Kim Môn Phái (hệ mới)."}`, opts);
}

// Thưởng thăng cấp (anh 02/11 — may-chu/thuong-cap.js): như Online nhận thưởng — say / talk (các trang mục, xong quay lại khung) / tin
// Thần Hành Phù (ms:1266): menu như Xa phu nhưng đi bằng vật phẩm — travel kind "than-hanh"; không tiêu hao.
// thanHanh chỉ đặt trong lúc gọi hàm đi (xeThanh / xeToi) để dichTh đổi gói; Xa phu thật không bị ảnh hưởng.
let thanHanh = null;
const dichTh = (a) => (thanHanh ? { ...a, kind: "than-hanh", viec: a.kind === "farm" ? "luyen" : "thanh", u: thanHanh.u, c: undefined } : a);
function thanHanhMo(b) {
  if (!hero || !NPCD || !b) return;
  if ((hero.lvl || 1) < 5) return P.hud.msg("Cần đạt cấp 5 trở lên mới dùng được Thần Hành Phù");
  const chay = (fn) => () => { thanHanh = { u: b.u }; try { return fn(); } finally { thanHanh = null; } };
  const mo = (f) => NPCD.choose("msgsel", "InfoText", richText(f.text, hero.name), (f.opts || []).map(([nhan, x]) => [nhan, typeof x === "function" ? chay(x) : x ? () => mo(xaPhuFn(x)) : null]));
  const loi = (e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); };
  NPCD.choose("msgsel", "InfoText", "Thần Hành Phù có thể đặt điểm hồi sinh, và cũng có thể đi đến nơi thành thị trấn nào đó.", [
    ["Đưa đại hiệp đến thành thị thôn trấn chỉ định", () => mo(xaPhuFn("StationFun"))],
    ["Đi đến bản đồ luyện công", () => mo(xaPhuFn("KhuLuyenCong"))],
    ["Thiết đặt điểm hồi sinh, lần sau nếu đại hiệp sử dụng thổ địa phù sẽ đến nơi này", () => Net.thanHanh(hero.slot | 0, { u: b.u }).then((j) => { applyServer(j); if (j.msg) P.hud.msg(j.msg); }).catch(loi)],
    ["Rời khỏi", null]]);
}
// Túi hỗ trợ tân thủ: máy chủ trả các loại vũ khí hợp môn phái -> người chơi chọn một -> nhận (một lần/nhân vật)
function tanThu2() {
  if (!hero) return;
  Net.tanThu(hero.slot | 0, { viec: "nhan2" }).then((r) => { applyServer(r); P.hud.msg(r.msg); if (GW) GW.refresh(true); }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}
function tanThuMo() {
  if (!hero) return;
  const loi = (e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); };
  Net.tanThu(hero.slot | 0, { viec: "mo" }).then((j) => {
    if (j.da2) return P.hud.msg("Đại hiệp đã nhận đủ túi hỗ trợ tân thủ (kể cả Tân Thủ Đan và Thần Hành Phù)");
    // Túi cũ (da) nhưng chưa có Tân Thủ Đan/Thần Hành Phù: nhận bù MỘT lần bằng viec "nhan2".
    if (j.da) return NPCD && NPCD.choose("msgsel", "InfoText", "Ngươi đã nhận vũ khí và Tiên Thảo Lộ. Nhận bù thêm Tân Thủ Đan và Thần Hành Phù (một lần):", [["Nhận bù", () => Net.tanThu(hero.slot | 0, { viec: "nhan2" }).then((r) => { applyServer(r); P.hud.msg(r.msg); if (GW) GW.refresh(true); }).catch(loi)], ["Để sau", null]]);
    if (!NPCD) return;
    NPCD.choose("msgsel", "InfoText", "Chọn loại vũ khí cấp 1 (6 dòng xanh) cùng 4 Tiên Thảo Lộ:",
      [...j.vuKhi.map((v) => [v.ten, () => Net.tanThu(hero.slot | 0, { viec: "nhan", vk: v.id }).then((r) => { applyServer(r); P.hud.msg(r.msg); if (GW) GW.refresh(true); }).catch(loi)]), ["Để sau", null]]);
  }).catch(loi);
}
function thuongCap(b) {  if (!hero) return;
  Net.thuongCap(hero.slot | 0, b).then((j) => {
    applyServer(j);
    for (const t of j.tin || []) P.hud.msg(t.replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW) GW.refresh(true);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name), j.say.opts.map(([nhan, viec]) => [nhan, viec ? () => thuongCap({ viec }) : null]));
    if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name)), 0, () => thuongCap({ viec: "mo" }));
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}

function thuongOnline(b) {
  if (!hero) return;
  Net.thuongOnline(hero.slot | 0, b).then((j) => {
    applyServer(j);
    for (const t of j.tin || []) P.hud.msg(t.replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW) GW.refresh(true);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name), j.say.opts.map(([nhan, viec]) => [nhan, viec ? () => thuongOnline({ viec }) : null]));
    if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name)), 0, () => thuongOnline({ viec: "mo" }));
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}

const gioPhut = (s) => { const g = Math.floor(s / 3600), p = Math.floor((s % 3600) / 60); return g ? `${g} giờ${p ? ` ${p} phút` : ""}` : `${p} phút`; };


function baoUyThac(k) {
  if (k.baiId != null && !k.bai) { const z = P.maps.zones.find((x) => x.id === k.baiId); k.bai = z ? z.n : "bãi " + k.baiId; } // máy chủ chỉ gửi mã bãi
  if (k.giay) k.giu = k.giu || [];
  const Y = (t) => `<color=Yellow>${t}<color>`, L = [], tien = fmtMoney(k.tien + k.banTien);
  L.push(`Trợ Thủ ủy thác ${Y(gioPhut(k.giay))} ở ${Y(k.bai)}${k.vang - k.giay >= 60 ? ` (vắng ${gioPhut(k.vang)})` : ""}.`);
  if (k.quaCap) L.push("Quái bãi này cao hơn cấp nhân vật quá nhiều — hãy cày bãi phù hợp cấp trước.");
  else if (k.hetKill) L.push("Hôm nay đã hết hạn mức quái ủy thác — 0 giờ ngày mai tính lại.");
  else if (k.khongDo) L.push("Bãi này chưa đo tốc độ của bạn — hãy tự đánh ở bãi một lúc (Space) rồi mới ủy thác được.");
  else if (!k.giay) L.push(k.thieuBch ? `Hôm nay đã hết ${(luat().uyThac || {}).gioMienPhi || 2} giờ ủy thác miễn phí — thêm giờ bằng Bạch Câu Hoàn Đặc Biệt (Kỳ Trân Các, +${(luat().uyThac || {}).gioMoiBch || 4} giờ một viên).` : `Hôm nay đã dùng hết ${luat().uyThac ? luat().uyThac.gioNgay : 6} giờ ủy thác — 0 giờ ngày mai tính lại.`);
  else {
    const dacBiet = [k.ta ? `${fmtN(k.ta)} tinh anh` : "", k.trum ? `${fmtN(k.trum)} thủ lĩnh` : ""].filter(Boolean).join(", ");
    L.push(`Giết ${Y(fmtN(k.quai))} quái${dacBiet ? ` (${dacBiet})` : ""} — ${fmtN(k.toc)}/giờ — ${Math.round(k.tiLe * 100)} %`);
    L.push(`Kinh nghiệm ${Y("+" + fmtN(k.kn))}${k.len ? ` — lên ${k.len} cấp` : ""}`);
    L.push(`Ngân lượng ${Y("+" + tien)}${k.ban + k.day ? ` (bán ${fmtN(k.ban + k.day)} món)` : ""}`);
    const D = k.giuD || k.giu.reduce((o, x) => ((o[x.d] = (o[x.d] || 0) + 1), o), {});
    const nhom = Object.entries(D).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${+d ? d + " dùng" : "trắng"}: ${n}`).join(" · ");
    L.push(k.giuN ? `Giữ lại ${Y(k.giuN + " món")} — ${nhom}` : "Không giữ lại món nào");
  }
  L.push(`Hôm nay còn ${gioPhut(k.conGiay)} ủy thác — Bạch Câu Hoàn còn ${gioPhut(k.bch || 0)}${k.thieuBch && k.giay ? " (hết giữa chừng)" : ""}.`);
  P.hud.msg(`Ủy thác ${gioPhut(k.giay)} — ${k.bai}: +${fmtN(k.kn)} kinh nghiệm, +${tien}`);
  if (k.conTiep) P.hud.msg("Ủy thác còn phần dư — nhịp sau chốt tiếp.");
  const DB = Object.entries(k.dacBiet || {}); 
  if (DB.length) P.hud.msg(`Ủy thác nhặt được: ${DB.map(([n, c]) => `${c} ${n}`).join(", ")}`);
  if (k.giuN) P.hud.msg(`Đồ ủy thác giữ lại: ${k.giu.map((x) => `${x.n}${x.d ? ` (${x.d} dùng)` : ""}`).join(", ")}${k.giuN > k.giu.length ? ` — (${k.giuN} món)` : ""}`);
  if (k.ban + k.day || k.bo) P.hud.msg(`Ủy thác: bán ${fmtN(k.ban + k.day)} món được ${fmtMoney(k.banTien)}${k.day ? ` (${k.day} món vì túi đầy)` : ""}${k.bo ? ` — bỏ qua ${fmtN(k.bo)} món (bị lọc nhặt)` : ""}`);
  if (NPCD) NPCD.choose("msgsel", "InfoText", richText(L.join("<enter>"), hero.name), [["Đồng", null]]);
}







const laThuyen = (z) => !!z && z.kind === "thuyền";
const laAi = (z) => !!z && z.kind === "ải"; 
const laDao = (z) => !!z && z.kind === "đảo"; 
const laTk = (z) => laZoneTk(z); 
const vaoDuoc = (z) => Net.server ? true : (laTk(z) ? false : laVd(z) ? !!(hero.vd && hero.vd.dang && !hero.vd.dang.ket) : laAi(z) ? !!(hero.va && hero.va.dang && P.maps.zones.some((x) => x.id === z.id && x.cap === hero.va.dang.cap)) : laPh(z)||z.chiThuyen||laThuyen(z) ? hero.viTri?.z===z.id&&Number.isFinite(hero.viTri.x)&&Number.isFinite(hero.viTri.y) : true);
const camPhu = () => !!(hero.pld && (hero.pld.bac || hero.pld.chuyen)) || (!!world && (laThuyen(world.zone) || !!world.zone.chiThuyen || laAi(world.zone) || laVd(world.zone) || laDao(world.zone) || laTk(world.zone))); 

function diemVao(z) {
  if (laAi(z)) return P.vuotAi ? P.vuotAi.vao : null;
  if (laDao(z)) return P.tayTuy ? P.tayTuy.vao : null;
  const D = P.pld; if (!D) return null;
  if (z.id === D.nam) return D.vao;
  if (z.id === D.bac) return D.doBo[(((hero.pld && hero.pld.ben) || 1) - 1) % D.doBo.length];
  if (laThuyen(z)) return D.thuyen[Math.floor(Math.random() * D.thuyen.length)] || null;
  return null;
}

const DIEM = new Map();
function diemQuai(zone) {
  if (TOWN_KINDS.has(zone.kind)) {
    const nativeTown = zone.kind === "thôn" && P.maplist?.maps?.[zone.id]?.nativeSpawns?.townMobs;
    zone.m = nativeTown?.length ? [...nativeTown] : []; zone.boss = null;
    if (!zone.m.length) { DIEM.delete(zone.id); return null; }
  }
  if (DIEM.has(zone.id)) return DIEM.get(zone.id);
  const m = P.maps.maps[zone.map], c = m && m.tiles && m.client, L = c && P.mapNpcs && P.mapNpcs.maps[c.id], s = P.maps.scale;
  // Bãi luyện chưa khai danh sách quái: lấy mẫu từ dữ liệu đặt quái của bản đồ,
  // nếu không bãi sẽ không sinh quái nào (world.js chỉ sinh khi zone.m có phần tử).
  if (L && L.mobs && L.mobs.length && (!zone.m || !zone.m.length)) zone.m = [...new Set(L.mobs.map((q) => q[0]))];
  const ids = new Set([...(zone.m || []), zone.boss]);
  let out = L && L.mobs ? L.mobs.filter((q) => ids.has(q[0])).map(([, x, y]) => [(x - c.region[0] * 512) * s, ((y - c.region[1] * 1024) / 2) * s]) : null;
  // Bãi chưa có dữ liệu điểm đặt quái (mapnpcs chỉ có một số bản đồ — Ba Lăng, một số bãi luyện):
  // sinh vòng điểm quanh chỗ vào bãi để bãi vẫn có quái thay vì trống hoàn toàn.
  if ((!out || !out.length) && (zone.m || []).length) {
    const at = diemVao(zone) || (Array.isArray(zone.at) ? zone.at : null);
    if (at) {
      out = [];
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2, r = 120 + (i % 6) * 80;
        out.push([at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r * 0.6]);
      }
    }
  }
  DIEM.set(zone.id, out && out.length ? out : null);
  return DIEM.get(zone.id);
}
let pldLich = null; 
let pldTrip=null;
const datLich = (L) => { pldLich = { ...L, lech: L.gio - Date.now() };if(Object.hasOwn(L,'trip'))pldTrip=L.trip; };
function pld(b) {
  if (!hero) return;
  const h=hero,w=world,mutation=['di','ve','cap','huy','chet','recover'].includes(b.viec);
  if(!Net.server&&mutation){
    if(travelBusy||zoneLoad)return;
    const trip=Object.hasOwn(b,'trip')?b.trip:(hero.pld?(pldTrip??hero.pld.id??null):null);
    if(hero.pld&&trip==null)return pld({viec:'mo'});
    return travelAction({kind:'ferry',viec:b.viec,...(b.ben!=null?{ben:b.ben}:{}),trip}).catch(error=>{if(error.ma!=='het-phien')P.hud.msg(error.message);});
  }
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  return Net.pld(h.slot|0,b,{signal:controller.signal}).then(j=>{if(hero===h&&world===w)return xuLyPld(j);}).catch(error=>{if(hero===h&&world===w&&error.ma!=='het-phien')P.hud.msg(error.message);}).finally(()=>clearTimeout(timer));
}

function xuLyPld(j,fromTravel=false) {
  if(!fromTravel&&applyServer(j)===false)return j;
  if(Object.hasOwn(j,'trip'))pldTrip=j.trip;
  if (j.lich) datLich(j.lich);
  if(j.recover){
    const h=hero,w=world,restore=()=>{if(hero===h&&world===w)pld({viec:j.recover.viec,trip:j.recover.trip});};
    if(zoneLoad)zoneLoad.then(restore,()=>{});else queueMicrotask(restore);
    return j;
  }
  for (const t of j.tin || []) P.hud.msg(t);
  if (GW) GW.refresh(true);
  if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText([...(j.talk||[]),j.say.text].join('\n'), hero.name, "Thuyền phu"), j.say.opts.map(([nhan, viec, ben]) => [nhan, viec ? () => pld({ viec, ben, trip: j.trip }) : null]));
  if (j.talk?.length && !j.say && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, "Thuyền phu")), 0, null);
  if (j.giao && GW) GW.giaoDo(j.giao).then((ds) => { if (ds) pld({ viec: j.giao.viec, ben: j.giao.ben, u: ds }); });
  if (j.di&&!fromTravel) diPld(j.di);
  return j;
}


function diPld(di) {
  const z = P.maps.zones.find((x) => x.id === di.z);

  if (!z) { P.hud.canh("Trình duyệt chưa có bản đồ này — tải lại trang (F5) rồi nói chuyện lại với NPC"); return; }
  if (NPCD) NPCD.close();
  const at = Array.isArray(di.at) ? di.at : null, di1 = () => gotoZone(z, di.hoiSinh ? { revive: true, at } : { ...(at ? { at } : {}), ...(di.chung ? { chung: true } : {}) }).catch(fail); 
  if (zoneLoad) zoneLoad.catch(() => {}).finally(di1); else di1();
}

function pldTick() {
  const w = world; if (!w || !laThuyen(w.zone) || !pldLich || zoneLoad) { if (P.hud && P.hud.thuyenOn && !(w && (laAi(w.zone) || laVd(w.zone)))) P.hud.setThuyen(null); return; }
  const L = pldLich, t = (Date.now() + L.lech - L.chuyen) / 60000, phut = Math.floor(t), S = w._pld || (w._pld = { bao: new Set(), chay: false, ra: 0, cap: 0 });
  const bao = (k, txt) => { if (!S.bao.has(k)) { S.bao.add(k); P.hud.msg(txt); } };
  if (performance.now() - (S.hoi || (S.hoi = performance.now())) > 30000) { S.hoi = performance.now(); pld({ viec: "lich" }); } 
  const dot = L.dotThuyTac || [L.baoDanh], ra = L.dauLinh.filter((m) => t >= m).length, keDl = L.dauLinh.find((m) => t < m), keDot = dot.find((m) => t < m);

  const mmss = (m) => { const s = Math.max(0, Math.ceil(m * 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  P.hud.setThuyen(t < L.baoDanh ? `Thuyền rời bến sau ${mmss(L.baoDanh - t)}` : [`Đến bờ Bắc sau ${mmss(L.capBo - t)}`,
    keDl != null ? `Đầu lĩnh ${ra + 1}/${L.dauLinh.length} sau ${mmss(keDl - t)}` : `Đầu lĩnh — ra đủ ${L.dauLinh.length}`,
    keDot != null ? `Thủy tặc đợt ${dot.length - dot.filter((m) => m > t).length + 1}/${dot.length} sau ${mmss(keDot - t)}` : `Thủy tặc — ra đủ ${dot.length} đợt`].join("  ·  "));
  if (t < L.baoDanh) { if (phut > 0 && phut % 3 === 0) bao("r" + phut, `còn ${L.baoDanh - phut} phút rời bến`); return; } 
  if (!S.chay) { S.chay = true; S.dot = 0; P.hud.msg("Thuyền đi rồi! 30 phút sau sẽ đến bờ Bắc Phong Lăng Độ."); }

  const dotDen = dot.filter((m) => t >= m).length;
  while ((S.dot | 0) < dotDen) {
    S.dot = (S.dot | 0) + 1;
    const song = w.mobs.filter((m) => m.alive && !m.boss).length, con = Math.max(0, Math.min(L.thuyTac, (L.songToiDa || 45) - song));
    for (let i = 0; i < con; i++) w.spawnMob(false, 150);
    if (S.dot > 1) P.hud.msg(`Thủy tặc lại kéo lên thuyền (đợt ${S.dot}/${dot.length})!`);
  }
  if (keDl != null && keDl - t <= 1) bao("dl" + keDl, "Thủy tặc đầu lĩnh sắp xuất hiện (1 phút nữa)!");
  if (phut < L.capBo && (phut % 5 === 0 || phut === L.capBo - 1)) bao("c" + phut, `còn ${L.capBo - phut} phút sẽ đến bờ Bắc Phong Lăng Độ`);
  const daHa = (hero.pld && hero.pld.dl) | 0;
  while (S.ra < ra) { S.ra++; if (S.ra > daHa && w.spawnMob(true, 150)) P.hud.msg("Thủy tặc đầu lĩnh đã xuất hiện."); }
  if (t >= L.capBo && performance.now() - S.cap > 5000) { S.cap = performance.now(); pld({ viec: "cap" }); } 
}





const laPh = (z) => !!z && z.kind === "chiến" && !laTk(z); 
const PH_THANH = 37; 
const phO = () => !!(hero && hero.auto && hero.auto.ph && hero.auto.ph.o);
const phHoiSinh = () => { const L = (P.phongHoa && P.phongHoa.hoiSinh) || []; return L.length ? L[Math.floor(Math.random() * L.length)] : null; };
function phNpcs() {
  const D = P.phongHoa; if (!D) return [];
  return [...D.quanNhu.map(([x, y]) => ({ name: "Quân Nhu quan", type: "enemy005", role: "talk", ph: "qn", x, y })),
    ...D.ruong.map(([x, y]) => ({ name: "Rương chứa đồ", type: "passerby198", role: "talk", viec: "ruong", x, y })),
    { name: "Xa phu", type: "passerby040_4", role: "talk", ph: "xp", x: D.xaPhu[0], y: D.xaPhu[1] }];
}

function phVeThanh() {
  const V = P.phongHoa && P.phongHoa.veThanh, z = V && P.maps.zones.find((x) => x.id === V.zone); if (!z) return;
  if (world && world.auto) thanh = { buoc: "di", t0: performance.now(), why: "rời Phong Hỏa Liên Thành" };
  gotoZone(z, { at: V.at });
}
function phNpc(n) {
  if (!NPCD) return;
  if (n.ph === "qn") return NPCD.choose("msgsel", "InfoText", richText("Quân nhu quan thủ thành: Chỗ ta có nhiều loại dược phẩm quý, những vật phẩm sử dụng chiến trường. Ngươi muốn mua thứ gì?", hero.name, n.name),
    [["Mua dược phẩm", () => GW && GW.openShop(39)], ["Hủy bỏ", null]]);
  if (n.ph === "xp") return NPCD.choose("msgsel", "InfoText", richText("Xa phu: Chiến tranh đang kịch liệt! Sớm biết ta đã báo danh đi tiền phương rồi! Đúng rồi! Ngươi có chuyện gì vậy?", hero.name, n.name),
    [["Ta có chuyện quan trọng báo với Tướng quân! Xin mời ông ta về hậu doanh!", () => { P.audio.ui("click"); phVeThanh(); }], ["Không có chi! Ta chỉ đến đây chơi.", null]]);
}
function phongHoaVe(n) {
  if (!hero) return;
  Net.phongHoa(hero.slot | 0, { viec: "mo" }).then((j) => {
    applyServer(j);
    const l = j.l || {}, ten = n.name, chuyen = () => { if (!NPCD.open(n)) P.hud.msg(`${ten}: hội thoại chưa làm`); };
    if (!l.mo || !NPCD) return chuyen();
    NPCD.choose("msgsel", "InfoText", richText(`${ten}: Tuy không phải là người trong giang hồ, nhưng hàng ngày ta thấy các ngươi qua lại rất nhiều lần. Không phải khoác lác về hoàn cảnh các ngươi ta hiểu rất rõ.`, hero.name, ten),
      [["Tham gia chiến dịch thủ thành", () => phMuonDi(ten, j)], ["Tên gẫu", chuyen], ["Rời khỏi", null]]);
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}
function phMuonDi(ten, j) {
  const l = j.l || {}, con = Math.max(1, Math.round(((l.het || 0) - (l.kc || 0)) / 60000)), gio = con % 60 ? `${con} phút` : `${con / 60} tiếng`;
  if ((hero.lvl | 0) < (l.cap | 0)) return NPCD.talk([richText(`${ten}: Đẳng cấp chưa đủ ${l.cap} cấp đầu, chưa tham gia được chiến dịch thủ thành`, hero.name, ten)], 0, null);
  if (j.daNop) return phVao();
  NPCD.choose("msgsel", "InfoText", richText(`${ten}: Ngươi muốn đi giữ thành ư? Muốn lắm ư? Đi! Ngươi vĩ đại thật đấy! Nhưng nghe đâu tình huống cấp bách lắm thì phải! Trong thành chỉ còn thủ được ${gio} nữa thôi, nếu không kích lui được quân địch thì thất thủ rồi! Còn muốn tham gia chỉ có tướng quân mới quyết định được, ta có thể dẫn ngươi qua đó.`, hero.name, ten),
    [["Ta biết rồi! Mau dẫn ta qua đó đi!", () => phTuongQuan(j)], ["Để ta chuẩn bị đã!", null]]);
}
function phTuongQuan(j) {
  const ten = "Tướng quân thủ thành";
  NPCD.choose("msgsel", "InfoText", richText(`${ten}: Ư! Ngươi muốn giúp chúng ta chống lại kẻ địch? Đi chứ! Mấy tên này không giống binh sĩ tầm thường, bọn chúng võ nghệ cao cường, cưỡi ngựa rất tài, lại còn biết phóng ám khí.`, hero.name, ten),
    [["Tướng quân! Ông không sao chứ?", () => NPCD.choose("msgsel", "InfoText", richText(`${ten}: Được rồi! Không cần nói nhiều, nói chung ta cảm thấy lai lịch của bọn họ rất khả nghi. Số người tham gia thủ thành là <color=yellow>${j.soNguoi | 0}<color> người. Trước tiên phải nộp ${j.phiTxt || "lệ phí"} lệ phí báo danh, chuẩn bị sẵn sàng chưa?`, hero.name, ten),
      [["Đúng vậy!", phVao], ["Để ta chuẩn bị đã!", null]])]]);
}
function phVao() {
  Net.phongHoa(hero.slot | 0, { viec: "vao" }).then((j) => {
    applyServer(j);
    if (j.msg) P.hud.msg(j.msg);
    const z = j.vao && P.maps.zones.find((x) => x.id === j.vao.zone); if (!z) return;
    thanh = null; diXe = null;
    gotoZone(z, { at: j.vao.at });
  }).catch((e) => { if (e.ma !== "het-phien") { if (NPCD) NPCD.talk([richText(`Tướng quân thủ thành: ${e.message}`, hero.name, "Tướng quân thủ thành")], 0, null); else P.hud.msg(e.message); } });
}



const TK_THANH = 37; // Biện Kinh
function tongKimNpc(b, n) {
  if (!hero) return;
  const ten = (n && n.name) || (b.viec === "qn" || b.viec === "shop" || b.viec === "duc" || b.viec === "ducOk" ? "Quân Nhu quan" : "Mộ binh quan");
  Net.tongKim(hero.slot | 0, b).then((j) => {
    applyServer(j);
    for (const t of j.tin || []) P.hud.msg(String(t).replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW) GW.refresh(true);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text || "", hero.name, ten), (j.say.opts || []).map(([nhan, viec, x]) => [nhan, viec ? () => tongKimNpc({ viec, ...(x != null ? { x } : {}) }, n) : null]));
    if (j.talk && NPCD) { const T = Array.isArray(j.talk) ? j.talk : Array.isArray(j.talk.text) ? j.talk.text : [j.talk.text || ""]; NPCD.talk(T.map((t) => richText(t, hero.name, ten)), 0, null); }

    if (j.shop && GW) {
      if (Number.isFinite(+j.shop.diem)) hero.diemTk = +j.shop.diem;
      ItemDB.shops[98] = (j.shop.hang || []).filter((r) => Array.isArray(r) && r[0]).map(([k, gia]) => ({ k, gia: +gia || 0 }));
      if (NPCD) NPCD.close();
      if (!GW.openShop(98, "tk")) P.hud.msg("Quân Nhu quan: cửa hàng chưa có hàng (trình duyệt chưa có vật phẩm Tống Kim — tải lại trang F5)");
      else P.hud.msg(`Quân Nhu quan: điểm Tống Kim hiện có ${fmtSo(hero.diemTk | 0)}`, MAU_TIN.tien);
    }
    if (j.vao) tkVaoTran(j.vao);
  }).catch((e) => { if (e.ma !== "het-phien") { if (NPCD) NPCD.talk([richText(`${ten}: ${e.message}`, hero.name, ten)], 0, null); else P.hud.msg(e.message); } });
}

function tkVaoTran(vao) {
  const z = P.maps.zones.find((x) => x.id === vao.zone);
  if (!z) { P.hud.canh("Trình duyệt chưa có bản đồ chiến trường Tống Kim — tải lại trang (F5) rồi nói chuyện lại với Mộ binh quan"); return; }
  if (NPCD) NPCD.close();
  thanh = null; diXe = null;
  const di = () => gotoZone(z, Array.isArray(vao.at) ? { at: vao.at } : {}).catch(fail);
  if (zoneLoad) zoneLoad.catch(() => {}).finally(di); else di();
}


function tkVeBienKinh(cau) {
  const z = P.maps.zones.find((x) => x.id === TK_THANH); if (!z) return;
  if (cau) P.hud.msg(cau, MAU_TIN.tien);
  if (NPCD) NPCD.close();
  if (world && world.auto) thanh = { buoc: "di", t0: performance.now(), why: "rời chiến trường Tống Kim" };
  const ra = TongKim.D && TongKim.D.bienKinh && TongKim.D.bienKinh.ra;
  const di = () => gotoZone(z, ra ? { at: ra } : {}).catch(fail);
  if (zoneLoad) zoneLoad.catch(() => {}).finally(di); else di();
}


async function tkDangNhap() {
  let j = null;
  try { j = await Promise.race([Net.tongKim(hero.slot | 0, { viec: "vao" }), new Promise((r) => setTimeout(() => r(null), 6000))]); } catch { j = null; }
  const z = j && j.vao && P.maps.zones.find((x) => x.id === j.vao.zone);
  if (z) return { zone: z, at: Array.isArray(j.vao.at) ? j.vao.at : null };
  await coHanP(TongKim.napDuLieu(), 4000, "dữ liệu Tống Kim");
  const bk = P.maps.zones.find((x) => x.id === TK_THANH), ra = TongKim.D && TongKim.D.bienKinh && TongKim.D.bienKinh.ra;
  return bk ? { zone: bk, at: ra || null } : null;
}

function tkNpcs() {
  const D = TongKim.D; if (!D) return [];
  const L = [];
  D.phe.forEach((P0, i) => {
    const H = P0.hau;
    if (H.quanY) L.push({ name: "Quân y", type: i ? "enemy005" : "enemy022", role: "talk", tkHau: "qy", phe: i, x: H.quanY[0], y: H.quanY[1] });
    if (H.ruong) L.push({ name: "Rương chứa đồ", type: "passerby198", role: "talk", viec: "ruong", x: H.ruong[0], y: H.ruong[1] });
  });
  return L;
}


function tkQuanY(n) {
  if (!NPCD || !hero) return;
  NPCD.choose("msgsel", "InfoText", richText("Quân y: Hậu doanh do ta phụ trách! Ngươi có cần giúp đỡ gì không?", hero.name, n.name),
    [["Mua dược phẩm", () => GW && GW.openShop(39)],
     ["Rời chiến trường", () => NPCD.choose("msgsel", "InfoText", richText("Quân y: Rời chiến trường về Biện Kinh? Muốn quay lại thì nhờ Xa phu đưa đến Điểm báo danh Tống Kim — vẫn giữ phe, điểm và chức, không phải nộp phí lần nữa.", hero.name, n.name),
       [["Về Biện Kinh", () => { P.audio.ui("click"); tkVeBienKinh(); }], ["Ở lại", null]])],
     ["Không cần", null]]);
}


let phMua = null, phMuaLuc = 0;
function phMuaTick() {
  const w = world, T = hero.auto.treo, p = w.player;
  if (!laPh(w.zone) || !w.auto || !phO() || p.hp <= 0) { if (phMua) { phMua = null; w.holdMove = false; } return; }
  if (!phMua) {
    const can = (T.thuocOn && hpPotions() <= T.thuoc) || (T.nlOn && mpPotions() <= T.nl);
    if (!can || !T.mua.some((m) => m.on) || performance.now() < phMuaLuc) return;
    const n = w.npcs.filter((x) => x.ph === "qn").sort((a, b) => ldist(p.x, p.y, a.x, a.y) - ldist(p.x, p.y, b.x, b.y))[0]; if (!n) return;
    phMua = { n, t0: performance.now() }; P.hud.msg("Trợ Thủ: sắp hết thuốc — về Quân Nhu quan mua");
  }
  w.holdMove = true; if (p.target) { p.target = null; p.path = null; }
  if (ldist(p.x, p.y, phMua.n.x, phMua.n.y) > 80 && performance.now() - phMua.t0 < 25000) { if (!p.goal) w.walkTo(phMua.n.x, phMua.n.y); return; }
  if (phMua.dang) return;
  phMua.dang = true;
  const truoc = hpPotions() + mpPotions();
  doItem({ act: "thanh", ban: 0, mua: T.mua.filter((m) => m.on).map((m) => [m.k, m.n]) }).finally(() => {
    for (const m of T.mua) if (m.on && potCount(m.k)) quickAdd(m.k);

    const duoc = hpPotions() + mpPotions() > truoc;
    if (!duoc) P.hud.canh("Trợ Thủ: không mua được thuốc ở Quân Nhu quan (thiếu tiền hoặc hành trang đầy) — đánh tiếp, 5 phút sau thử lại");
    phMua = null; phMuaLuc = performance.now() + (duoc ? 60000 : 300000); if (world) world.holdMove = false;
  });
}



function satThu(b) {
  if (!hero) return;
  Net.satThu(hero.slot | 0, b).then(xuLySatThu).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}
function xuLySatThu(j) {
  applyServer(j);
  for (const t of j.tin || []) P.hud.msg(t);
  if (GW) GW.refresh(true);
  const ten = "Nhiếp Thí Trần";
  if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name, ten), j.say.opts.map(([nhan, viec, x]) => [nhan, viec ? () => satThu({ viec, cap: x, id: x }) : null]));
  if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, ten)), 0, null);
  if (j.giao && GW) GW.giaoDo(j.giao).then((ds) => { if (ds) satThu({ viec: j.giao.viec, u: ds }); });
  if (j.di) diPld(j.di);
  return j;
}

function datBossSat() {
  const w = world; if (!w || !hero) return;
  const S = hero.satThu, b = S && S.nv && P.satThu ? P.satThu.boss[S.nv] : null;
  const cu = w.mobs.find((m) => m.sat && m.alive && !m.vaDoi); 
  if (cu && (!b || cu.sat !== S.nv)) w.mobs.splice(w.mobs.indexOf(cu), 1);

  if (!b || b.bai !== w.zone.id || laQc(w.zone) || (cu && cu.sat === S.nv) || w.mobs.some((m) => m.sat === S.nv && !m.alive && !m.vaDoi)) return;
  const m = w.spawnMob(false, 0, { id: b.tpl, lvl: b.lv, series: S.he | 0, at: [b.x, b.y], sat: S.nv, ten: `BOSS Sát thủ - ${b.ten}` });

  const k = ((luat().satThu || {}).mau || {})[b.cap];
  if (m && k > 0) { m.hpMax = Math.max(1, Math.round(m.hpMax * k)); m.hp = m.hpMax; }


  const D = ((luat().satThu || {}).dat || {})[b.cap];
  if (m && D) { m.hpMax = D.mau; m.hp = D.mau; m.dmg = D.st.slice(); m.ar = D.ar; m.def = D.def; }
}





function themXaPhuTayTuy(D) {
  for (const [k, s] of Object.entries((D && D.scripts) || {})) {
    if(!Object.values(s.nodes||{}).some(node=>node.opts?.some(option=>['WayPointFun','StationFun','TownPortalFun'].includes(option[1]))))continue;
    const o = s.nodes && s.nodes.main && s.nodes.main.opts;
    if (o && !o.some((x) => x[1] === "GotoClearSkillMap")) o.splice(Math.max(0, o.length - 1), 0, ["Đi đảo Tẩy Tủy", "GotoClearSkillMap"]);
    if (o && !o.some((x) => x[1] === "KhuLuyenCong")) o.unshift(["Khu vực luyện công", "KhuLuyenCong"]);
    if (o && !o.some((x) => x[1] === "TkBaoDanh")) o.unshift(["Điểm báo danh Tống Kim", "TkBaoDanh"]); 
    if (o && !o.some((x) => x[1] === "BanDoSatThu")) o.unshift(["Đưa ta đến bản đồ nhiệm vụ sát thủ", "BanDoSatThu"]); 
  }
}





const LE_QUAN = "<link=image[0,13]:\\spr\\npcres\\passerby\\passerby181\\passerby181_pst.spr>Lễ quan:<link> ";
function themLeQuan(D) {
  for (const [k, s] of Object.entries((D && D.scripts) || {})) {
    if (!/路人_礼官\.lua$/.test(k)) continue;
    const m = s.nodes && s.nodes.main; if (!m) continue;
    m.t = "desc";
    m.text = [LE_QUAN + "Chào mừng bạn đến với <color=yellow>Võ Lâm Truyền Kỳ<color>!<enter>Ta lo việc ban thưởng của võ lâm: đại hiệp có <color=yellow>mã kích hoạt<color> thì nhập ở chỗ ta để nhận quà; quản mật mã rương chứa đồ thì tìm ta để mở pass rương; vật phẩm không cần nữa, kể cả vật phẩm <color=green>khóa bảo hiểm<color>, thì đưa ta hủy."];

    m.opts = [["Nhập mã kích hoạt", "NhapMaKichHoat"], ...(m.opts || []).filter((x) => x[1] !== "NhapMaKichHoat" && x[1] !== "HuyVatPham" && x[1] != null).map(([t, f]) => [t, t === "Mở Pass Rương" ? "MoPassRuong" : f]),
      ["Hủy vật phẩm", "HuyVatPham"], ["Kết thúc đối thoại", null]];
  }
}





function huyVatPham() {
  if (!hero || !GW) return;
  const ten = (o) => { const x = ItemDB.item(o.k) || {}, d = (o.d || []).length; return `${o.n > 1 ? o.n + " " : ""}${String(x.n || o.k).trim()}${d ? ` (${d} dòng)` : ""}`; };
  GW.giaoDo({ tieuDe: "Hủy vật phẩm", loi: "Đại hiệp hãy cẩn trọng trong việc hủy vật phẩm, vật phẩm đã hủy không thể lấy lại được!" }).then((ds) => {
    if (!ds || !ds.length || !hero) return;

    const mon = ds.map((u) => (hero.bag || []).find((o) => o.u === u)).filter(Boolean), tat = mon.map(ten);

    const chot = mon.map((o) => ({ u: o.u, k: o.k, n: o.n || 1 }));
    let ke = tat.join(", ");
    if (ke.length > 50) { const L = []; for (const t of tat) { if (L.length && [...L, t].join(", ").length > 36) break; L.push(t); } ke = L.join(", ") + ` và ${tat.length - L.length} món khác`; }
    return GW.hoi(`Hủy <color=yellow>${mon.length}<color> vật phẩm đã đặt vào khung:<enter><color=yellow>${ke}<color><enter>Vật phẩm đã hủy không thể lấy lại được!`, "Hủy vật phẩm", "Hủy bỏ").then((ok) => {
      if (!ok || !hero) return;
      return Net.doItem(hero.slot | 0, { act: "huy", ds: chot }).then((j) => {
        applyServer(j);
        P.hud.msg(j.msg || "Thao tác hủy vật phẩm thành công");
        P.audio.ui("click");
        GW.bao("Lệ quân: Thao tác thành công, kiểm tra lại!");
      });
    });
  }).catch((e) => { if (e.ma !== "het-phien") GW.bao(`Lễ quan: ${e.message}`); });
}



// ":thoiGian" -> Promise trang kế cho NpcDialog (npcdlg.js show)
const ngayXoaMk = (so) => { const s = String(so); return `${+s.slice(6, 8)}-${+s.slice(4, 6)}-${s.slice(0, 4)}`; };
const henXoaMk = (so) => `Pass rương sẽ được xóa vào ngày <color=yellow>${ngayXoaMk(so)}<color><enter>Nếu sau 24h ngày <color=yellow>${ngayXoaMk(so)} <color>đại hiệp không xác nhận thì đăng ký xoá pass rương sẽ bị hủy bỏ!`;
function moPassRuong(id) {
  const viec = id.split(":")[1] || "xem", lai = [["Trở lại", "MoPassRuong"], ["Kết thúc đối thoại", null]];
  return Net.doItem(hero.slot | 0, { act: "xoaMk", viec: viec === "thoiGian" ? "xem" : viec }).then((j) => {
    applyServer(j);
    if (j.msg) P.hud.msg(j.msg);
    const x = j.xoaMk || {};
    hero.xoaMk = x.dk || 0;
    if (viec === "xacNhan" || viec === "huy") return { close: true };
    if (x.dk && (viec === "dangKy" || viec === "thoiGian")) return { desc: 1, text: LE_QUAN + henXoaMk(x.xoa), opts: lai };
    const opts = x.dk ? [...(x.xacNhan ? [["Xác nhận xóa pass rương", "MoPassRuong:xacNhan"]] : []), ["Xem thời gian hoàn thành xóa pass rương", "MoPassRuong:thoiGian"], ["Hủy xóa pass rương", "MoPassRuong:huy"]]
      : [["Đăng ký xóa pass rương", "MoPassRuong:dangKy"]];
    const them = x.dk ? `<enter>${henXoaMk(x.xoa)}` : `<enter>Quản mật mã rương chứa đồ: đăng ký xóa pass rương, đúng ngày thứ 7 sau ngày đăng ký đến gặp ta xác nhận thì mật mã được xóa.${x.coMk ? "" : "<enter><color=yellow>Rương chứa đồ của đại hiệp hiện chưa có mật mã.<color>"}`;
    return { desc: 1, text: LE_QUAN + "Đại hiệp tìm ta có việc gì?" + them, opts: [...opts, ["Thoát", null]] };
  }, (e) => (e.ma === "het-phien" ? { close: true } : { desc: 1, text: LE_QUAN + e.message, opts: lai }));
}

function nhapMaKichHoat() {
  if (!hero || !GW) return;
  GW.nhapChu({ tieuDe: "Nhập mã kích hoạt", toiDa: 32 }).then((ma) => {
    if (!ma || !hero) return;
    return Net.maQua(hero.slot | 0, ma).then((j) => {
      applyServer(j);
      P.audio.ui("levelup");
      P.hud.msg(`Kích hoạt mã thành công — nhận được: ${j.ds.join(", ")}`, MAU_TIN.kn);
      GW.bao(`Lệ quân: Kích hoạt mã thành công!<enter>Bạn nhận được: <color=yellow>${j.ds.join(", ")}<color>${j.loi ? `<enter>${j.loi}` : ""}`);
    });
  }).catch((e) => { if (e.ma !== "het-phien") GW.bao(`Lễ quan: ${e.message}`); });
}
function tayTuy(b) {
  if (!hero) return;
  Net.tayTuy(hero.slot | 0, b).then(xuLyTayTuy).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}
function xuLyTayTuy(j) {
  applyServer(j);
  for (const t of j.tin || []) P.hud.msg(t);
  if (j.tay) {
    if (j.tay.skills) hero.skills = { ...j.tay.skills };
    if (j.tay.attr) hero.attr = { ...j.tay.attr };
    hero.pts = null; hero.skPts = null; fixPoints(hero); if (world) world.refreshStats(false); skillHud(); save();
  }
  if (GW) GW.refresh(true);
  const ten = world && laDao(world.zone) ? "Thích Minh" : "Xa phu";
  if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name, ten), j.say.opts.map(([nhan, viec]) => [nhan, viec ? () => tayTuy({ viec }) : null]));
  if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, ten)), 0, null);
  if (j.di) diPld(j.di);
  return j;
}




function vuotAi(b) {
  if (!hero) return;
  if(!Net.server&&['ra','chet'].includes(b.viec))return travelAction({kind:b.viec==='chet'?'revive':'activity-exit',activity:'va'},{rest:b.viec==='chet'}).catch(e=>{if(e.ma!=='het-phien')P.hud.canh(e.message);});
  return Net.vuotAi(hero.slot | 0, b).then(xuLyVa).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}
function xuLyVa(j) {
  if(applyServer(j)===false)return j;
  for (const t of j.tin || []) P.hud.msg(t);
  if (GW) GW.refresh(true);
  if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, "Nhiếp Thí Trần")), 0, null);
  if (j.di) diPld(j.di);
  return j;
}
const giayMs = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const vanLuong = (n) => (n % 10000 ? fmtSo(n) + " lượng" : n / 10000 + " vạn");




function sinhDot(w, D) {
  const V = P.vuotAi, B = V && V.cap.find((c) => c.cap === D.cap), d = B && B.dot[D.dot - 1]; if (!d) return 0;
  const k = ((hero.va && hero.va.mau) || {})[D.cap] ?? 1, du = (i) => V.tenDu[i % V.tenDu.length];


  const MD = ((hero.va && hero.va.mauDat) || {})[D.cap], soDot = B.dot.length;
  const mauDat = (g) => {
    if (!MD) return 0;
    const giua = (r, t) => Math.round(r[0] + (r[1] - r[0]) * Math.min(1, Math.max(0, t)));
    if (!g.boss) return giua(MD.quai, (D.dot - 1) / Math.max(1, soDot - 3));
    if (g.tenMoiNguoi) return MD.boss[0];
    if (g.tenNguoi) return giua(MD.boss, (D.dot - 4) / Math.max(1, soDot - 5));
    return MD.boss[1];
  };
  let tb = B.dot.slice(0, D.dot - 1).reduce((a, x) => a + x.ds.filter((g) => g.tenNguoi).length, 0), n = 0; 
  for (const [gi, g] of d.ds.entries()) {
    for (let i = D.giet[gi] | 0; i < g.n; i++) {
      const id = g.tpl || (() => { const [a, b] = g.tieuBoss[hero.sex === "f" ? 1 : 0]; return a + Math.floor(Math.random() * (b - a + 1)); })(); // nam / nữ theo người chơi
      const at = g.cho === "xep" ? (V.xep[g.n] || [])[i] : g.cho;
      const ten = g.ten || (g.tenNguoi ? (tb ? du(tb - 1) : hero.name) : g.tenMoiNguoi ? (i ? du(i - 1) : hero.name) : null);
      const he = g.he === "nguoi" ? (tb ? Math.floor(Math.random() * 5) : hero.series | 0) : g.he >= 0 ? g.he : Math.floor(Math.random() * 5);
      const md = mauDat(g);
      const m = vaQuai(w, B, { id, lv: g.lv, he, ten, boss: g.boss, hp: md, at: at ? (g.cho === "xep" ? at : [at[0] + (i % 3 - 1) * 30, at[1] + ((i / 3) | 0) * 15]) : null });
      if (!m) continue;
      if (!md && k > 0 && k !== 1) { m.hpMax = Math.max(1, Math.round(m.hpMax * k)); m.hp = m.hpMax; }
      n++;
    }
    if (g.tenNguoi) tb++;
  }
  return n;
}



function vaQuai(w, B, o) {
  const m = w.spawnMob(false, 0, { id: o.id, lvl: o.lv, series: o.he, ...(o.at ? { at: o.at } : {}) });
  if (!m) return null;
  const V = hero.va || {};
  m.va = 1; if (o.ten) m.name = o.ten;
  if (V.nhin > 0) m.vision = V.nhin; 
  m.keo = V.keo || 0;
  if (o.boss) { m.vaBoss = 1; m.dacBiet = true; }
  const nhomTB = B.dot.flatMap((x) => x.ds).find((x) => x.tieuBoss), tbId = nhomTB ? nhomTB.tieuBoss[0][0] : null;
  if (!m.dmg[0] && !m.dmg[1] && tbId != null) m.dmg = mobStats(w.P.mons[tbId] || {}, tbId, o.lv, false, 75, w.P.mobstats, o.he).dmg.slice();
  if (o.hp) { m.hpMax = o.hp; m.hp = o.hp; }
  return m;
}



const VA_NGHI = 5;


const laQc = (z) => !!z && (((luat().quaiChung || {}).bai) || []).includes(z.id);
function vaTick() {
  const w = world; if (!w || !laAi(w.zone) || zoneLoad || !P.vuotAi) return;
  if(w.player.hp<=0)return;
  if (hero.va && hero.va.dang && hero.va.dang.phong) return vaTickDoi(w, hero.va.dang);
  const V = hero.va, D = V && V.dang, B = D && P.vuotAi.cap.find((c) => c.cap === D.cap), bay = performance.now();
  const S = w._va || (w._va = { dot: 0, sinh: 0, ra: -1e9, phut: -1, ket: 0 });
  if (S.vaObj !== V) { S.vaObj = V; S.lech = V ? V.gio - Date.now() : 0; } 
  const hoiRa = () => { if (bay - S.ra > 5000 && !pending.kills.length && !pulsing) { S.ra = bay; vuotAi({ viec: "ra" }); } };
  if (!D || !B || D.cap !== w.zone.cap) { P.hud.setThuyen("Thách thức thời gian — kết thúc"); return hoiRa(); }
  const now = Date.now() + S.lech, con = D.han - (now - D.bd) / 1000, song = w.mobs.filter((m) => m.va && m.alive).length;
  const ten = `Thách thức thời gian ${B.cap === 2 ? "cao cấp" : "sơ cấp"}`;
  if (D.ket) {
    S.ket = S.ket || bay;
    const sau = 10 - (bay - S.ket) / 1000;
    P.hud.setThuyen(`Đã vượt qua cả ${D.tong} đợt quái! Về Ba Lăng sau ${Math.max(0, Math.ceil(sau))} giây`);
    if (sau <= 0) hoiRa();
    return;
  }
  if (now < D.bd) return P.hud.setThuyen(`${ten}  ·  Chuẩn bị — quái xuất hiện sau ${giayMs((D.bd - now) / 1000)}`); 
  if (con <= 0) { P.hud.setThuyen("Hết giờ — khiêu chiến thất bại"); return hoiRa(); }
  if (S.dot !== D.dot) { 
    if (S.dot && !S.choDen) S.choDen = bay + VA_NGHI * 1000;
    if (S.choDen && bay < S.choDen) return P.hud.setThuyen(`${ten}  ·  Đã hạ đợt ${S.dot} — đợt ${D.dot} xuất hiện sau ${Math.ceil((S.choDen - bay) / 1000)} giây  ·  ${giayMs(con)}`);
    S.choDen = 0;
    for (const m of w.mobs) if (m.va && m.alive) { m.alive = false; if (w.player.target === m) w.player.target = null; } 
    w.mobs = w.mobs.filter((m) => !m.va || m.hp <= 0);
    S.dot = D.dot; S.sinh = bay;
    const n = sinhDot(w, D); if (n) P.hud.msg(`Xuất hiện ${n} con quái!`);
  } else if (!song && !pending.kills.length && !pulsing) {
    // Hết quái của đợt: BÁO MÁY CHỦ để tăng đợt (trước đây chỉ sinh lại quái ⇒ không bao giờ hết ải)
    if (bay - (S.xongBao || 0) > 8000) {
      S.xongBao = bay;
      Net.vuotAi(hero.slot | 0, { viec: "xongDot", dot: D.dot }).then((j) => {
        if (j && j.va && D) { D.dot = j.va.dot; D.ket = j.va.ket; D.bd = Date.now() - 15000; } // đợt mới hiện ngay
      }).catch(async () => {
        // máy chủ từ chối (chưa tới giờ / vừa xong đợt / lệch đợt): đồng bộ lại trạng thái để không kẹt
        const j2 = await Net.vuotAi(hero.slot | 0, { viec: "xem" }).catch(() => null);
        if (j2 && j2.va && hero.va) { hero.va = j2.va; if (D && j2.va.dang) Object.assign(D, j2.va.dang); }
      });
    } else if (bay - S.sinh > 12000) { S.sinh = bay; sinhDot(w, D); } // máy chủ không nhận sau 12 giây: sinh lại để không kẹt
  }
  const phut = Math.floor((D.han - con) / 60);
  if (phut > S.phut) { if (S.phut >= 0) P.hud.msg(`Nhiệm vụ 'Thách thức Thời gian' — bắt đầu rồi ${phut} phút, bây giờ ${D.dot}, còn dư ${song} con quái.`); S.phut = phut; }
  P.hud.setThuyen(`${ten}  ·  Đợt ${D.dot}/${D.tong}  ·  còn ${song} con  ·  ${giayMs(con)}`);
}


function vaTickDoi(w, D) {
  const S = w._va || (w._va = { ra: -1e9, phut: -1, ket: 0, dot: 0 }), bay = performance.now();
  const hoiRa = () => { if (bay - S.ra > 5000 && !pulsing) { S.ra = bay; vuotAi({ viec: "ra" }); } };
  VaDoi.tick();
  const p = VaDoi.p && VaDoi.p.id === D.phong && VaDoi.p.bai === w.zone.id ? VaDoi.p : null;
  if (!p) {
    if (D.ket || VaDoi.het) { P.hud.setThuyen("Thách thức thời gian — kết thúc"); return hoiRa(); } 
    VaDoi.xin();
    return P.hud.setThuyen("Thách thức thời gian (tổ đội) — đang nối máy chủ…");
  }
  const now = Date.now() + VaDoi.lech, con = p.han - (now - p.bd) / 1000, song = p.hp.filter((x) => x[1] > 0).length;
  const ten = `Thách thức thời gian ${p.cap === 2 ? "cao cấp" : "sơ cấp"} — tổ đội ${p.tv.filter((x) => x[1]).length} người`;
  if (p.ket && p.ket.xong) {
    S.ket = S.ket || bay;
    const sau = 10 - (bay - S.ket) / 1000;
    P.hud.setThuyen(`Đã vượt qua cả ${p.tong} đợt quái! Về Ba Lăng sau ${Math.max(0, Math.ceil(sau))} giây`);
    if (sau <= 0) hoiRa();
    return;
  }
  if (p.ket || con <= 0) { P.hud.setThuyen("Hết giờ — khiêu chiến thất bại"); return hoiRa(); }
  if (now < p.bd) return P.hud.setThuyen(`${ten}  ·  Chuẩn bị — quái xuất hiện sau ${giayMs((p.bd - now) / 1000)}`); 
  if (now < p.sinh) return P.hud.setThuyen(`${ten}  ·  Đã hạ đợt ${p.dot - 1} — đợt ${p.dot} xuất hiện sau ${Math.ceil((p.sinh - now) / 1000)} giây  ·  ${giayMs(con)}`);
  if (S.dot !== p.dot) { S.dot = p.dot; P.hud.msg(`Xuất hiện ${song} con quái!`); }
  const phut = Math.floor((p.han - con) / 60);
  if (phut > S.phut) { if (S.phut >= 0) P.hud.msg(`Nhiệm vụ 'Thách thức Thời gian' — bắt đầu rồi ${phut} phút, bây giờ ${p.dot}, còn dư ${song} con quái.`); S.phut = phut; }
  P.hud.setThuyen(`${ten}  ·  Đợt ${p.dot}/${p.tong}  ·  còn ${song} con  ·  ${giayMs(con)}`);
}


let daTauRequest=0;
function daTau(b,quiet=false) {
  const actor=hero;if (!actor) return;const serial=++daTauRequest;
  Net.daTau(actor.slot | 0, b).then(j=>{if(hero===actor&&serial===daTauRequest)xuLyDaTau(j,actor,quiet);}).catch((e) => { if (hero===actor&&e.ma !== "het-phien") P.hud.msg(e.message); });
}

function xuLyDaTau(j, actor=hero,quiet=false) {
  if(hero!==actor)return;
  applyServer(j);
  for (const t of j.tin || []) P.hud.msg(t.replace(/<color=?\w*>/g, ""));
  if (GW) GW.refresh(true);
  if (j.msg) P.hud.msg(j.msg);
  const state=daTauState(j,k=>(ItemDB.item(k)||{}).n||k);if(state)hero.dtc=state;
  if(quiet)return j;
  const menu=daTauMenu(j,k=>(ItemDB.item(k)||{}).n||k);
  if(menu&&NPCD){NPCD.close();NPCD.choose("msgsel","InfoText",richText(menu.text,hero.name,"Dã Tẩu"),menu.opts.map(([label,body])=>[label,body?()=>{if(hero===actor)daTau(body);}:null]));}
  if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.say.text, hero.name, "Dã Tẩu"), j.say.opts.map(([nhan, viec, x]) => [nhan, viec ? () => hero===actor&&daTau({ viec, ...(viec === "huy" ? { cach: x } : {}) }) : null]));
  if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => richText(t, hero.name, "Dã Tẩu")), 0, () => hero===actor&&daTau({ viec: "mo" }));
  if (j.giao && GW) GW.giaoDo(j.giao).then((ds) => { if (ds&&hero===actor) daTau({ viec: "xong", u: ds }); });
  if (Array.isArray(j.thuong?.ds) && GW) GW.chonThuong(j.thuong).then((i) => { if (i != null&&hero===actor) daTau({ viec: "chon", i }); });
  return j;
}

function doItem(b) {
  if (!hero) return Promise.resolve(false);
  if (b.act === "xep" && b.kho === "tui") return xepTui(b);
  return Net.doItem(hero.slot | 0, b).then((j) => { applyServer(j); if (j.msg) P.hud.msg(j.msg); P.audio.ui("click"); return true; })
    .catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); return false; });
}



let xepBay = false;
async function xepTui(b) {
  for (let i = 0; pulsing && i < 60; i++) await new Promise((r) => setTimeout(r, 50));
  if (pulsing || xepBay) { P.hud.msg("Đang gửi dữ liệu — bấm Sắp xếp lại sau giây lát"); return false; }
  pulsing = xepBay = true;
  const sortingHero=hero,queue=pending.uong,uong = queue.batch?queue.batch(256):[...queue]; if(!queue.batch)queue.clear();
  try { const j = await Net.doItem(hero.slot | 0, { ...b, uong }); if(hero!==sortingHero||pending.uong!==queue)return false;applyServer(j); if (j.msg) P.hud.msg(j.msg); P.audio.ui("click"); return true; }
  catch (e) { if(hero===sortingHero&&!queue.batch)for (const [u, n] of uong) queue.set(u, (queue.get(u) || 0) + n); if (e.ma !== "het-phien") P.hud.msg(e.message); return false; }
  finally { pulsing = xepBay = false; }
}



// Thần Hành Phù (anh 17/11/2026 — server1 item/ib/shenxingfu.lua): máy chủ trả di = { loai, ds: [mã bãi] } -> chọn nơi đến (8 nơi / trang) -> /api/travel kind "thanhanh" (không trừ phù)
function thanHanhChon(b, di, trang) {
  if (!NPCD) return;
  const ds = (di.ds || []).map((id) => P.maps.zones.find((z) => z.id === id)).filter(Boolean), N = 8, tr = Math.max(0, Math.min(trang, Math.floor((ds.length - 1) / N)));
  const mo = ds.slice(tr * N, tr * N + N).map((z) => [z.n, () => travelAction({ kind: "thanhanh", z: z.id, u: b.u }).then((ok) => { if (ok) P.audio.ui("click"); }).catch((e) => fail(e))]);
  if (tr > 0) mo.push(["Trang trước", () => thanHanhChon(b, di, tr - 1)]);
  if ((tr + 1) * N < ds.length) mo.push(["Trang sau", () => thanHanhChon(b, di, tr + 1)]);
  NPCD.choose("msgsel", "InfoText", richText(di.loai === "luyen" ? "Chọn bản đồ luyện công cần đến:" : "Chọn thành thị / thôn trấn cần đến:", hero.name), [...mo, ["Rời khỏi", null]]);
}
async function dungVat(b, them = {}) {
  if (!hero || !b) return; 
  const usingHero = hero;
  const D = (ItemDB.item(b.k) || {}).dung;
  if (D && D.loai === "thanHanh") return thanHanhMo(b);
  if (D && /^(sach|sach120|daiThanh|matTich|tayTuy)$/.test(D.loai)) await Net.flush().catch(() => {});
  if (hero !== usingHero) return;
  const j = await Net.doItem(usingHero.slot | 0, { act: "dung", u: b.u, k: b.k, ...them }).catch((e) => { if (hero === usingHero && e.ma !== "het-phien") P.hud.msg(e.message); return null; });
  if (!j || hero !== usingHero) return;
  applyServer(j);
  if (j.soNhapLetter && NPCD) NPCD.choose("msgsel", "InfoText", j.soNhapLetter, [["Đã đọc thư", null]]);

  if (j.moRuong) P.hud.msg([[`Mở ${((ItemDB.item(b.k) || {}).n || "rương").trim()}: nhận được `], [j.moRuong.n, mauMon({ d: j.moRuong.d })], [` (${j.moRuong.d} dùng)${j.moRuong.cho ? " — hành trang không đủ chỗ đặt món này, món chờ nhận: dọn túi là tự vào" : ""}`]]);
  else if (j.msg) P.hud.msg(j.msg);
  P.audio.ui("click");

  if (j.tkDoi) TongKim.dungDoi(j.tkDoi);
  if (j.tkHoi) TongKim.dungHoi(j.tkHoi);

  if (j.vdBao && !them.chon && NPCD) ViemDe.moBao(j.vdBao, b); 
  if (j.tuMau !== undefined && !them.chon && NPCD) {
    const d = j.tuMau > Date.now() ? new Date(j.tuMau + 7 * 3600e3) : null, p = (n) => String(n).padStart(2, "0");
    NPCD.choose("msgsel", "InfoText", richText(`Tài tử mẫu có thời hạn sử dụng là: <color=yellow>${d ? `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ngày ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : j.tuMau ? "Đã hết hạn" : "Chưa khởi động"}<color>`, hero.name),
      [["Nạp 1 tuần", () => dungVat(b, { chon: 1 })], ["Hủy bỏ", null]]);
  }
  if (j.menu && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.menu.tieuDe, hero.name), [...j.menu.muc.map(([id, t]) => [t, () => dungVat(b, { chon: id })]), ["Rời khỏi", null]]); // Thần Hành Phù
  if (j.di) thanHanhChon(b, j.di, 0);
  if (j.chon && NPCD) NPCD.choose("msgsel", "InfoText", richText("Chọn kỹ năng cần nâng cấp:", hero.name), [...j.chon.map(([id, n, lv]) => [`Nâng cấp ${n} (đang cấp ${lv})`, () => dungVat(b, { chon: id })]), ["Kết thúc đối thoại", null]]);


  if (j.hieuUng && world) { const p = world.player; world.hieuUng(j.hieuUng, p); if (world.onChieu) world.onChieu(j.hieuUng, 1, p.x, p.y, [p.x, p.y]); }
  if (j.hoiPq) GW.chonSo({ tieuDe: "Nhập số 10-99", ten: ((ItemDB.item(b.k) || {}).n || "").trim(), toiThieu: 10, toiDa: 99, san: 10, thongTin: () => `Đợt này còn ${j.hoiPq.con} lần chọn` }).then((n) => n && dungVat(b, { so: n }));
  if (j.hoiSo) { const th = ItemDB.item(((ItemDB.item(b.k) || {}).dung || {}).thuoc) || {}; GW.chonSo({ tieuDe: "Rút thuốc", ten: th.n || "", toiDa: j.hoiSo, san: j.hoiSo, thongTin: () => `Trong bao còn ${j.con} viên` }).then((n) => n && dungVat(b, { n })); }
}


function thuongDN(b = {}) {
  if (!hero) return Promise.resolve(null);
  return Net.thuongDN(hero.slot | 0, b).then((j) => {
    applyServer(j);
    if (j.msg) P.hud.msg(j.msg);
    if (j.hoi && NPCD) {
      const phi = (luat().dangNhap || {}).phiTiep ?? 5;
      NPCD.choose("msgsel", "InfoText", richText(`Bạn đã đăng nhập liên tục trên 42 ngày, duy trì đăng nhập sẽ liên tục nhận được phần thưởng thứ 42, nhưng mỗi lần nhận phải trả ${phi} tiền đồng. Nếu từ bỏ sẽ bắt đầu nhận lại từ ngày thứ 1`, hero.name),
        [[`Đồng ý trả ${phi} tiền đồng`, () => thuongDN({ ...b, chon: "tra" }).then((k) => k && k.tt && GW.loginPrizeFill(k.tt))],
         ["Tôi muốn bắt đầu nhận lại từ đầu", () => thuongDN({ ...b, chon: "lai" }).then((k) => k && k.tt && GW.loginPrizeFill(k.tt))], ["Hủy bỏ", null]]);
    }
    return j;
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); return null; });
}



const ICON_VONG = new Map();
function iconVong(id) {
  if (ICON_VONG.has(id)) return ICON_VONG.get(id);
  const T = P.trangThai.ds, s = P.skillDb[id], c = s && s.sub && s.sub.child;
  const k = !s ? null : c && T[c] ? c : T[id] ? id : Object.keys(T).find((x) => T[x][0] === s.n) || null;
  ICON_VONG.set(id, k); return k;
}
let ttAt = 0;
function trangThaiHud() {
  if (!P.trangThai || !world || performance.now() - ttAt < 250) return;
  ttAt = performance.now();
  const T = P.trangThai.ds, L = [], co = new Set(), them = (k, t) => { const e = T[k]; if (e && !co.has(k)) { co.add(k); L.push({ img: e[2], t, n: e[0], d: e[1], xau: e[3] }); } };
  const lucky = npcLuckView(hero);
  const luckyIcon = ItemDB.item("ms:72")?.ic;
  if (lucky && luckyIcon) L.push({ img: "../web/icon/" + luckyIcon, t: lucky.remaining, n: "Thiên Sơn Bảo Lộ", d: `May mắn +${lucky.value}; thời hạn tính theo giờ online.`, xau: 0 });
  const au = hero.oChieu && hero.oChieu.phai, a = au && world.skLv(au) > 0 && P.skillDb[au];
  if (a && a.aura && !a.target.enemy) { them(iconVong(au), null); for (const [id] of auraGhep(a, world.skLv(au), hero.skills || {})) them(iconVong(id), null); }
  for (const id of world.vongHan ? world.vongHan.keys() : []) them(iconVong(id), null); 

  for (const [id, , ten] of world.vongDoiDs || []) { const k = iconVong(id), e = k && T[k]; if (e && !co.has(k)) { co.add(k); L.push({ img: e[2], t: null, n: `${e[0]} (${ten})`, d: e[1], xau: e[3] }); } }



  const TT = luat().tanThu;
  if (TT && (hero.lvl || 1) < TT.capDuoi && !world.laQt && !world.khongVongTanThu() && T[987]) L.push({ img: T[987][2], t: null, n: "Vùng sóng tân thủ", d: `Dưới cấp ${TT.capDuoi}: hồi ${TT.hoiSinhLuc} sinh lực, ${TT.hoiNoiLuc} nội lực mỗi giây; tốc độ chạy +${TT.tocChay}%`, xau: 0 });


  const TD = world.tangIchDoi(), TI = luat().tangIchDoi;
  if (TD.toc || TD.hoi) L.push({ img: "trang-thai/to-doi.png", t: null, n: "Tướng ích tụ đội", xau: 0,
    d: `${TD.n} người trong đội đứng cùng bãi quái chung: tốc độ di chuyển +${TD.toc}%, tốc độ đánh +${TD.toc}%\n` + (TD.hoi ? `Hồi sinh lực, nội lực +${TD.hoi} mỗi giây\n` : "")
      + `Kinh nghiệm +${TD.kn}%\nChỉ có ở bản quái chung` }); 
  for (const b of world.player.buffs.values()) {
    const con = Math.max(0, b.until - world.time), s = P.skillDb[b.id], ic = P.skillIcon[b.id];
    if (T[b.id]) them(b.id, con);
    else if (s && ic && !co.has("s:" + b.id)) { co.add("s:" + b.id); L.push({ img: "../web/icon/" + ic, t: con, n: s.n.trim(), d: (s.desc || "").trim(), xau: 0 }); }
  }


  const qua = (performance.now() - buffLuc) / 1000;
  for (const [k, s] of Object.entries(hero.buff || {})) {
    const B = ItemDB.buffDef(k) || {}, con = Math.max(0, s - qua);
    if (B.trangThai && T[B.trangThai]) them(B.trangThai, con);
    else if (B.ic && !co.has("b:" + k)) { co.add("b:" + k); L.push({ img: "../web/icon/" + B.ic, t: con, n: B.n, d: B.d + (B.tk && !TongKim.laTo() ? " (chỉ có tác dụng trong chiến trường Tống Kim)" : ""), xau: 0 }); }
  }

  if (TongKim.laTo()) for (const [k, het] of TongKim.buffs) {
    const B = ItemDB.buffDef(k) || {}, con = Math.max(0, (het - Date.now()) / 1000);
    if (con > 0 && B.ic && !co.has("b:" + k)) { co.add("b:" + k); L.push({ img: "../web/icon/" + B.ic, t: con, n: B.n || k, d: B.d || "", xau: 0 }); }
  }


  if (world.quaiVC) {
    const p = world.player, xau = (k, n, d, con) => { const e = T[k]; if (e && con > 0) L.push({ img: e[2], t: con, n, d, xau: 1 }); };
    xau(1563, "Làm chậm", "Tốc độ di chuyển và xuất chiêu giảm 50 %", (p.slowUntil || 0) - world.time);
    xau(349, "Choáng", "Không thể di chuyển, xuất chiêu", (p.stunUntil || 0) - world.time);
    xau(1562, "Trúng độc", "Mất sinh lực theo thời gian", p.poison ? p.poison.until - world.time : 0);
  }
  P.hud.setStates(L);
  doiHud();
}


function doiHud() {
  if (!doiTt || !world) return P.hud.setDoi([]);
  const p = world.player, pc = (v) => Math.max(0, Math.min(100, Math.round(v)));
  P.hud.setDoi(doiTt.tv.map((x) => {
    const toi = x.ten === hero.name, e = !toi && world.others.get(x.ten), cung = toi || (!!x.on && x.zone === world.zone.id && !x.c === !world.chung); 
    const hp = toi ? (p.hp * 100) / p.hpMax : e ? e.hp : x.hp ?? 100, mp = toi ? (p.mp * 100) / p.mpMax : e ? e.mp : x.mp ?? 100;
    const bai = ((P.maps.zones.find((z) => z.id === x.zone) || {}).n || "bãi") + (x.c ? " (quái chung)" : ""), fac = x.fac == null ? "Vô Môn Phái" : (P.factions.find((f) => f.id === x.fac) || {}).n || "";
    const tip = `<color=Yellow>${x.ten}<color>${x.ten === doiTt.truong ? " (đội trưởng)" : ""}\nCấp ${x.lvl || "?"} — ${fac}\n${x.on ? bai : "Rời mạng"}${cung ? `\nSinh lực ${pc(hp)}% — Nội lực ${pc(mp)}%` : ""}`;
    return { ten: x.ten, truong: x.ten === doiTt.truong, toi, xa: !cung, hp: pc(hp), mp: pc(mp), tip };
  }), doiTt.toiDa);
}

function diToaDo(X, Y) {
  if (!world) return;
  const [x, y] = P.hud.mmMap.fromClient(X, Y);
  if (world.map.walkable(x, y) || (world.map.grid && world.map.nearestCell(x, y, 30) >= 0)) { world.clickGround(x, y); P.hud.msg(`Tìm đường tới ${X}/${Y}`); } else P.hud.msg(`Không tới được ${X}/${Y}`);
}



const XANH = [55, 231, 63], XAM = [201, 191, 165], CAM = [255, 166, 59], DO_ = [255, 96, 96];
const tenBaiNv = (id) => (P.maps.zones.find((z) => z.id === id) || {}).n || "bài " + id;
let nvAt = 0;
function nhiemVuHud() {
  if (!hero || !world || performance.now() - nvAt < 400) return;
  nvAt = performance.now();
  const ngay = nhiemVuDs();
  P.hud.setNhiemVu([{ ten: "Sơ nhập", muc: ngay.filter(n=>n.k==="sonhap") }, ...(ngay.some(n=>n.k!=="sonhap") ? [{ ten: "Hằng ngày", muc: ngay.filter(n=>n.k!=="sonhap") }] : [])]);
  if (GW && GW.taskVe) GW.taskVe(); 
}





// Nhiệm vụ "Diệt quái hôm nay" (backend/src/api/nhiemvu.js): CHỈ HIỂN THỊ tiến độ do máy chủ giữ, đọc GET /api/nhiem-vu (20 giây/lần). Không nhận thưởng ở HUD.
let nvSv = null, nvSvAt = 0;
function nvSvLam() {
  if (!hero || performance.now() - nvSvAt < 20000) return;
  nvSvAt = performance.now();
  Net.call("GET", "nhiem-vu?o=" + (hero.slot | 0)).then((j) => { nvSv = j && j.nv && typeof j.nv.can === "number" ? j.nv : null; }).catch(() => { nvSv = null; });
}
function nhiemVuDs() {
  const ngay = [soNhapHud(hero)];
  nvSvLam();

  if (nvSv) {
    const dem = nvSv.dem | 0, can = nvSv.can | 0, du = dem >= can, roi = !!nvSv.daNhan;
    const dong = [[["Diệt quái hôm nay: "], [dem + "/" + can, du && !roi ? XANH : null]]];
    if (roi) dong.push([["Hôm nay đã nhận thưởng", XAM]]);
    else if (du) dong.push([["Bấm để nhận ", XANH], ["+" + fmtN(nvSv.thuong) + " EXP", XANH, "nv:nhan"]]);
    else dong.push([["Đánh đủ ", XANH], [String(can), XANH], [" quái để nhận thưởng"]]);
    ngay.push({ k: "nv", ten: "Nhiệm vụ ngày", phu: "thưởng " + fmtN(nvSv.thuong) + " EXP", dong, icon: "ms:1884", hom: [dem, can], td: [dem, can], trang: roi ? "tra" : (du ? "tra" : "lam") });
  }
  const D = hero.dtc;
  if(D?.item)D.tienDo=[(hero.bag||[]).some(b=>b.k===D.item&&b.s===D.series&&b.n>=1)?1:0,1];
  if (D && (D.buoc === 1 || D.buoc === 2)) {
    const dong = [];
    if (D.buoc === 1 && D.nv) {
      dong.push([[D.nv]]);
      if (D.tienDo) {
        const du = D.tienDo[0] >= D.tienDo[1];
        dong.push([["Tiến độ: "], [`${D.tienDo[0]}/${D.tienDo[1]}`, du ? XANH : null], ...(du ? [["  — đã đủ, về gặp "], ["Dã Tẩu", XANH, "npc:daTau"]] : [])]);
      }
    } else dong.push([["Gặp "], ["Dã Tẩu", XANH, "npc:daTau"], [" chọn phần thưởng"]]);
    dong.push([[`Hôm nay ${D.xongNgay}/${D.gioiHan}${D.mocNgay ? ` — mốc ngày ${D.mocNgay}` : ""}`, XAM]]);
    dong.push([[`Tổng ${D.tong}${D.mocTong ? ` — mốc kế ${D.mocTong}` : ""}${D.bac ? ` — bậc ${D.bac}` : ""}`, XAM]]);
    if (D.no) dong.push([["Còn quá mức chưa nhận — gặp ", DO_], ["Dã Tẩu", XANH, "npc:daTau"]]);
    if (TuLam.dang && TuLam.loai === "dt") dong.push([[`Trợ Thủ: ${TuLam.dang}`, CAM]]); 
    const du = D.buoc === 1 && D.tienDo && D.tienDo[0] >= D.tienDo[1];
    ngay.push({ k: "dt", ten: "Dã Tẩu", phu: D.thu ? `nhiệm vụ thứ ${D.thu}` : "", dong, icon: "ms:206", hom: [D.xongNgay | 0, D.gioiHan || 40], td: D.buoc === 1 && D.tienDo ? D.tienDo : null,
      trang: D.buoc === 1 && !du ? "lam" : "tra" });
  }

  const S = hero.satThu, b = S && S.nv && P.satThu ? P.satThu.boss[S.nv] : null, toiDa = (S && S.toiDa) || 8;
  if (b) {
    const dong = [[["Hạ "], [b.ten, CAM], [` ở ${tenBaiNv(b.bai)}${laQc({ id: b.bai }) ? " (quái chung)" : ""} `], [`(${b.X}/${b.Y})`, XANH, `toa:${b.bai}:${b.X}:${b.Y}`]],
      [[`Hôm nay ${S.dem | 0}/${toiDa}`, XAM]]];
    if (TuLam.dang && TuLam.loai === "st") dong.push([[`Trợ Thủ: ${TuLam.dang}`, CAM]]);
    ngay.push({ k: "st", ten: "Boss Sát thủ", phu: `cấp ${b.cap}`, dong, icon: "ms:399", hom: [S.dem | 0, toiDa], td: null, trang: "lam" });
  }


  const V = hero.va, VP = V && V.dang && V.dang.phong && VaDoi.p && VaDoi.p.id === V.dang.phong ? VaDoi.p : null;
  const VD = VP ? { ...V.dang, bd: VP.bd, dot: VP.dot, tong: VP.tong, han: VP.han, ket: VP.ket } : V && V.dang;
  if (VD && !VD.ket && laAi(world.zone)) {
    const vt = (Date.now() + (VP ? VaDoi.lech : (world._va && world._va.lech) || 0) - VD.bd) / 1000; 
    const dong = [vt < 0 ? [["Chuẩn bị", CAM], [` — quái xuất hiện sau ${giayMs(-vt)}`]] : [[`Đợt ${VD.dot}/${VD.tong}`, CAM], [` — còn ${giayMs(VD.han - vt)}`]], [[`Hôm nay ${V.luot}/${V.toiDa}`, XAM]]];

    ngay.push({ k: "va", ten: "Vượt Ải", phu: VD.cap === 2 ? "cao cấp" : "sơ cấp", dong, icon: "ms:400:90", hom: [V.luot | 0, V.toiDa | 0], td: VD.tong ? [Math.max(0, VD.dot - 1), VD.tong] : null, trang: "lam" });
  }
  if (nvSv && !nvSv.daNhan) {
    const du = nvSv.dem >= nvSv.can;
    ngay.push({ k: "nvd", ten: nvSv.ten, phu: "", dong: [[["Tiến độ: "], [`${nvSv.dem}/${nvSv.can}`, du ? XANH : null], ...(du ? [["  — đủ quái, nhận thưởng ở Nhiệm vụ"]] : [])]], icon: "ms:206", hom: [nvSv.dem, nvSv.can], td: [nvSv.dem, nvSv.can], trang: du ? "tra" : "lam" });
  }
  ViemDe.nhiemVu(ngay, CAM, XAM, XANH);

  const M = hero.mc, gk = M && M.giet, th = M && M.thu, hi = M && M.hai;
  if (gk || th || hi) {
    const hom = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), xg = (M.ngay === hom && M.xong) || {}, sg = ["Hắc Bạch Sứ Giả", XANH, "npc:mc"], dong = [];
    const co = hi ? (hero.bag || []).reduce((t, o) => t + (o.k === hi.mon ? o.n || 1 : 0), 0) : 0;
    if (gk) dong.push([["Sát quái: "], [gk.ten, CAM], [` — ${gk.tenBai} `], [`${gk.n}/${gk.can}`, gk.n >= gk.can ? XANH : null], ...(gk.n >= gk.can ? [["  — về gặp "], sg] : [])]);
    if (th) dong.push(th.da ? [["Giao thư: đã trao — về gặp "], sg] : [["Giao thư: "], [th.ai, CAM], [` (${th.noi})`]]);
    if (hi) {
      dong.push([["Thu thập: "], [hi.ten, XANH, `cay:${hi.loai}:${hi.bai}`], [` ngoài ${hi.tenBai} `], [`${co}/${hi.can}`, co >= hi.can ? XANH : null], ...(co >= hi.can ? [["  — về gặp "], sg] : [])]);
      if (co < hi.can) dong.push([[`hạ 2 ${(QuaiCanh.s && QuaiCanh.s.ten) || "quái"} canh giữ rồi mới hồi`, XAM]]); 
    }
    const nx = ["giet", "thu", "hai"].filter((k) => xg[k]).length, tra = (gk && gk.n >= gk.can) || (th && th.da) || (hi && co >= hi.can);
    ngay.push({ k: "mc", ten: "Võ Lâm Minh Chủ", phu: `xong ${nx}/3`, dong, icon: "ms:2571", hom: [nx, 3], td: gk ? [gk.n, gk.can] : hi ? [co, hi.can] : null, trang: tra ? "tra" : "lam" });
  }
  return ngay;
}
function bamNhiemVu(k) {
  if (!world) return;
  const [loai, a, X, Y] = k.split(":");
  if (loai === "sonhap") return navigateSoNhap(hero, world, s=>P.hud.msg(s));

  if (loai === "npc" && a === "mc") {
    const n = world.npcs.find((v) => v.mc === "su");
    if (n) { world.clickNpc(n); return P.hud.msg("Tìm đường tới Hắc Bạch Sứ Giả"); }
    return P.hud.msg("Hắc Bạch Sứ Giả ở Biện Kinh và Ba Lăng huyện — về thành rồi bấm lại");
  }
  if (loai === "cay") {
    const p = world.player, L = world.npcs.filter((v) => v.mc && v.mc.loai === +a).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y));
    if (L.length) { world.clickNpc(L[0]); return P.hud.msg(`Tìm đường tới ${L[0].name}`); }
    return P.hud.msg(`Cày ở ${tenBaiNv(+X)} — tới đó rồi bấm lại`);
  }
  if (loai === "nv") {
    return Net.call("POST", "nhiem-vu?o=" + (hero.slot | 0), { o: hero.slot | 0, viec: "nhan" }).then((j) => {
      if (j && j.hero && hero) { hero.exp = j.hero.exp; hero.lvl = j.hero.lvl; }
      nvSvAt = 0; nvSvLam();
      P.hud.msg((j && j.msg) || "Đã nhận thưởng nhiệm vụ");
    }).catch((e) => P.hud.msg((e && e.message) || "Không nhận được thưởng nhiệm vụ"));
  }
  if (loai === "vd") return ViemDe.bamRoi(); 
  if (loai === "npc") {
    const ten = a === "sat" ? "Nhiếp Thí Trần" : "Dã Tẩu";
    const n = world.npcs.find((v) => (a === "sat" ? v.sat : v.script && /seasonnpc\.lua$/i.test(v.script)));
    if (n) { world.clickNpc(n); return P.hud.msg(`Tìm đường tới ${ten}`); }
    return P.hud.msg(`${ten} ở ${(townZone() || {}).n || "thành"} — về thành rồi bấm lại`);
  }
  if (loai === "toa") {
    if (world.zone.id !== +a) return P.hud.msg(`Boss ở ${tenBaiNv(+a)}${laQc({ id: +a }) ? " bản quái chung" : ""} (${X}/${Y}) — tới bãi đó rồi bấm lại (Xa phu: Đưa ta đến bản đồ này)`);
    if (laQc(world.zone) && !world.chung) P.hud.msg("Boss Sát thủ chỉ xuất hiện ở bản quái chung — đi Xa phu chọn bản Quái chung");
    diToaDo(+X, +Y);
  }
}



function throwHeld(hoiLuon) {
  const H = GW.hand; if (!H || !world) return Promise.resolve(false);
  if (H.from !== "bag" && H.from !== "giao") { P.hud.msg("Tháo món này vào túi trước rồi mới vứt ra đất được"); return Promise.resolve(false); } 

  if (H.it.kbh) {
    P.hud.msg("Nhằm bảo vệ tài sản cho bạn! Vật phẩm khóa bảo hiểm không được tùy ý vứt ra ngoài — không cần nữa thì đến Lệ quân (Ba Lăng) hủy vật phẩm.");
    if (hoiLuon && GW.hand === H) GW.drop();
    return Promise.resolve(false);
  }
  const x = ItemDB.item(H.it.k), n = (H.it.d || []).length;
  const vut = () => {
    if (!world || GW.hand !== H) return;
    const p = world.player, a = Math.random() * Math.PI * 2;
    doItem({ act: "vut", u: H.it.u, z: world.zone.id, x: p.x + Math.cos(a) * 26, y: p.y + Math.sin(a) * 13 }).then((ok) => { if (ok && GW.hand === H) GW.drop(); });
  };
  const quy = n >= 4 && hero.auto && hero.auto.baoVe; 
  if (!quy && !hoiLuon) { vut(); return Promise.resolve(true); }

  const S = P.win.strings, cam = (S.G_STR_FORBIT_THROWITEM || "Nhằm bảo vệ tài sản cho bạn! Vật phẩm quý không được tùy ý vứt ra ngoài!").trim();
  return GW.hoi(quy ? `${cam}<enter>Vẫn vứt <color=yellow>${x.n} (${n} dùng)<color> ra đất?` : `Vứt <color=yellow>${x.n}<color> ra đất?<enter>Ai cùng bản đồ cũng nhặt được, khoảng 2 phút thì mất.`, "Vứt ra đất", "Hủy bỏ")
    .then((ok) => { if (ok) vut(); else if (hoiLuon && GW.hand === H) GW.drop(); return ok; });
}

function luat() { return { chong: 60, mua: 60, banLai: 0.5, giaBan: 20, thieuCap: 0, ...((Net.me && Net.me.sv && Net.me.sv.luat) || {}) }; }

function bagMinus(m) {
  if (!m.size || !hero.bag) return;
  for (const [u, n] of m) { const it = hero.bag.find((b) => b.u === u); if (it && it.n != null) it.n -= n; }
  hero.bag = hero.bag.filter((b) => b.n == null || b.n > 0);
}



let drinkWarnAt=-Infinity;
function drink(it) {
  const x = it && ItemDB.item(it.k);
  if (!world || !x || !x.thuoc || !(it.n > 0) || xepBay) return false; 
  if(pending.uong.add){
    if(world.player.hp<=0||(!x.hp&&!x.mp&&!x.giaiDoc))return false;
    if(!pending.uong.add(it.u)){if(performance.now()-drinkWarnAt>5000){drinkWarnAt=performance.now();P.hud.msg('Chưa đồng bộ được thuốc. Hãy tải lại trò chơi trước khi uống tiếp.');}return false;}
    world.drink(x); // HP was checked synchronously; persist before prediction.
  }else{
    if (!world.drink(x)) return false;
    pending.uong.set(it.u, (pending.uong.get(it.u) || 0) + 1);
  }
  bagMinus(new Map([[it.u, 1]]));
  P.audio.ui("click");
  if (GW) GW.refresh(true);
  return true;
}










const quick = () => (hero.nhanh = Array.isArray(hero.nhanh) && hero.nhanh.length === 9 ? hero.nhanh : Array(9).fill(null));
const potTotal = () => (hero.bag || []).reduce((t, b) => t + (isPotion(b) ? b.n || 0 : 0), 0); 
const potCount = (k) => (hero.bag || []).reduce((t, b) => t + (b.k === k ? b.n || 0 : 0), 0);
const potHp = (k, hp) => { const x = ItemDB.item(k); return !!(x && x.thuoc && (hp ? x.hp : x.mp && !x.hp)); }; // thuốc sinh lực / chỉ nội lực
const laPhu = (k) => !!(ItemDB.item(k) || {}).phu; 
const chongIt = (k) => (hero.bag || []).filter((b) => b.k === k && b.n > 0).sort((a, b) => a.n - b.n)[0]; 
const thuocHoi = (k, hp) => { const x = ItemDB.item(k); return !!(x && x.thuoc && (hp ? x.hp : x.mp)); }; 
const caHai = (k) => { const x = ItemDB.item(k); return x && x.hp && x.mp ? 1 : 0; }; 
function quickUse(i, auto, byKey) {
  const q = quick()[i];
  if (!q) { if (!auto) P.hud.msg(`Ô ${i + 1} trống — bấm thuốc / Thổ Địa Phù trong túi rồi bấm ô này, hoặc kéo chiêu từ bảng Võ công (F5) vào`); return false; }
  if (q.s) return !auto && quickSkill(q.s, byKey);
  if (laPhu(q.k)) {
    if (auto) return false;
    const b = chongIt(q.k);
    if (!b) { P.hud.msg(`Hết ${ItemDB.item(q.k).n}`); return false; }
    dungPhu(b); return true;
  }
  const st = chongIt(q.k);
  if (!st) { if (!auto) P.hud.msg(`Hết ${(ItemDB.item(q.k) || {}).n || "thuốc"}`); return false; }
  return drink(st);
}

function quickAdd(k) {
  if (!isPotion({ k })) return; 
  const L = quick(); if (L.some((q) => q && q.k === k)) return;
  let i = L.indexOf(null);
  if (i < 0) i = L.findIndex((q) => q && q.k && isPotion({ k: q.k }) && !potCount(q.k) && potHp(q.k, true) === potHp(k, true));
  if (i < 0) return;
  L[i] = { k }; save();
  P.hud.msg(`Đặt ${ItemDB.item(k).n} vào ô ${i + 1} (phím ${i + 1})`);
}



function quickSkill(id, byKey) {
  if (!world || !P.vc) return false;
  const s = P.skillDb[id], k = kindOf(s, P.skillDb), p = world.player, O = (hero.oChieu = hero.oChieu || {});
  if (!s) return false;
  if (!((hero.skills || {})[id] > 0)) { P.hud.msg(`Chưa học ${s.n}`); return false; }
  if (k === "aura") { const on = O.phai !== id; setSkill("right", on ? id : 0); P.hud.msg(`${s.n}: ${on ? "bật" : "tắt"}`); return true; }
  if (k === "buff") return world.castSelf(id);
  if (byKey && mouseC) { const x = mouseC[0] / zoom + cam.x, y = mouseC[1] / zoom + cam.y; return world.castAt(id, world.mobAt(x, y), x, y); }
  const c = world.skCan(id); if (!c.ok) { P.hud.msg(c.why); return false; }

  if (DT && DT.on) {
    const R = world.skRange(id, world.skLv(id)), g = mucGan(R);
    if (g) return world.castAt(id, g, g.x, g.y);
    if (k === "curse") { P.hud.msg("Không có mục tiêu gần"); return false; }
    const [x, y] = truocMat(R); return world.castAt(id, null, x, y);
  }
  const m = p.target && p.target.alive ? p.target : world.nearestMob();
  if (!m) { P.hud.msg("Không có mục tiêu gần"); return false; }
  if (k === "move") return world.castAt(id, m, m.x, m.y); 
  world.clickMob(m); p.once = id;
  return true;
}


function handUse(side) {
  if (!world || !hero) return false;
  const O = hero.oChieu || {}, id = side === "left" ? O.trai : O.phai, s = id && P.skillDb[id], k = s && kindOf(s, P.skillDb), p = world.player;
  if (side === "right" && !s) { P.hud.msg("Ô tay phải chưa có chiêu — mở khóa ô kỹ năng (nút khóa cạnh ô) rồi chạm ô P để chọn"); return false; }
  if (k === "aura" || k === "buff") return world.useRight(null, p.x, p.y);
  const R = s ? world.skRange(id, world.skLv(id)) : DON_THUONG_R, m = mucGan(R);
  if (m) return side === "left" ? world.useLeft(m, m.x, m.y) : world.useRight(m, m.x, m.y);
  if (k === "curse") { P.hud.msg("Không có mục tiêu gần"); return false; }
  const [x, y] = truocMat(R);
  return side === "left" ? world.useLeft(null, x, y) : world.useRight(null, x, y);
}



const MUC_GAN = 150, DON_THUONG_R = 80;
function mucGan(R) {
  const p = world.player, xa = (m) => ldist(p.x, p.y, m.x, m.y) - (m.radius || 0);
  if (p.target && p.target.alive && world.mobs.includes(p.target) && xa(p.target) <= R + MUC_GAN) return p.target;
  let best = null, bd = R + MUC_GAN;
  for (const m of world.mobs) { if (!m.alive) continue; const d = xa(m); if (d < bd) { bd = d; best = m; } }
  return best;
}

function truocMat(R) { const p = world.player, a = ((p.dir | 0) * Math.PI) / 4; return [p.x - Math.sin(a) * R, p.y + (Math.cos(a) * R) / 2]; }


let drag = null, dragEnd = 0;
function dragBegin(e, pay) {
  if (e.button !== 0 || !pay.ic) return;
  drag = { ...pay, x: e.clientX, y: e.clientY, moved: false };
}
function quickDown(i, e) {
  const q = quick()[i]; if (!q || (GW && GW.holding)) return;


  if (DT && DT.on && e.pointerType === "touch" && DT.oKhoa) return;
  const x = q.k && ItemDB.item(q.k);
  dragBegin(e, { ...q, from: i, ic: q.s ? P.skillIcon[q.s] : x && x.ic });
}
addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true; if (GW) GW._hideTip();
    drag.el = Object.assign(document.createElement("img"), { className: "jx-dragic", src: "assets/web/icon/" + drag.ic, draggable: false });
    document.body.appendChild(drag.el);
  }
  drag.el.style.left = e.clientX - 16 + "px"; drag.el.style.top = e.clientY - 16 + "px";
});
addEventListener("pointerup", (e) => {
  const d = drag; drag = null;
  if (!d || !d.moved) return;
  d.el.remove(); dragEnd = performance.now();
  if (!hero) return;
  const t = document.elementFromPoint(e.clientX, e.clientY), slot = t && t.closest(".jx-slot[data-slot]"), side = t && t.closest(".jx-skill[data-skill]");
  const L = quick(), what = d.s ? (P.skillDb[d.s] || {}).n : (ItemDB.item(d.k) || {}).n;
  if (slot) {
    const i = +slot.dataset.slot;
    if (d.from != null) { [L[i], L[d.from]] = [L[d.from], L[i]]; }
    else {
      if (d.s && kindOf(P.skillDb[d.s], P.skillDb) === "passive") return P.hud.msg(`${what}: chiêu bị động — tự có tác dụng, không cần đặt vào ô`);
      const was = L.findIndex((q) => q && (d.s ? q.s === d.s : q.k === d.k)); if (was >= 0) L[was] = null;
      L[i] = d.s ? { s: d.s } : { k: d.k };
      P.hud.msg(`Đặt ${what} vào ô ${i + 1} (phím ${i + 1})`);
      if (d.s && P.vc) P.vc.warm(d.s);
    }
    P.audio.ui("click"); save(); quickHud(); return;
  }
  if (side && d.s) {
    const sd = side.dataset.skill, ok = skillsUsable().find((x) => x.id === d.s && (sd === "right" || ((x.kind === "attack" || x.kind === "curse") && (P.vc.sk(x.id) || {}).lr !== 2)));
    if (!ok) return P.hud.msg(`${what}: không đặt được vào ô tay ${sd === "left" ? "trái" : "phải"}`);
    P.audio.ui("click"); return setSkill(sd, d.s);
  }
  if (d.from != null) { L[d.from] = null; P.audio.ui("click"); save(); quickHud(); P.hud.msg(`Gỡ ${what} khỏi ô ${d.from + 1}`); }
}, true);

function quickClick(i, e) {
  if (performance.now() - dragEnd < 300) return;
  const it = GW && GW.holding;


  if (DT && DT.on && !it) {
    if (!DT.oKhoa) return quickPick(i, e && e.target && e.target.closest(".jx-slot"));
    return quick()[i] ? quickUse(i) : P.hud.msg(`Ô ${i + 1} trống — chạm nút khóa cạnh ô (mở khóa) rồi chạm ô để gắn chiêu / thuốc`);
  }
  if (!it && !quick()[i]) return quickPick(i, e && e.target && e.target.closest(".jx-slot")); 
  if (!it) return quickUse(i);
  if (!isPotion(it) && !laPhu(it.k)) return P.hud.msg("Ô phím tắt chỉ đặt được thuốc và Thổ Địa Phù");
  const L = quick(), was = L.findIndex((q) => q && q.k === it.k);
  if (was >= 0) L[was] = null;
  L[i] = { k: it.k };
  GW.drop(); save();
}


function quickMenu(i, e) {
  if (DT && DT.on) return DT.oKhoa ? DT.nhacKhoa() : quickPick(i, e && e.target && e.target.closest(".jx-slot"));
  const L = quick(), q = L[i];
  if (q) { L[i] = null; save(); quickHud(); P.audio.ui("click"); P.hud.msg(`Gỡ ${q.s ? (P.skillDb[q.s] || {}).n : (ItemDB.item(q.k) || {}).n} khỏi ô ${i + 1}`); return GW && GW._hideTip(); }
  if (TT) TT.open(0);
}

const quickPct = (i) => { const q = quick()[i], r = q && q.k && hero.auto.thuoc.find((t) => t.on && t.k === q.k); return r ? r.pct : 0; };
function quickTip(i, e) {
  const q = i >= 0 && quick()[i];
  if (q && q.s) { if (GW) GW._skillTipAt(q.s, e); return; }
  if (GW) GW._hideSkTip();
  const x = q && ItemDB.item(q.k);
  if (!x) return GW && GW._hideTip();
  const n = potCount(q.k), pct = quickPct(i);
  if (x.phu) return GW._showTip({ k: q.k, n }, e, [`Còn ${n} tấm`, `Phím ${i + 1} / bấm: dùng (về thành) · chuột phải: gỡ khỏi ô · kéo: đổi ô`]);
  GW._showTip({ k: q.k, n }, e, GW._potHint(x, n, [`Phím ${i + 1} / bấm: uống · chuột phải: gỡ khỏi ô · kéo: đổi ô`, `Tự uống: ${pct ? `khi dưới ${pct}%` : "tắt"} (Trợ Thủ — Thuốc)`]));
}
function quickHud() {
  P.hud.setQuick(quick().map((q, i) => {
    if (q && q.s) return P.skillIcon[q.s] ? { ic: P.skillIcon[q.s], skill: 1 } : null;
    const x = q && ItemDB.item(q.k); return x ? { ic: x.ic, n: potCount(q.k), tu: quickPct(i) } : null;
  }));
}

function cooldownHud() {
  const p = world.player, O = hero.oChieu || {}, now = world.time;
  const cd = (id) => { const end = id && p.cd[id], len = id && p.cdLen && p.cdLen[id]; return end > now && len ? { k: Math.min(1, (end - now) / len), s: end - now } : null; };
  P.hud.setCooldowns({ left: cd(O.trai), right: cd(O.phai), slots: quick().map((q) => (q && q.s ? cd(q.s) : null)) });
}
function autoDrink() {
  const p = world.player;
  if (p.hp <= 0 || p.sit || world.resting) return;


  const K = world.auto && world.pk ? world.pk() : null;
  for (const r of hero.auto.thuoc) {
    if (!r.on && !K) continue;


    const [v, max, e] = r.loai === "hp" ? [p.hp, p.hpMax, p.potHp] : [p.mp, p.mpMax, p.potMp], pct = K ? (r.loai === "hp" ? (world.pkLuiDang ? Math.max(K.sl, K.ra, K.vePct + 1) : K.sl) : K.nl) : r.pct;
    if (v * 100 < max * pct && !(e && e.n > 0)) {
      const c = r.k && chongIt(r.k);
      if (c && drink(c)) return;



      const hp = r.loai === "hp", st = (hero.bag || []).filter((b) => b.n > 0 && thuocHoi(b.k, hp)).sort((a, b) => caHai(a.k) - caHai(b.k) || a.n - b.n)[0];
      if (st && drink(st)) return;
    }
  }
}








let thanh = null;                     
const treoNghi = { tui: false, thuoc: false, nl: false, phu: false, sua: false };

const doSap = (pct) => Object.values(hero.equip || {}).some((it) => { const mx = benMax(it.k); return mx > 0 && benCua(it) <= Math.max(1, Math.floor((mx * pct) / 100)); });

const kimTeTui = () => (hero.bag || []).find((b) => ((ItemDB.item(b.k) || {}).dung || {}).loai === "kimTe");
let kimTeLuc = -1e9;
const hpPotions = () => (hero.bag || []).reduce((t, b) => t + (potHp(b.k, true) ? b.n || 0 : 0), 0);
const mpPotions = () => (hero.bag || []).reduce((t, b) => { const x = ItemDB.item(b.k); return t + (x && x.thuoc && x.mp ? b.n || 0 : 0); }, 0); 
const freeCells = () => oTrong(hero.bag, (b) => (ItemDB.item(b.k) || {}).c || [1, 1]);

const conChoMon = (T) => coCho(hero.bag, (b) => (ItemDB.item(b.k) || {}).c || [1, 1], 2, T.oMon === 8 ? 4 : 3);


function veThanh(why, tz) {
  const town = (tz && P.maps.zones.find((z) => z.id === tz)) || shopTown(); if (!town || thanh || zoneLoad) return false;
  if (camPhu()) { if (world && !world._phuBao) { world._phuBao = true; P.hud.msg(`Trợ Thủ: ${why} nhưng ở đây không dùng được Thổ Địa Phù (Phong Lăng Độ — về bờ Nam bằng Thuyền phu)`); } return false; }
  const b = phuTrongTui();
  if (!b) { if (!treoNghi.phu) P.hud.msg(`Trợ Thủ: ${why} nhưng hết Thổ Địa Phù — không về thành được (Tạp hóa Ba Lăng bán)`); treoNghi.phu = true; return false; }
  thanh = { buoc: "di", t0: performance.now(), why };
  P.hud.msg(`Trợ Thủ: ${why} — dùng Thổ Địa Phù về ${town.n}`);
  dungPhu(b, { rest: true, thanh: town }).then((ok) => { if (!ok) thanh = null; });
  return true;
}
const phuTrongTui = () => (hero.bag || []).find((b) => b.n > 0 && isPhu(b)) || null;


function dungPhu(b, opt = {}) {
  if (!world || !b || zoneLoad || travelBusy) return Promise.resolve(false);
  if (camPhu()) { P.hud.canh("Không thể sử dụng Thổ Địa Phù ở đây"); return Promise.resolve(false); } 
  if (!FARM_KINDS.has(world.zone.kind)) { P.hud.msg("Đang ở thành — Thổ Địa Phù dùng để bãi luyện công"); return Promise.resolve(false); }
  const { thanh: tz, ...o } = opt, town = tz || shopTown() || townZone(), p = world.player, cu = { z: world.zone.id, x: Math.round(p.x), y: Math.round(p.y), ...(world.chung ? { c: 1 } : {}) };
  if (!town) return Promise.resolve(false);
  if(!Net.server)return travelAction({kind:'phu',z:town.id,u:b.u},o).then(ok=>{if(ok){hero.farmZone=cu.z;hero.farmChung=cu.c?1:0;P.audio.ui('click');}return ok;}).catch(error=>{fail(error);return false;});
  return doItem({ act: "phu", u: b.u }).then((ok) => {
    if (!ok) return false;
    hero.diemCu = cu; hero.farmZone = cu.z; hero.farmChung = cu.c ? 1 : 0; save();
    P.audio.ui("click");
    return gotoZone(town, o).then(() => true);
  }).catch((e) => { fail(e); return false; });
}






const XE_KHONG = "Xin lỗi! Ta chỉ có thể đưa ngươi đến những nơi đã đi qua nhưng ngươi chưa đi đâu cả! ";

const satNv = () => { const S = hero && hero.satThu, b = S && S.nv && P.satThu ? P.satThu.boss[S.nv] : null, z = b && P.maps.zones.find((x) => x.id === b.bai); return z ? { b, z } : null; };


function xeSat({ b, z }) {
  if (zoneLoad || travelBusy) return;
  const c = laQc(z);
  P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}${c ? " (bản quái chung)" : ""}`);
  hero.farmZone = z.id; hero.farmChung = c ? 1 : 0;
  if(!Net.server)return travelAction({kind:'farm',z:z.id,c:c?1:0}).then(()=>P.hud.msg(`Sát thủ ${b.ten} ở (${b.X}/${b.Y})`)).catch(fail);
  gotoZone(z, c ? { chung: true } : {}).then(() => P.hud.msg(`Sát thủ ${b.ten} ở (${b.X}/${b.Y}) — bấm tọa độ ở bảng nhiệm vụ bên trái để tự chạy tới`)).catch(fail);
}

const TK_BD = { z: 325, at: [[888, 2040], [1584, 924]] };
function xaPhuFn(id) {
  if (id === "TkBaoDanh") return { text: "Xin lựa chọn: ", opts: [["Vào điểm báo danh phe Vàng (T)", "TkBd0"], ["Vào điểm báo danh phe Tím (K)", "TkBd1"], ["Không đi đâu cả ", null]] };
  if (id === "TkBd0" || id === "TkBd1") {
    const z = P.maps.zones.find((x) => x.id === TK_BD.z);
    if (!z) return { text: "Trình duyệt chưa có bản đồ Điểm báo danh — tải lại trang (F5) rồi nói chuyện lại.", opts: [] };
    if (zoneLoad) return { close: true };
    P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}`);
    if(!Net.server){travelAction({kind:'signup',phe:id==='TkBd1'?1:0}).catch(fail);return {close:true};}
    gotoZone(z, { at: TK_BD.at[id === "TkBd1" ? 1 : 0] }).catch(fail);
    return { close: true };
  }
  if (id === "BanDoSatThu") {
    const v = satNv();
    if (!v) return { text: "Ngươi chưa nhận nhiệm vụ sát thủ — hãy gặp Nhiếp Thí Trần ở Ba Lăng huyện.", opts: [] };
    if (!moBai(v.z)) return { text: chuaMo(v.z), opts: [] };
    xeSat(v);
    return { close: true };
  }
  if (id === "WayPointFun") {
    const zs = P.maps.zones.filter((z) => FARM_KINDS.has(z.kind) && !z.chiThuyen && moBai(z)).sort((a, b) => b.lo - a.lo || (a.kind === "chính" ? -1 : 1));
    if (!zs.length) return { text: XE_KHONG, opts: [] };
    return { text: "Xin lựa chọn: ", opts: [...zs.map((z) => [`${z.n} (cấp ${z.lo}–${z.hi})`, xeChon(z)]), ["Không đi đâu cả ", null]] };
  }

  if (/^BanBai:\d+$/.test(id)) {
    const z = P.maps.zones.find((x) => x.id === +id.split(":")[1]);
    if (!z || !moBai(z)) return { text: XE_KHONG, opts: [] };

    return { text: `${z.n} có hai bản, ngươi muốn vào bản nào?<enter><color=yellow>Quái riêng<color>: quái của riêng ngươi, như các bãi khác.<enter><color=yellow>Quái chung<color>: đánh chung bầy quái với người khác,<enter>chia EXP theo sát thương, đồ rơi dành cho người góp sát thương nhiều nhất.`,
      opts: [["Quái riêng", () => xeToi(z, null, false)], ["Quái chung", () => xeToi(z, null, true)], ["Không đi đâu cả ", null]] };
  }


  if (id === "KhuLuyenCong" || /^KhuLuyenCong:\d+$/.test(id)) {
    const zs = P.maps.zones.filter((z) => FARM_KINDS.has(z.kind) && !z.chiThuyen && moBai(z)).sort((a, b) => a.lo - b.lo || (a.kind === "chính" ? -1 : 1));
    if (!zs.length) return { text: XE_KHONG, opts: [] };
    const nhom = new Map();
    for (const z of zs) { const g = nhom.get(z.lo) || []; g.push(z); nhom.set(z.lo, g); }
    if (id === "KhuLuyenCong") {
      return { text: "Khu vực luyện công — xin chọn cấp: ", opts: [...[...nhom].reverse().map(([lo, g]) => [`Cấp ${lo} — ${Math.max(...g.map((z) => z.hi))} (${g.length} bãi)`, "KhuLuyenCong:" + lo]), ["Không đi đâu cả ", null]] };
    }
    const g = nhom.get(+id.split(":")[1]) || [];
    return { text: "Xin lựa chọn: ", opts: [...g.map((z) => [`${z.n} (cấp ${z.lo}–${z.hi})`, xeChon(z)]), ["Chọn cấp khác", "KhuLuyenCong"], ["Không đi đâu cả ", null]] };
  }
  if (id === "StationFun") {
    const zs = P.maps.zones.filter((z) => TOWN_KINDS.has(z.kind) && !z.tkBd && (!world || z.id !== world.zone.id)); 
    if (!zs.length) return { text: XE_KHONG, opts: [] };
    return { text: "Xin lựa chọn: ", opts: [...zs.map((z) => [z.n, () => xeThanh(z)]), ["Không đi đâu cả ", null]] };
  }
  if (id === "GotoClearSkillMap") { tayTuy({ viec: "xaPhu" }); return { close: true }; } 
  if (id === "TownPortalFun") {
    const d = hero.diemCu, z = d && P.maps.zones.find((x) => x.id === d.z);
    if (!z) return { text: "Ngươi chưa dùng Thổ Địa Phù — không có địa điểm cũ để trở lại.", opts: [] };
    xeToi(z, [d.x, d.y], !!d.c); 
    return { close: true };
  }
  return null;
}



function chucNangFn(id) {
  if (id.startsWith("soNhapGuide:")) { soNhapGoi(id.slice(12)); return { close: true }; }
  if (id === "soNhapBank") { soNhapGoi("tientrang"); return { close: true }; }
  if (id === "soNhapCitySmith") { soNhapGoi("thoren"); return { close: true }; }
  if (id === "education_collectmeat") { soNhapGoi("thittuoi"); return { close: true }; }
  const soNhapShop = { yboss: "duocsi", tboss: "theren", zboss: "taphoa" };
  if (soNhapShop[id]) { soNhapGoi(soNhapShop[id]); return { close: true }; }
  if (id === "soNhapLongNgu" || id === "education_wushi") {
    soNhapGoi(id === "soNhapLongNgu" ? "longngu" : "vosu");
    return { close: true };
  }
  const L = luat();
  // NPC thêm từ script PC (đợt 12/11): dùng cơ chế có sẵn của web
  if (id === "tanThu2") { tanThu2(); return { close: true }; } // Thần Tiên Tỷ Tỷ: Túi hồi + Thần Hành Phù (cờ nhận riêng, nhân vật cũ cũng nhận được)
  if (id === "tanThu") { tanThuMo(); return { close: true }; } // Thần Tiên Tỷ Tỷ: túi hỗ trợ tân thủ (vũ khí hợp môn phái + Tiên Thảo Lộ)
  if (id === "thuongCap") { thuongCap({ viec: "mo" }); return { close: true }; } // Thần Tiên Tỷ Tỷ Ba Lăng (npchotrotanthu.lua) -> route thưởng thăng cấp
  if (id === "phucDuyenShop") { phucDuyen({ viec: "shop" }); return { close: true }; } // Nông Dân Đảo Đào Hoa (npcdoiphucduyen.lua) -> cửa hàng Phúc Duyên (shop 93)
  if (id === "no") return { close: true }; // lựa chọn "Không giao dịch" của script PC (npc-them cũ: Mã phu, Dược đạo)
  // M3: 4 NPC Tương Dương có bảng hàng thật (route npc-hang) — mở menu / thực hiện một mục
  if (id.startsWith("npcHang|")) { npcHangGoi(id.slice(8)); return { close: true }; }
  if (id.startsWith("npcHangAct|")) { npcHangLam(id); return { close: true }; }
  if (id === "npcKimHoang") { kimHoangMo(); return { close: true }; } // cụm 2: Thợ Kim Hoàng
  if (id === "npcTayLuyen") { tayLuyenMo(); return { close: true }; } // cụm 2: tẩy luyện đồ xanh
  if (id === "npcHuyenTinh") { huyenTinhMo(); return { close: true }; } // cụm 2: ghép Huyền Tinh
  if (id === "npcTinSu") { tinSuMo(); return { close: true }; } // cụm 3: Công Trạng Quan (điểm Tín Sứ)
  if (id.startsWith("npcSuKien|")) { suKienMo(id.slice(10)); return { close: true }; } // cụm 4: NPC sự kiện tháng (thang9..thang12)
  if (id === "npcBang") { bangMo(); return { close: true }; } // cụm 3: bang hội người chơi
  if (id === "npcCongThanh") { congThanhMo(); return { close: true }; } // cụm 3: Công Thành Quan
  if (id === "npcCotCo") { cotCoMo(); return { close: true }; } // cụm 3: Cột Cờ (Chào/Hạ Cờ)
  if (id.startsWith("npcVang|")) { npcVangMo(id.slice(8)); return { close: true }; } // cụm 1: trang bị vàng (vo-danh / truyen-thuyet / vo-song)
  if (id === "NhapMaKichHoat") { nhapMaKichHoat(); return { close: true }; } // Lễ quan Ba Lăng (anh 29/10)
  if (id === "HuyVatPham") { huyVatPham(); return { close: true }; } 
  if (/^MoPassRuong(:|$)/.test(id)) return moPassRuong(id); 
  if (id === "buy_addibox") {
    const gia = (L.ruong || {}).moRong || [], n = hero.ruongMo | 0;
    if (n >= gia.length) return { text: `Thẩm Cửu: Ngươi đã có đủ ${gia.length} rương mở rộng rồi, ta không còn chiếc nào nữa.`, opts: [["Đa tạ", null]] };
    return { text: `Thẩm Cửu: Đây là chiếc rương được làm từ gỗ san hô xanh, có thể cho ngươi bỏ thêm vật phẩm, còn có thể khóa lại một cách an toàn.<enter>Rương mở rộng thứ <color=yellow>${n + 1}<color>: <color=yellow>${gia[n]} Xu<color> (trên người có ${hero.xu | 0} Xu).`,
      opts: [[`Dùng ${gia[n]} Xu để mua.`, () => doItem({ act: "moRuong" })], ["Đắt quá! Lần sau sẽ mua! ", null]] };
  }
  if (id === "box_help") {
    const gia = (L.ruong || {}).moRong || [];
    return { text: `Mỗi nhân vật mua được ${gia.length} rương mở rộng (${gia.join(" / ")} Xu), mỗi rương 60 ô, chức năng như rương ban đầu chỉ không cất được tiền bạc. Mua rồi thì có mật mã bảo vệ trang bị trên người cũng như trong rương: khóa lại thì trang bị trên người không mặc lên cũng như cởi bỏ được, đồng và tiền trong rương không lấy ra được.<enter>Ở rương chứa đồ: nút <color=yellow>Mật mã<color> để thiết lập / đổi mật mã (1 đến 9 chữ số), nút <color=yellow>Khóa<color> để khóa / mở khóa, nút <color=yellow>Rương mở rộng<color> để đổi rương.`, opts: [["Đã hiểu", null]] };
  }

  if (id === "choTroi") {
    const thue = (L.choTroi || {}).thue ?? 20, cap = (L.choTroi || {}).cap ?? 80;


    const huongDan = [
      "Bày bán: mở <color=yellow>Hành trang<color>, bấm <color=yellow>Định giá<color> rồi bấm món muốn bán, nhập giá niêm yết để số tiền bạn nhận. Món sẽ lên sạp.",
      "Bấm <color=yellow>Lời rao<color> để viết chữ trên bảng hiệu (1 đến 16 chữ).",
      `Đứng trong thân hoặc thành (khu vực an toàn), bấm ô <color=yellow>Rao bán<color>: nhân vật ngồi xuống bày bán. Từ cấp <color=yellow>${cap}<color> mới được bày bán.`,
      "Đi luyện công hay thoát game, sạp vẫn mở để một người bán hàng đứng trông sạp thay. Bán được thì tiền vào thẳng hành trang, có dòng báo.",
      `Người mua trả giá niêm yết cộng <color=yellow>${thue}%<color> thuế. Xem hàng: bấm vào người đang bày bán, hoặc mở bảng Chợ Trời bằng nút hộp vàng ở thanh dưới (điện thoại: bảng Giang hồ).`,
      "Trên sạp của mình: bấm món để định giá lại, chuột phải để không bán nữa (món về hành trang).",
    ];
    return { text: `Hàng của các sạp trong thân, trong thành ta đều ghi vào sổ — cần món gì cứ xem, mua ngay tại đây cũng được. Quan phủ thu thuế <color=yellow>${thue}%<color> trên mỗi món bán được.`,
      opts: [["Xem Chợ Trời", () => GW.cho.moBang()], ["Cách bày bán", () => NPCD.talk(huongDan.map((t) => richText(t, hero.name)), 0, null)], ["Không có gì", null]] };
  }
  if (id === "tienTrang") {
    const gia = (L.tienTrang || {}).luongMotXu || 5000000, max = Math.floor((hero.gold || 0) / gia), doi = (n) => () => doItem({ act: "doiXu", n });
    const opts = [...[1, 10, 100].filter((n) => n < max).map((n) => [`Đổi ${n} Xu (${fmtMoney(n * gia)})`, doi(n)]), ...(max > 0 ? [[`Đổi hết: ${max} Xu (${fmtMoney(max * gia)})`, doi(max)],
      ["Chọn số Xu muốn đổi", () => GW.chonSo({ tieuDe: "Đổi Xu", ten: `Có thể đổi tối đa ${max} Xu`, toiDa: max, san: 1, thongTin: (n) => `Cần ${fmtMoney(n * gia)}` }).then((n) => n && doItem({ act: "doiXu", n }))]] : []), ["Nhân tiện ghé qua thôi", null]];
    return { text: `Bán trang bị <color=yellow>${fmtMoney(gia)}<color> lấy 1 Xu (tiền của Kỳ Trân Các).<enter>Trên người ngươi có ${fmtMoney(hero.gold || 0)}, ${hero.xu | 0} Xu.${max > 0 ? "" : "<enter>Ngân lượng mang theo chưa đủ đổi 1 Xu."}`, opts };
  }
  return null;
}


async function vanNhiGoi(viec = "ds", buoc, npc = "van-nhi") {
  const actor = hero;
  try {
    await Net.flush();
    if (hero !== actor) return;
    const response = await Net.vanNhi(actor.slot | 0, { npc, viec, ...(buoc != null ? { buoc } : {}) });
    if (hero !== actor) return;
    applyServer(response);
    if (response.msg) P.hud.msg(response.msg);
    if (GW) GW.refresh(true);
    const text = response.lines.map(line => richText(line, actor.name));
    NPCD.close();
    NPCD.talk(text, 0, () => {
      if (hero === actor && response.action) vanNhiGoi(response.action, response.buoc, npc);
    });
  } catch (error) { if (hero === actor) P.hud.msg(error.loi || error.message); }
}
async function longKhiGoi(viec = "ds", buoc, npc = "funanbing", task = 1002) {
  const actor = hero;
  try {
    await Net.flush();
    if (hero !== actor) return;
    const j = await Net.longKhi(actor.slot | 0, { npc, viec, ...(buoc != null ? { buoc } : {}) });
    if (hero !== actor) return;
    applyServer(j);
    if (world) world.refreshStats(false);
    if (j.msg) P.hud.msg(j.msg);
    NPCD.choose("msgsel", "InfoText", j.text, [...j.options.map(([label, action]) => [label, () => {
      if (hero === actor) longKhiGoi(action, Number(j.nv.taskPc[task]) || 0, npc, task);
    }]), ["Đóng", null]]);
  } catch (e) { if (hero === actor) P.hud.msg(e.loi || e.message); }
}
async function duocDiemGoi(viec = "ds", buoc) {
  const actor = hero;
  try {
    await Net.flush();
    if (hero !== actor) return;
    const j = await Net.duocDiem(actor.slot | 0, { viec, ...(buoc != null ? { buoc } : {}) });
    if (hero !== actor) return;
    applyServer(j);
    if (GW) GW.refresh(true);
    if (j.msg) P.hud.msg(j.msg);
    NPCD.choose("msgsel", "InfoText", j.text, [...j.options.map(([label, action]) => [label, () => {
      if (hero !== actor) return;
      if (action === "shop99") { NPCD.close(); if (GW) GW.openShop(99); }
      else duocDiemGoi(action, j.buoc);
    }]), ["Kết thúc", null]]);
  } catch (e) { if (hero === actor) P.hud.msg(e.loi || e.message); }
}
function soNhapGoi(npc, viec = "ds", buoc, lan) {
  const actor = hero;
  return Net.soNhap(actor.slot | 0, { npc, viec, ...(buoc != null ? { buoc } : {}), ...(lan != null ? { lan } : {}) }).then((j) => {
    if (hero !== actor) return;
    applyServer(j);
    if (j.nv?.skills) { if (world) world.refreshStats(false); skillHud(); quickHud(); }
    if (j.msg) P.hud.msg(j.msg);
    NPCD.choose("msgsel", "InfoText", j.text, [...j.options.map(([label, action]) => [label, () => {
      if (hero === actor) soNhapGoi(npc, action, Number(j.nv.taskPc[1000]) || 0, Number(j.nv.taskPc.meatSeq) || 0);
    }]), ["Kết thúc", null]]);
  }).catch((e) => { if (hero === actor) P.hud.msg(e.loi || e.message); });
}
function xeToi(z, at, chung) {
  if (!moBai(z)) return P.hud.msg(chuaMo(z));
  if (zoneLoad || travelBusy) return;
  const tr = banTruong(z), c = tr != null ? tr : !!chung && laQc(z);
  if(!Net.server){hero.farmZone=z.id;hero.farmChung=c?1:0;return travelAction(at?{kind:'return'}:dichTh({kind:'farm',z:z.id,c:c?1:0})).catch(fail);}
  P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}`); 
  if (tr != null && laQc(z)) P.hud.msg(`Đồi trưởng ${doiTt.truong} đang ở ${z.n} bản ${tr ? "quái chung" : "quái riêng"} — vào cùng bản`);
  if (at) delete hero.diemCu;
  hero.farmZone = z.id; hero.farmChung = c ? 1 : 0;
  gotoZone(z, { ...(at ? { at } : {}), ...(c ? { chung: true } : {}) }).catch(fail);
}

const xeChon = (z) => (laQc(z) && banTruong(z) == null ? "BanBai:" + z.id : () => xeToi(z));

function banTruong(z) {
  if (!doiTt || doiTt.truong === hero.name) return null;
  const L = doiTt.tv.find((x) => x.ten === doiTt.truong);
  return L && L.on && L.zone === z.id ? !!L.c && laQc(z) : null;
}

function xeThanh(z) {
  if (zoneLoad || travelBusy) return;
  if(!Net.server)return travelAction(dichTh({kind:'town',z:z.id})).catch(fail);
  P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}`);
  gotoZone(z).catch(fail);
}


let diXe = null; 
const xaPhuNpc = (w) => { const p=w.player;return w.npcs.filter(n=>Object.values(P.npcDlg?.scripts[n.script]?.nodes||{}).some(node=>node.opts?.some(option=>['WayPointFun','StationFun','TownPortalFun'].includes(option[1])))).sort((a,b)=>ldist(a.x,a.y,p.x,p.y)-ldist(b.x,b.y,p.x,p.y))[0]||null; };
function xeTick() {
  const w = world, p = w.player, d = diXe;
  if (!TOWN_KINDS.has(w.zone.kind) || zoneLoad || travelBusy || p.hp <= 0) return;
  if (!d.t0) d.t0 = performance.now();
  const n = xaPhuNpc(w);
  w.resting = false; if (p.sit) w.sit(false);

  w.holdMove = true; p.target = null;
  if(!n){diXe=null;w.holdMove=false;P.hud.msg('Không tìm thấy Xa phu ở bản đồ này');return;}
  if(ldist(p.x,p.y,n.x,n.y)>70){if(performance.now()-d.t0>=30000){diXe=null;w.holdMove=false;P.hud.msg('Chưa đến được Xa phu — hãy chọn đường đi khác');return;}if(!p.goal)w.walkTo(n.x,n.y);return;}
  diXe = null; w.holdMove = false;

  if (d.sat) { const v = satNv(); if (v && moBai(v.z)) xeSat(v); else P.hud.msg("Trợ Thủ: chưa có nhiệm vụ sát thủ hoặc chưa vào được bãi của boss"); return; }
  const z = P.maps.zones.find((x) => x.id === d.z), c = hero.diemCu;
  if (z && d.thanh) return xeThanh(z);
  if (z) xeToi(z, c && c.z === z.id ? [c.x, c.y] : null, d.c);
}
function treoTick() {
  const A = hero.auto, T = A.treo, w = world, p = w.player;
  // P8 status: the world only reports; autoDrink/treoTick still own the decision.
  w.autoWhy = () => thanh ? `Đang về thành (${thanh.why || thanh.buoc})`
    : treoNghi.thuoc ? 'Thiếu thuốc — về thành'
    : treoNghi.tui ? 'Túi đầy — về thành'
    : treoNghi.nl ? 'Thiếu nội lực — về thành'
    : treoNghi.sua ? 'Trang bị sắp hỏng — về thành' : '';
  if (diXe && w.auto) return xeTick();
  if (!w.auto || p.hp <= 0) return;
  if (treoNghi.phu && phuTrongTui()) treoNghi.phu = false;
  if (FARM_KINDS.has(w.zone.kind) && !thanh) {
    if (T.boss && w.bossGan(false)) return; 
    if (A.veThanh.on && p.hp * 100 < p.hpMax * A.veThanh.pct) return veThanh("sinh lực thấp");

    const conCho = conChoMon(T), kieu = A.nhat.kieu, camMap = kieu === "train", pots = hpPotions(), mpots = mpPotions();
    if (treoNghi.tui && conCho) treoNghi.tui = false;
    if (treoNghi.thuoc && pots > T.thuoc) treoNghi.thuoc = false;
    if (treoNghi.nl && mpots > T.nl) treoNghi.nl = false;
    if (treoNghi.sua && !doSap(T.sua.pct)) treoNghi.sua = false;

    if (T.sua.on && doSap(T.sua.pct)) { const kt = kimTeTui(); if (kt) { if (performance.now() - kimTeLuc > 10000) { kimTeLuc = performance.now(); dungVat(kt); } return; } }
    if (!camMap && T.sua.on && !treoNghi.sua && doSap(T.sua.pct)) return veThanh("trang bị sắp hỏng");
    if ((T.tuiOn || kieu !== "tu") && !treoNghi.tui && !conCho) return veThanh("hành trang sắp đầy");
    if (T.thuocOn && !treoNghi.thuoc && pots <= T.thuoc && T.mua.some((m) => m.on)) return veThanh("sắp hết thuốc");
    if (!camMap && T.nlOn && !treoNghi.nl && mpots <= T.nl && T.mua.some((m) => m.on)) return veThanh("sắp hết thuốc nội lực");
    return;
  }
  if (!thanh || !TOWN_KINDS.has(w.zone.kind)) return;



  w.holdMove = true;
  if (p.target) { p.target = null; p.path = null; }


  if (thanh.buoc === "nghi" && !w.resting) w.resting = true;
  if (performance.now() - thanh.t0 > 180000) { thanh = null; w.holdMove = false; w.resting = false; if (!(bossSauThanh() || TuLam.sauThanh())) veBai(w, true); return; }

  const chayToi = (n, t0) => {
    w.resting = false; if (p.sit) w.sit(false);
    if (n && ldist(p.x, p.y, n.x, n.y) > 80 && performance.now() - t0 < 30000) { if (!p.goal) w.walkTo(n.x, n.y); return true; }
    return false;
  };
  if (thanh.buoc === "di") {
    if (chayToi(shopNpc(w), thanh.t0)) return;
    thanh.buoc = "mua";
    thanh.truoc = { tui: freeCells(), thuoc: hpPotions(), nl: mpPotions() };
    const giu = A.nhat.kieu === "rac" ? giuRac(A.nhat) : null; 
    const owner=hero,prep=thanh;
    doItem({ act: "thanh", ban: T.ban || !!giu, ...(giu ? { giu } : {}), sua: T.sua.thanh, mua: T.mua.filter((m) => m.on).map((m) => [m.k, m.n]), ...(T.cat.on ? { cat: T.cat.giu } : {}) }).then(() => {
      if(hero!==owner||world!==w||thanh!==prep)return;
      for (const m of T.mua) if (m.on && potCount(m.k)) quickAdd(m.k); 
      if (!thanh) return;

      if(T.phu?.on&&tapHoaNpc(w)){thanh.buoc='tapHoa';thanh.t1=performance.now();thanh.giu=giu;return;}
      xongMuaThanh(T,giu);
    });
  } else if(thanh.buoc==='tapHoa'){
    if(chayToi(tapHoaNpc(w),thanh.t1))return;
    const owner=hero,prep=thanh;thanh.buoc='muaPhu';
    doItem({act:'thanh',ban:0,mua:[['townportal:1',T.phu.n]]}).then(()=>{
      if(hero===owner&&world===w&&thanh===prep)xongMuaThanh(T,thanh.giu);
    });
  } else if (thanh.buoc === "ruong") {
    if (chayToi(ruongNpc(w), thanh.t1)) return;
    thanh.buoc = "cat";
    doItem({ act: "catDo", ...(thanh.giu ? { ds: thanh.giu } : {}) }).then(() => { if (thanh) nghiThanh(T); });
  }
}


function veBai(w = world, treo = true, dau = "Đã hồi phục") {

  const oLai = () => { w.holdMove = false; if (treo && world === w && w.auto) toggleAuto(); };
  const T = hero.auto.treo, theoT = T.on && T.bai != null, back = P.maps.zones.find((z) => z.id === (theoT ? T.bai : hero.farmZone));
  const bc = !!back && laQc(back) && (theoT ? !!T.chung : !!hero.farmChung), tenB = back ? back.n + (bc ? " (quái chung)" : "") : ""; 
  if (back && !moBai(back)) { P.hud.msg(`${dau} — ${chuaMo(back)}`); oLai(); }


  else if (back && world.auto && T.phu && T.phu.on && !phuTrongTui()) { P.hud.canh(`Trợ Thủ: không mua được Thổ Địa Phù (túi đầy hoặc thiếu tiền) — ở lại ${world.zone.n}, chưa ra ${tenB}`); oLai(); }
  else if (back && world.auto) { P.hud.msg(`${dau} — đi Xa phu về ${tenB}`); diXe = { z: back.id, t0: 0, c: bc }; }
  else { P.hud.msg(`${dau}${back ? ` — nói chuyện với Xa phu để về ${tenB}` : ""}`); oLai(); }
}

// cao nhất -> { z, c } | null
function xongMuaThanh(T,giu){
  if(giu?giu.length&&ruongNpc(world):T.catDo&&T.ban&&hero.locDo>0&&(hero.bag||[]).some(giuLai)&&ruongNpc(world)){
    thanh.buoc='ruong';thanh.t1=performance.now();thanh.giu=giu;return;
  }
  nghiThanh(T);
}
function tapHoaNpc(w){
  return w.npcs.find(n=>{
    const s=P.npcDlg.scripts?.[n.script];
    return Object.values(s?.nodes||{}).some(nd=>(nd.acts||[]).some(a=>a[0]==='Sale'&&(ItemDB.shops[a[1]]||[]).some(x=>(typeof x==='string'?x:x.k)==='townportal:1')));
  })||null;
}
function baiTreo() {
  const T = hero.auto.treo, z = P.maps.zones.find((x) => x.id === (T.on && T.bai != null ? T.bai : hero.farmZone));
  if (z && moBai(z)) return { z: z.id, c: laQc(z) && (T.on && T.bai != null ? !!T.chung : !!hero.farmChung) };
  const ds = P.maps.zones.filter((x) => FARM_KINDS.has(x.kind) && !x.chiThuyen && moBai(x)).sort((a, b) => b.lo - a.lo);
  return ds.length ? { z: ds[0].id, c: false } : null;
}

function nghiThanh(T) {
  const t = thanh.truoc || {};
  if (!conChoMon(T) && freeCells() <= t.tui) treoNghi.tui = true;
  if (hpPotions() <= T.thuoc && hpPotions() <= t.thuoc) treoNghi.thuoc = true;
  if (mpPotions() <= T.nl && mpPotions() <= t.nl) treoNghi.nl = true;
  if (T.sua.on && doSap(T.sua.pct)) treoNghi.sua = true; 
  thanh.buoc = "nghi"; world.resting = true;
}


const giuLai = (b) => b.n == null && !b.het && !b.dt && !(ItemDB.item(b.k) || {}).ktc && (b.d || []).length >= (hero.locDo | 0);

const giuRac = (N) => { const L = N.loc, co = L && L.on && Object.values(L.ds || {}).some((v) => v.on); return (hero.bag || []).filter((b) => { const d = b.d || []; return b.n == null && (co ? d.length > 0 && hopLoc(L, d) : d.length >= N.dong); }).map((b) => b.u); };

const ruongNpc = (w) => w.npcs.find((n) => n.viec === "ruong") || null;


const banThuoc = (n) => { const s = n.script && P.npcDlg.scripts && P.npcDlg.scripts[n.script]; return !!s && Object.values(s.nodes || {}).some((nd) => (nd.acts || []).some((a) => a[0] === "Sale" && (ItemDB.shops[a[1]] || []).length)); };

const banThuocThat = (n) => { const s = n.script && P.npcDlg.scripts && P.npcDlg.scripts[n.script]; return !!s && Object.values(s.nodes || {}).some((nd) => (nd.acts || []).some((a) => a[0] === "Sale" && (ItemDB.shops[a[1]] || []).some((k) => (ItemDB.item(typeof k === "string" ? k : k.k) || {}).thuoc))); };
const shopNpc = (w) => w.npcs.find(banThuocThat) || w.npcs.find(banThuoc) || null;
let shopTownDs;
function shopTown() {
  const ds = (shopTownDs = shopTownDs || P.maps.zones.filter((z) => TOWN_KINDS.has(z.kind) && zoneNpcs(z).some(banThuoc))), muon = hero && hero.auto && hero.auto.treo ? hero.auto.treo.thanh : 0;
  return ds.find((z) => z.id === muon) || ds.find((z) => z.id === START_ZONE) || ds[0] || townZone() || null;
}

// (may-chu/tu-lam.js)
function moKhoaTuLam(loai) {
  if (!hero) return;
  const t = (hero.tl && hero.tl.gia) || { dt: 10, st: 5 }, gia = loai === "st" ? t.st : t.dt, ten = loai === "st" ? "tự săn Boss Sát thủ" : "tự làm Dã Tẩu";
  if ((hero.xu | 0) < gia) return P.hud.canh(`Cần ${gia} Xu để mở khóa ${ten} hôm nay (trên người có ${hero.xu | 0} Xu)`);
  GW.hoi(`Mở khóa <color=yellow>${ten}<color> cả hôm nay: trừ <color=yellow>${gia} Xu<color>?<enter>Mở rồi dùng cả ngày (tới 0 giờ), tắt bật giữa chừng không mất.`).then((ok) => {
    if (!ok) return;
    Net.tuLam(hero.slot | 0, { viec: "mo", loai }).then((j) => { applyServer(j); if (j.msg) P.hud.msg(j.msg); P.audio.ui("click"); if (TT) TT.render(); })
      .catch((e) => { if (e.ma !== "het-phien") P.hud.canh(e.message); });
  });
}






let bossTheo = 0, bossDi = null, bossVe = 0, bossDaDi = 0;
const bossSong = () => { const b = BossTG.b; return b && !b.ket ? b : null; };
function bossSauThanh() {
  const b = bossSong(), B = hero.auto.boss;
  if (!b || !(bossDi || (B.quay && bossTheo === b.u) || (B.tuDi && bossDaDi === b.u))) return false;
  bossDi = { u: b.u }; bossVe = b.u;
  P.hud.msg(`Trợ Thủ: đi tới boss thế giới ${b.ten} (${b.tenBai}${b.noi ? " " + b.noi : ""})`);
  return true;
}
function bossTick() {
  const w = world; if (!w || !hero || !hero.auto) return;
  const B = hero.auto.boss, b = bossSong(), p = w.player;
  if (!w.auto) { bossDi = null; return; }
  if (b && w.bossGan(false)) bossTheo = b.u;
  if (!b) { 
    bossTheo = 0; bossDi = null;
    if (bossVe && B.veBai && TOWN_KINDS.has(w.zone.kind) && !thanh && !diXe && !zoneLoad) { bossVe = 0; P.hud.msg("Trợ Thủ: boss thế giới đã hết — bán / mua rồi về bãi treo máy"); thanh = { buoc: "di", t0: performance.now(), why: "boss thế giới đã hết" }; }
    else if (bossVe && !TOWN_KINDS.has(w.zone.kind)) bossVe = 0;
    return;
  }

  if (B.tuDi && bossDaDi !== b.u && (hero.lvl || 1) >= B.cap && FARM_KINDS.has(w.zone.kind) && !w.zone.chiThuyen && !thanh && !diXe && !zoneLoad && !camPhu()) {
    bossDaDi = b.u;
    if (veThanh(`boss thế giới ${b.ten} xuất hiện`)) bossVe = b.u;
    return;
  }
  if (!bossDi || thanh || diXe || zoneLoad || p.hp <= 0) return;
  if (bossDi.u !== b.u) { bossDi = null; return; }


  const bm = w.bossGan(false);
  if (bm && ldist(p.x, p.y, bm.x, bm.y) <= w.hdR() * 0.75) { bossDi = null; p.goal = null; p.path = null; return; }
  if (w.zone.id !== b.bai) {
    if (TOWN_KINDS.has(w.zone.kind) && !bossDi.xe) { bossDi.xe = 1; diXe = { z: b.bai, t0: 0, thanh: 1 }; }
    else if (FARM_KINDS.has(w.zone.kind)) veThanh(`đi tới boss thế giới ${b.ten}`);
    return;
  }
  if (!bossDi.den) bossDi.den = performance.now();
  if (performance.now() - bossDi.den > 180000) { P.hud.canh(`Trợ Thủ: 3 phút chưa tới được chỗ boss ${b.ten} — thôi tự đi tới boss`); bossDi = null; return; }
  if (!p.goal && !p.target) w.walkTo(bm ? bm.x : b.x, bm ? bm.y : b.y);
}

function treoStart() {
  const T = hero.auto.treo, z = P.maps.zones.find((x) => x.id === T.bai), tc = !!z && laQc(z) && !!T.chung; 
  if (z && !moBai(z)) return P.hud.msg("Trợ Thủ: " + chuaMo(z));
  if (!world.auto) toggleAuto();
  if (!z || (z.id === world.zone.id && tc === !!world.chung)) return P.hud.msg("Trợ Thủ: treo máy ở " + world.zone.n + (world.chung ? " (quái chung)" : ""));
  const ten = z.n + (tc ? " (quái chung)" : "");
  hero.farmZone = z.id; hero.farmChung = tc ? 1 : 0;



  if (TOWN_KINDS.has(world.zone.kind)) { thanh = { buoc: "di", t0: performance.now(), why: "chuẩn bị treo máy" }; return P.hud.msg(`Trợ Thủ: bán / mua ở ${world.zone.n} rồi đi Xa phu tới ${ten}`); }
  const b = phuTrongTui();
  if (!b) return P.hud.msg("Trợ Thủ: hết Thổ Địa Phù — không về thành đi bãi được (Tạp hóa Ba Lăng bán)");
  thanh = { buoc: "di", t0: performance.now(), why: "đổi bãi treo máy" }; 
  dungPhu(b).then((ok) => { if (!ok) thanh = null; else P.hud.msg(`Trợ Thủ: về thành bán / mua rồi đi Xa phu tới ${ten}`); });
}



function devSave() {
  save();
  if (!hero || !Net.me || !Net.me.admin) return;
  Net.devSync(hero.slot | 0, { lvl: hero.lvl, exp: hero.exp, gold: hero.gold, bag: hero.bag, equip: hero.equip }).then(applyServer)
    .catch((e) => { if (e.ma !== "het-phien") P.hud.msg("Công cụ thử: " + e.message); });
}

setInterval(() => { if (world && hero) save(); }, 30000);
// F9–F16: bảng tiện ích cá nhân (phiên / 7 ngày / hoạt động / điểm danh / bạn bè / tin nhắn / tố cáo) — Ctrl+I
const TIENICH = new TienIch({ msg: (t) => { if (P.hud) P.hud.msg(t); }, slot: () => (hero ? hero.slot | 0 : 0), refresh: () => { if (GW) GW.refresh(true); } });
addEventListener("keydown", (e) => {
  if (!e.ctrlKey || e.altKey || e.metaKey || e.code !== "KeyI") return;
  if (!hero || !Net.me) return;
  e.preventDefault();
  TIENICH.toggle();
});
window.GW_TIENICH = TIENICH;
document.addEventListener("visibilitychange", () => { if (!document.hidden) return; if (world && hero) save(); Net.flush(); });
addEventListener("pagehide", () => { if (world && hero) { save(); Net.leave(hero.slot | 0, true, takePending()); } Net.flush(true); });


function toggleHorse(on) {
  if (!(hero.looks && hero.looks.horse)) { P.hud.setToggle("Horse", false); return P.hud.msg("Chưa có ngựa — mặc ngựa ở trang Trang bị"); }

  if (on && world.player.sit) { P.hud.setToggle("Horse", false); return P.hud.canh("Bạn ngồi xuống rồi, không thể lên ngựa."); }
  if (!world.doiNgua(on)) { P.hud.setToggle("Horse", world.riding()); return P.hud.canh("Bạn quá mệt rồi không thể tiếp tục lên hoặc xuống ngựa."); }
  save();
  P.hud.msg(on ? "Lên ngựa" : "Xuống ngựa");
}


function nguaThanh() {
  const w = world, p = w.player;
  if (!w.auto || !(diXe || bossDi || TuLam.toiT || (thanh && (thanh.buoc === "di" || thanh.buoc === "ruong"))) || !TOWN_KINDS.has(w.zone.kind) || p.hp <= 0 || p.sit || w.resting) return;
  if (!w.riding() && hero.looks && hero.looks.horse && p.path && p.path.length) w.doiNgua(true);
}




const HTD = "potion:44", LE_BAO_HTD = "ms:2527";
const tuDungLuc = new Map();
let tuDungDang = false;
function tuDungTick() {
  const w = world, A = hero.auto.dung, t = performance.now();
  if (!w || !w.auto || tuDungDang || w.player.hp <= 0 || zoneLoad) return;
  const conBuff = (b) => ((hero.buff || {})[b] || 0) - (performance.now() - buffLuc) / 1000 > 0;
  const thu = (k, lam, duoc) => {
    if (t < (tuDungLuc.get(k) || 0)) return false;
    tuDungLuc.set(k, t + 30000); tuDungDang = true;
    lam().finally(() => { tuDungDang = false; if (!duoc()) tuDungLuc.set(k, performance.now() + 300000); });
    return true;
  };

  for (const r of A.ds || []) {
    const D = r.on && (ItemDB.item(r.k) || {}).dung; if (!D || D.loai !== "trangThai" || conBuff(D.buff)) continue;
    if (laVatTk(r.k) && !TongKim.laTo()) continue; 
    const it = (hero.bag || []).find((x) => x.k === r.k && x.n > 0);
    if (it && thu(r.k, () => dungVat(it), () => conBuff(D.buff))) return;
  }
  const lb = A.leBao.on && !potCount(HTD) && (hero.bag || []).find((x) => x.k === LE_BAO_HTD);
  if (lb) thu(LE_BAO_HTD, () => dungVat(lb, { n: A.leBao.n }).then(() => { if (potCount(HTD)) quickAdd(HTD); }), () => potCount(HTD) > 0);
}








const DOI_GAN = 600;
let doiTt = null, doiLuc = 0;
const moiDaHoi = new Set(), moiLuc = new Map(), moiTuVao = new Set();
function doiApply(d) {
  doiTt = d && d.tv ? d : null;
  if (world) world.coDoi = !!(doiTt && doiTt.mo && doiTt.truong === hero.name); 
  if (world) world.doiTen = doiTt ? new Set(doiTt.tv.map((x) => x.ten).filter((n) => n !== hero.name)) : null; 
  for (const t of (d && d.bao) || []) P.hud.msg(t); 
  const cho = [];
  for (const m of (d && d.moi) || []) {
    if (!hero) break;
    if (!moiDaHoi.has(m.id)) {
      moiDaHoi.add(m.id);
      const D = hero.auto.doi;


      if (D.tuVao && !D.truong && world && world.auto && !(world.pk && world.pk()) && (!doiTt || doiTt.tv.length < 2)) { moiTuVao.add(m.id); doiLam({ viec: "nhan", id: m.id }); continue; } 
      if (document.body.classList.contains("dt") && !(doiTt && doiTt.tv.length > 1)) P.hud.msg(`${m.tu} mời bạn gia nhập nhóm của họ`); 
    }
    if (!moiTuVao.has(m.id)) cho.push(m);
  }
  if (hero) P.hud.moiDoi(cho, !!(doiTt && doiTt.tv.length > 1));
  if (GW && GW.teamFill) GW.teamFill(doiTt);
}




function moiTraLoi(m, v) { P.audio.ui("click"); if (m && v) moiGui(m, v); }
function moiGui(m, v) { if (!P.hud.moiCon(m.id)) { if (v !== "an") P.hud.msg("Lời mời đã hết hạn"); return; } P.hud.boMoi(m.id); if (v !== "an") doiLam({ viec: v, id: m.id }); }

function doiLam(b, im) {
  if (!hero) return Promise.resolve(null);
  return Net.doi(hero.slot | 0, b).then((j) => { doiApply(j.doi); if (j.msg && !im) P.hud.msg(j.msg); return j; })
    .catch((e) => { if (e.ma !== "het-phien" && !im) P.hud.msg(e.message); return null; });
}



const gdDaHoi = new Set();
function gdApply(g) {
  const mo = !!(g && g.mo);
  if (!!P.hud.toggles.Exchange !== mo) P.hud.setToggle("Exchange", mo);
  if (world) world.gdCo = g && g.p ? 2 : mo ? 1 : 0;
  for (const t of (g && g.bao) || []) P.hud.msg(t);
  for (const x of (g && g.xin) || []) {
    if (gdDaHoi.has(x.id) || !GW) continue;
    gdDaHoi.add(x.id);
    GW.hoi(`<color=yellow>${x.tu}<color> hy vọng cùng với bạn giao dịch`, "Đồng ý", "Từ chối").then((ok) => gdLam({ viec: ok ? "nhan" : "tuChoi", id: x.id }));
  }
  if (GW) GW.giaoDichVe(g && g.p);
}
function gdLam(b) {
  if (!hero) return Promise.resolve(null);
  return Net.giaoDich(hero.slot | 0, b).then((j) => { if (j.tui || j.nv) applyServer(j); gdApply(j.gd); if (j.msg) P.hud.msg(j.msg); return j; })
    .catch((e) => { if ('gd' in e) gdApply(e.gd); if (e.ma !== "het-phien") P.hud.msg(e.message); return null; });
}


function menuNguoi(o, cx, cy) {
  document.querySelector(".jx-menu")?.remove();
  const m = document.createElement("div");
  m.className = "jx-menu jx-nguoi";
  const sap = sapCuaTen(o.name); 
  m.innerHTML = `<div class="dau">${esc(o.name)}${o.lvl ? ` — cấp ${o.lvl}` : ""}</div>${sap ? `<div data-v="sap">Xem sạp</div>` : ""}<div data-v="gd">Giao dịch${o.gd === 1 ? "" : o.gd === 2 ? " <small>(đang giao dịch)</small>" : " <small>(chưa mở giao dịch)</small>"}</div><div data-v="doi">Tổ đội</div><div data-v="xem">Xem trang bị</div>`;
  m.onclick = (e) => {
    const d = e.target.closest("[data-v]"); if (!d) return;
    m.remove(); P.audio.ui("click");
    if (o.tkb) return menuBot(o, d.dataset.v); 
    if (d.dataset.v === "sap") GW.cho.xemSap(sap.k);
    else if (d.dataset.v === "xem") xemTrangBi(o.name);
    else if (d.dataset.v === "gd") gdLam({ viec: "xin", ten: o.name }); else doiLam({ viec: "moi", ten: o.name });
  };
  popup(m, { left: cx, top: cy, bottom: cy }, "down");
}



function menuBot(o, v) {
  const H = o.H || {};
  if (v === "xem") return GW && GW.soiDo({ name: o.name, lvl: o.lvl | 0 || H.lvl || 1, sex: H.sex === "f" ? "f" : "m", series: H.series | 0, fac: H.fac ?? null, start: H.start || {}, attr: H.attr || {},
    equip: Object.fromEntries(Object.entries(H.equip || {}).filter(([, it]) => it && it.k).map(([s, it]) => [s, { ...it }])) });
  if (v === "gd") return P.hud.msg(`${o.name} chưa mở giao dịch.`);
  if (v === "doi") { P.hud.msg(`Đã gửi lời mời tới ${o.name}`); setTimeout(() => P.hud.msg(`${o.name} cự tuyệt lời mời của nhóm Bạn!`), 1500 + Math.random() * 2500); }
}


function xemTrangBi(ten) {
  if (!hero || !GW) return;
  Net.xemDo(hero.slot | 0, ten).then((j) => GW.soiDo(j.nv)).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}




const SAP_HINH = ["passerby063_3", "passerby072_2", "passerby074_4"]; 

function baoChoTin(t, lan = 0) { if (P.hud.el) P.hud.msg(t, MAU_TIN.tien); else if (lan < 60) setTimeout(() => baoChoTin(t, lan + 1), 500); }
const SAP_GAN = 40;
let sapLuc = 0;
function choLam(b) {
  if (!hero) return Promise.resolve(null);
  return Net.cho(hero.slot | 0, b).then((j) => {
    applyServer(j);
    if (j.msg) P.hud.msg(j.msg);
    for (const t of j.bao || []) P.hud.msg(t);
    return j;
  }).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); return null; });
}

function moSap(on) {
  const w = world; if (!w || !hero) return Promise.resolve(null);
  if (on && w.riding()) { P.hud.msg("Trong lúc cỡi ngựa hoặc đang giao dịch với tổ đội không thể sắp đặt!"); return Promise.resolve(null); }
  const p = w.player;
  return choLam({ viec: "mo", on: on ? 1 : 0, bai: w.zone.id, x: Math.round(p.x), y: Math.round(p.y) }).then((j) => {
    if (j && on && world === w) { p.path = null; p.goal = null; w.sit(true); }
    if (j) { choV.v = 0; sapLuc = 0; } 
    return j;
  });
}

function sapNhan(w, ds) { w.sapDs = ds || []; sapTick(true); }

const sapCuaTen = (ten) => (world && world.sapDs && world.sapDs.find((s) => s.ten === ten)) || null;



const RUONG_HINH = "passerby202";
let ruongDs = [];
function ruongNhan(ds) { ruongDs = Array.isArray(ds) ? ds : []; ruongDat(); }
function ruongDat() {
  const w = world; if (!w) return;
  const co = new Set();
  for (const [id, bai, x, y] of ruongDs) {
    if (bai !== w.zone.id) continue;
    co.add(id);
    if (!w.npcs.some((q) => q.rtb === id)) { w.npcs.push({ t: Math.random() * 2, dir: 4, kind: "npc", role: "talk", rtb: id, type: RUONG_HINH, name: "Rương Thần Bí", x, y }); P.npc.ensure(RUONG_HINH, "stand1").catch(() => {}); }
  }
  if (w.npcs.some((q) => q.rtb && !co.has(q.rtb))) w.npcs = w.npcs.filter((q) => !q.rtb || co.has(q.rtb));
}
let ruongOpening = false;
async function moRuongTb(id) {
  if (!hero || !world || ruongOpening) return;
  const h=hero,w=world,until=performance.now()+10000;
  let ownsPulse=false;ruongOpening=true;
  try {
    // Finish an older movement heartbeat before publishing the arrival point.
    while(pulsing) {
      if(performance.now()>until) throw new Error("Đang cập nhật vị trí, hãy thử mở rương lại sau");
      await new Promise(resolve=>setTimeout(resolve,25));
      if(hero!==h||world!==w) return;
    }
    pulsing=true;ownsPulse=true;
    const p=w.player;
    const daNhan=Net.tinId!=null;
    const position=await Net.pulse(h.slot|0,{z:w.zone.id,x:p.x,y:p.y},{bai:w.zone.id});
    if(hero!==h||world!==w) return;
    receivePulse(position,w,w.zone.id,daNhan);
    const j=await Net.ruongTb(h.slot|0,id);
    if(hero!==h||world!==w) return;
    applyServer(j);if(j.msg)P.hud.msg(j.msg,MAU_TIN.tien);if(GW)GW.refresh(true);
  } catch(e) {if(e.ma!=="het-phien")P.hud.canh(e.message);}
  finally {if(ownsPulse){pulsing=false;nhipLuc=performance.now();}ruongOpening=false;}
}

function sapTick(ngay) {
  const w = world, t = performance.now();
  if (!w || !w.sapDs || (!ngay && t - sapLuc < 300)) return;
  sapLuc = t;
  const bang = new Map(), giu = new Set();
  for (const s of w.sapDs) {
    const minh = s.ten === hero.name, chu = minh ? w.player : w.others.get(s.ten);
    if (chu && (minh ? chu.sit : chu.act === "sit") && ldist(chu.x, chu.y, s.x, s.y) <= SAP_GAN) { bang.set(s.ten, s.qc); continue; }
    giu.add(s.k);
    let n = w.npcs.find((q) => q.sap === s.k);
    if (!n) { n = { t: Math.random() * 2, dir: 4, kind: "npc", role: "talk", sap: s.k, type: SAP_HINH[(s.hinh | 0) % SAP_HINH.length], x: s.x, y: s.y }; w.npcs.push(n); P.npc.ensure(n.type, "stand1").catch(() => {}); }
    Object.assign(n, { name: `Sạp của ${s.ten}`, qc: s.qc, x: s.x, y: s.y });
  }
  if (w.npcs.some((q) => q.sap && !giu.has(q.sap))) w.npcs = w.npcs.filter((q) => !q.sap || giu.has(q.sap));
  w.bangHieu = bang;
}
function doiTick() {
  const w = world, D = hero.auto.doi, t = performance.now();
  if (!w || !w.auto || !D.tuMoi || t - doiLuc < 3000 || (w.pk && w.pk())) return; 
  doiLuc = t;
  if (doiTt && (doiTt.truong !== hero.name || doiTt.tv.length >= (doiTt.toiDa || 8))) return; 


  const thanh = TOWN_KINDS.has(w.zone.kind);
  if (thanh && (!w.map.anBits || w.player.an)) return;
  const p = w.player, trong = new Set((doiTt ? doiTt.tv : []).map((x) => x.ten)), xa = (e) => ldist(p.x, p.y, e.x, e.y);
  const o = [...w.others.values()].filter((e) => !trong.has(e.name) && xa(e) <= DOI_GAN && t - (moiLuc.get(e.name) ?? -1e9) > 60000 && !(thanh && w.map.an(e.x, e.y))).sort((a, b) => xa(a) - xa(b))[0];
  if (!o) return;
  moiLuc.set(o.name, t);
  doiLam({ viec: "moi", ten: o.name, tu: 1 }, true); 
}



function theoCua(w) {
  const D = hero && hero.auto && hero.auto.doi;
  if (!D || !w.auto || !(D.theo.on || D.cungMuc) || (w.pk && w.pk())) return null; 
  const truong = doiTt && doiTt.truong !== hero.name ? doiTt.truong : null;
  const o = D.theo.on ? w.others.get(D.theo.ten || truong || "") : null, L = D.cungMuc && truong ? w.others.get(truong) : null;
  if (!o && !L) return null;
  const b = L && L.buf[L.buf.length - 1], muc = !!b && b.fight && b.tx != null;
  return { ...(o ? { theo: 1, x: o.x, y: o.y } : { x: L.x, y: L.y }), ...(L ? { cung: 1 } : {}), ...(muc ? { tx: b.tx, ty: b.ty, ...(b.uid ? { uid: b.uid } : {}) } : {}) };
}

function applyBright() { cv.style.filter = P.settings.bright === 50 ? "" : `brightness(${(0.5 + P.settings.bright / 100).toFixed(2)})`; }


const devOn = () => DEV_ON || !!(Net.me && Net.me.admin);
const dev = new DevTool({
  P, world: () => world, hero: () => hero, save: devSave, gotoZone, zones: mainZones, snapCam, msg: (t) => P.hud.msg(t),
  applyLooks: () => world && world.applyLooks(),

  skillList: () => (GW ? GW._skillList(hero) : []), refreshWin: () => GW && GW.refresh(true), openSkills: () => GW && (P.win.get("skills").show(), GW.refresh(true)),

  uyThac: (b) => Net.devUyThac(hero.slot | 0, b).then((j) => { applyServer(j); if (j.uyThac) baoUyThac(j.uyThac); else if (!b.xem) P.hud.msg("Không ủy thác được (bãi không còn / chưa đủ cấp / hết giờ trong ngày)"); return j.trangThai; }),
  farmZones: () => P.maps.zones.filter((z) => FARM_KINDS.has(z.kind) && !z.chiThuyen),

  hoatDong: (hd, b) => Net.devHoatDong(hero.slot | 0, { hd, ...b }).then((j) => (hd === "dt" ? xuLyDaTau(j) : hd === "st" ? xuLySatThu(j) : hd === "va" ? xuLyVa(j) : hd === "vd" ? (ViemDe.xuLy(j), j)
    : hd === "onl" || hd === "pd" ? (applyServer(j), (j.tin || []).forEach((t) => P.hud.msg(t.replace(/<color=?\w*>/g, ""))), j) : xuLyPld(j)).dev),
  pldLich: () => pldLich, laThuyen: () => !!world && laThuyen(world.zone), vaSong: () => (world && laAi(world.zone) ? world.mobs.filter((m) => m.va && m.alive).length : null),

  bossTg: (b) => Net.call("POST", "boss-tg", b).then((j) => { if (j && "b" in j) BossTG.capNhat(j.b); return j; }),
  viTri: () => { const p = world.player, c = P.hud.mmMap && P.hud.mmMap.toClient ? P.hud.mmMap.toClient(p.x, p.y) : [0, 0]; return { bai: world.zone.id, x: Math.round(p.x), y: Math.round(p.y), X: c[0], Y: c[1] }; },
  bossDs: () => (P.bossTg && P.bossTg.ds ? P.bossTg.ds.map((b) => [b.tpl, b.ten]) : []), bossTt: () => BossTG.b,

  sanNhim: (b) => Net.call("POST", "san-nhim", b).then((j) => { if (j && "s" in j) SanNhim.capNhat(j.s); return j; }), nhimTt: () => SanNhim.s,


  tongKim: (b) => Net.tongKimQt(b), tkTt: () => TongKim.tomTat(),
  tkVao: () => tongKimNpc({ viec: "mo" }, { name: "Mộ binh quan" }), 
  tkMo: (o) => {
    const w = world; if (!w) return Promise.reject(new Error("Chưa vào game"));
    const trai = TongKim.chonDoanh(w); 
    if (!trai) return Promise.reject(new Error("Bãi này không đủ chỗ đặt 2 doanh trại — sang bãi rộng hơn"));
    return Net.tongKimQt({ viec: "mo", bai: w.zone.id, trai, ...o });
  },
  phongHoa: (b) => Net.phongHoaQt(b).then((j) => { if (j && j.s) PhongHoa.lich = j.s; return j; }), phTt: () => (PhongHoa.p && PhongHoa.p.u ? PhongHoa.p : PhongHoa.lich), phVao: () => phVao(),
  nhimQuanh: (n) => { const p = world.player, L = []; for (let i = 0; i < n; i++) { const c = world.spotNear(p.x, p.y, 160, 380); if (c) L.push([world.zone.id, Math.round(c[0]), Math.round(c[1])]); } return L; },
});

const qt = new QuanTri({
  me: () => Net.me, msg: (t) => P.hud.msg(t),
  hoi: (html, ok, huy) => (GW ? GW.hoi(html, ok, huy) : Promise.resolve(false)),
  factions: () => P.factions || [],
  facName: (fac, series) => (fac == null ? `Vô Môn Phái (${["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"][series | 0]})` : (P.factions.find((x) => x.id === fac) || {}).n || String(fac)),
  soiDo: (nv) => GW && GW.soiDo(nv),

  tipMon: (it, e) => GW && hero && GW._showTip(it, e, undefined, undefined, undefined, { ...hero, equip: {}, ten: "nhật ký", o: -1 }), anTip: () => GW && GW._hideTip(),
});


const OPEN_BTN = { status: "Status", items: "Items", skills: "Skills", friend: "Friend", team: "Team", Tong: "Faction", ChatRoomList: "ChatRoom", ItemEx: "ItemEx", tasknote: "Task", NewTask: "Task" };
const OPEN_VI = { battlereport: "Chiến báo", battlestart: "Chiến trường", battlerecord: "Chiến tích", battlerank: "Xếp hạng chiến trường", equipupgrade: "Nâng cấp trang bị",
  PlayerNpc: "Ẩn / hiện NPC", MissleSame: "Hiệu ứng võ công", VisiblePlayer: "Ẩn / hiện người chơi", Chara: "Xem nhân vật người khác", Item: "Xem đồ người khác",
  Skill: "Xem võ công người khác", Talk: "Mật đàm", Attack: "Tấn công người chơi", Follow: "Đi theo", Call: "Gọi", Select: "Chọn người chơi", BossFightReport: "Chiến báo trận" };
const SWITCH_BTN = { horse: "Horse", sit: "Sit", trade: "Exchange", pk: "PK" };
const ZOOMS = [1, 1.25, 1.5, 1.75, 2];
const SCENE_SIZES = { auto: null, "1280x720": [1280, 720], "1600x900": [1600, 900], "1920x1080": [1920, 1080] };
let keys = null, zoom = 1, lastTodo = {};
let sceneSize = "auto";
function setSceneZoom(value) {
  if (!world || value === zoom || !ZOOMS.includes(value)) return;
  zoom = value;
  snapCam();
  P.hud.msg(`Phóng cảnh ×${zoom}`);
}
function setSceneSize(value) {
  if (!Object.hasOwn(SCENE_SIZES, value) || value === sceneSize) return;
  sceneSize = value;
  resize();
  if (world) snapCam();
}
function toggleFullscreen() {
  if (!document.fullscreenEnabled) return;
  const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  return change.catch(() => P.hud.msg("Trình duyệt không thể đổi chế độ toàn màn hình."));
}
const todoMsg = (k, t) => { const now = performance.now(); if (now - (lastTodo[k] || 0) > 3000) { lastTodo[k] = now; P.hud.msg(t); } };


function showHelp() { if (GW) GW.openGiupDo(); }

const tinChuaXem = () => (P.tin || []).filter((t) => (t.id | 0) > ((hero && hero.auto && hero.auto.tinXem) | 0));
function daXemTin() {
  const m = Math.max(0, ...(P.tin || []).map((t) => t.id | 0));
  if (hero && hero.auto && (hero.auto.tinXem | 0) < m) { hero.auto.tinXem = m; save(); }
  if (GW) GW.datTinMoi(false);
}
const keyAct = {
  open(n, key) {
    if (n === "options") return P.win.get("options").toggle();
    if (n === "help") return showHelp();
    if (n === "map") return P.hud._mmButton("SwitchBtn"); 
    if (n === "FullScreen") return toggleFullscreen();
    if (OPEN_BTN[n]) return GW.toggle(OPEN_BTN[n]);
    todoMsg(key, `${key}: ${OPEN_VI[n] || n} — chưa có`);
  },
  toggle(n, key) {
    if (SWITCH_BTN[n]) return $(`#jxhud [data-k="${SWITCH_BTN[n]}"]`).click(); 
    if (n === "showplayername" || n === "showplayerlife") {
      const k = n === "showplayername" ? "showName" : "showLife";
      P.settings[k] = !P.settings[k]; saveSettings();
      return P.hud.msg(`${k === "showName" ? "Hiện tên nhân vật" : "Hiện thanh máu"}: ${P.settings[k] ? "Bật" : "Tắt"}`);
    }
    if (n === "run") return todoMsg(key, `${key}: nhân vật luôn chạy (đã bỏ đi bộ)`);
    todoMsg(key, `${key}: ${n} — chưa có`);
  },
  focusChat: () => $("#jxhud .jx-input").focus(),
  clearChat: () => P.hud.clearChat(),
  skill() {}, 
  useItem: (i) => quickUse(i, false, true),
  phrase(i) { const t = (P.hud.M.phrases || [])[i]; if (t) P.hud.chat(P.hud.channel, hero.name, t, true); },

  move(d) { const p = world.player, a = (d * Math.PI) / 4, R = 160; world.clickGround(p.x - Math.sin(a) * R, p.y + (Math.cos(a) * R) / 2); },
  turn(s) { const p = world.player; if (p.act === "stand" || p.act === "sit") p.dir = (p.dir + s + 8) % 8; },
  zoom(s) { const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + s)); setSceneZoom(ZOOMS[i]); },
  exit: () => leaveGame(),

  screenshot() {
    const d = new Date(), z = (n) => String(n).padStart(2, "0"), name = `VLIdle_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`;
    cv.toBlob((b) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); P.hud.msg("Chụp cảnh: " + name); });
  },
  todo: (t) => todoMsg(t, t),
};
function toggleAuto() { world.auto = !world.auto; if (world.auto) { world.neo = [world.player.x, world.player.y]; world.tamDung = false; } P.hud.setAuto(world.auto); P.hud.msg("Tự đánh: " + (world.auto ? "Bật" : "Tắt")); P.audio.ui("click"); }


function toggleSound() { const m = !P.audio.muted; P.audio.setMuted(m); P.settings.muted = m; saveSettings(); P.hud.msg("Âm thanh: " + (m ? "Tắt" : "Bật")); }
addEventListener("keydown", (e) => {
  if (LOADING.on) { e.preventDefault(); return; } 
  if (!world || !keys || document.activeElement.matches("input, select, .jx-display *")) return;
  const plain = !e.ctrlKey && !e.altKey && !e.shiftKey;
  if (e.code === "Space" && plain) { e.preventDefault(); return toggleAuto(); }
  if (e.code === "KeyM" && e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); return toggleSound(); }
  if (e.code === "Backquote" && plain && devOn()) { e.preventDefault(); return dev.toggle(); }
  if (e.code === "F10" && plain && Net.me && Net.me.admin) { e.preventDefault(); return qt.toggle(); } 
  if (e.code === "KeyK" && plain && TT) { e.preventDefault(); return TT.toggle(); } 
  if (e.code === "Escape" && plain && GW) { e.preventDefault(); return GW.esc(); } 
  if (e.code === "PrintScreen") return; // Windows chỉ gửi keyup cho PrintScreen
  keys.handle(e);
});
addEventListener("keyup", (e) => { if (world && e.code === "PrintScreen" && document.activeElement.tagName !== "INPUT") keyAct.screenshot(); });


let vw = 0, vh = 0, dpr = 1, sceneLeft = 0, sceneTop = 0;








const RS_NAC = 0.15, RS_MIN = 1, RS_THAP = 30;
let rs = 1, rsXau = 0, rsCho = null;
function resize() {
  dpr = Math.min(dprToiDa(), window.devicePixelRatio || 1); vw = innerWidth; vh = innerHeight;   // M5: đồ họa thấp -> DPR 1
  const pixel = canPixel(dpr, window.devicePixelRatio || 1);
  cv.classList.toggle("pixel", pixel);
  datPixel(pixel);
  const size = document.body.classList.contains("dt") ? null : SCENE_SIZES[sceneSize];
  if (size) {
    const fit = Math.min(1, vw / size[0], vh / size[1]);
    vw = Math.round(size[0] * fit);
    vh = Math.round(size[1] * fit);
  }
  sceneLeft = Math.floor((innerWidth - vw) / 2);
  sceneTop = Math.floor((innerHeight - vh) / 2);
  cv.style.width = size ? vw + "px" : "";
  cv.style.height = size ? vh + "px" : "";
  cv.style.left = size ? sceneLeft + "px" : "";
  cv.style.top = size ? sceneTop + "px" : "";
  cv.width = Math.round(vw * dpr * rs); cv.height = Math.round(vh * dpr * rs);
}
function rsTick(f, jsMs) {
  const tk = !!(world && TongKim.laTo()), han = khungNenNay() || (DT && DT.on && DT.khung && DT.khung <= RS_THAP); 
  let moi = rs;
  if (!tk) { moi = 1; rsXau = 0; }
  else if (!han && f < RS_THAP && jsMs < 500 / f) { if (++rsXau >= 6) { rsXau = 0; moi = Math.max(RS_MIN, Math.round((rs - RS_NAC) * 100) / 100); } }
  else rsXau = 0;
  if (moi !== rs) rsCho = moi; 
}
addEventListener("resize", resize); resize();



function camTarget() {
  const p = world.player, m = world.map, W = vw / zoom, H = vh / zoom, px = Math.round(p.x), py = Math.round(p.y);
  const cx = m.w <= W ? (m.w - W) / 2 : Math.max(0, Math.min(m.w - W, px - W / 2));
  const cy = m.h <= H ? (m.h - H) / 2 : Math.max(0, Math.min(m.h - H, py - H * (DT ? DT.neoY() : 0.55))); 
  return [Math.round(cx), Math.round(cy)];
}
function snapCam() { [cam.x, cam.y] = camTarget(); }




const scenePoint = (e) => [e.clientX - sceneLeft, e.clientY - sceneTop];
const mouseAt = (e) => { const [x, y] = scenePoint(e); return [x / zoom + cam.x, y / zoom + cam.y]; };
cv.addEventListener("pointerdown", (e) => { mouseC = scenePoint(e); mouseAct(e); });


const CHAM_GIU = 450;
let chamNguoi = null;
function mouseAct(e) {
  if (!world || (e.button !== 0 && e.button !== 2)) return;
  const name = (e.ctrlKey ? "Ctrl+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey ? "Shift+" : "") + (e.button ? "RButton" : "LButton");
  const cmd = (keys && keys.cmdOf(name)) || (e.button ? "" : "Mouse_Action()");

  if (GW && GW.holding && e.button === 0) return (DT && DT.on) || GW.gdMo ? GW.drop() : throwHeld();



  const chamDt = DT && DT.on && e.pointerType === "touch";
  const [x, y] = mouseAt(e), n = chamDt ? null : world.npcAt(x, y), m = n ? null : world.mobAt(x, y), d = n || m || chamDt ? null : world.dropAt(x, y);

  const tay = DT && DT.on && e.pointerType === "touch" && e.button === 0 && !d && /^Mouse_Action/.test(cmd);
  const o = tay ? (!m ? world.otherAt(x, y) || world.botAt(x, y) : m.tkb && !m.tkq ? m : null) : null; 
  if (o) {
    if (chamNguoi) clearTimeout(chamNguoi.t);


    const danh = !!(o.tkb && o.alive && world.mobs.includes(o)); if (danh) world.clickMob(o);
    const c = (chamNguoi = { id: e.pointerId, o, cx: e.clientX, cy: e.clientY, x, y, danh });
    c.t = setTimeout(() => { if (chamNguoi !== c) return; chamNguoi = null; if (navigator.vibrate) navigator.vibrate(12); menuNguoi(o, c.cx, c.cy); }, CHAM_GIU);
    return;
  }

  const sapO = /^Mouse_Action/.test(cmd) && !n && !m && !d && !chamDt && world.bangHieu && world.bangHieu.size ? world.otherAt(x, y) : null, sapK = sapO && world.bangHieu.has(sapO.name) && sapCuaTen(sapO.name);
  if (sapK) return GW.cho.xemSap(sapK.k);
  if (/^Mouse_Action/.test(cmd)) { if (n) world.clickNpc(n); else if (m) world.clickMob(m); else if (d) world.clickDrop(d); else { world.clickGround(x, y); world.clickFx = { x, y, at: world.time }; holdStart(e); } }
  else if (/^Mouse_Force1/.test(cmd)) { if (!world.useRight(m, x, y) && m) world.clickMob(m); } 
  else if (/^Mouse_Force0/.test(cmd)) world.useLeft(m, x, y); 
  else if (/^Mouse_Force/.test(cmd)) { if (m) world.clickMob(m); }
  else if (/^Mouse_Menu/.test(cmd)) { const k = world.otherAt(x, y) || world.botAt(x, y); if (k) menuNguoi(k, e.clientX, e.clientY); } // + bot Tống Kim (anh 06/11)
  else if (cmd) todoMsg(name, `${name}: ${{ Mouse_Say: "mật đàm", Mouse_PartnerAction: "đồng hành", Mouse_Emote_Menu: "biểu cảm" }[cmd.replace(/\(.*$/, "")] || cmd} — chưa có`);
}

function chamNguoiXong(e, keo) {
  const c = chamNguoi; if (!c || e.pointerId !== c.id) return false;
  if (keo && Math.hypot(e.clientX - c.cx, e.clientY - c.cy) <= 10) return true;
  clearTimeout(c.t); chamNguoi = null;
  if (e.type === "pointercancel") return true;
  if (c.danh && !keo) return true; 
  if (c.o.tkb && c.o.alive && world.mobs.includes(c.o) && !keo) { world.clickMob(c.o); return true; } 
  world.clickGround(c.x, c.y); world.clickFx = { x: c.x, y: c.y, at: world.time };
  if (keo) holdStart({ button: 0, pointerId: c.id, clientX: e.clientX, clientY: e.clientY });
  return true;
}
cv.addEventListener("contextmenu", (e) => e.preventDefault());






const HOLD_T = 0.15, HOLD_MIN = 12;
let hold = null;
function holdStart(e) {
  if (e.button !== 0) return;
  const [cx, cy] = scenePoint(e);
  hold = { id: e.pointerId, cx, cy, at: performance.now() };
  try { cv.setPointerCapture(e.pointerId); } catch {}
  world.holdMove = true;
}
function holdEnd() {
  if (!hold) return;
  hold = null;
  if (!world) return;
  world.holdMove = false;
  if (world.auto) { const p = world.player; p.goal = null; p.path = null; p.manual = false; world.neo = [p.x, p.y]; }
}
function holdTick(now) {
  if (!hold || now - hold.at < HOLD_T * 1000 || hold.thang) return; 
  hold.at = now; world.holdMove = true; 
  const p = world.player; if (p.hp <= 0 || p.dash || p.sit || (p.once && p.target && p.target.alive) || p.cast || p.queueSelf) return;
  const x = hold.cx / zoom + cam.x, y = hold.cy / zoom + cam.y;
  if (ldist(p.x, p.y, x, y) < HOLD_MIN) return; 
  if (p.goal && ldist(p.goal[0], p.goal[1], x, y) < 6 && p.path && p.path.length) return;
  world.clickGround(x, y);
}







const JOY_R = 120, JOY_DI = 150, JOY_DOAN = [1, 0.6, 0.3], JOY_GOC = [0, 0.26, -0.26, 0.52, -0.52, 0.79, -0.79, 1.05, -1.05, 1.31, -1.31, 1.57, -1.57];
function joyMove(d) {
  if (!world) return;
  if (!d) { if (hold && hold.id === "joy") { holdEnd(); const p = world.player; p.goal = null; p.path = null; } return; }
  if (!hold || hold.id !== "joy") { holdEnd(); hold = { id: "joy", at: 0 }; world.holdMove = true; }
  const p = world.player, M = world.map;
  hold.cx = (p.x - cam.x) * zoom + d[0] * JOY_R; hold.cy = (p.y - cam.y) * zoom + d[1] * JOY_R; hold.thang = false;


  p.once = null; p.queueAt = null;



  if (p.hp > 0) { p.talkTo = null; p.target = null; p.loot = null; }
  if (p.hp <= 0 || p.dash || p.sit || p.cast || p.queueSelf) return;
  for (const f of JOY_DOAN) for (const a of JOY_GOC) {
    if (f < 1 && Math.abs(a) > 1.06) continue; 
    const c = Math.cos(a), s = Math.sin(a), ux = d[0] * c - d[1] * s, uy = d[0] * s + d[1] * c, k = (JOY_DI * f) / (Math.hypot(ux, 2 * uy) || 1), x = p.x + ux * k, y = p.y + uy * k;
    if (M.walkable(x, y) && M.clear(p.x, p.y, x, y)) { p.talkTo = null; p.target = null; p.loot = null; p.goal = [x, y]; p.path = [[x, y]]; p.manual = true; hold.thang = true; return; }
  }
}
cv.addEventListener("pointerup", (e) => { if (chamNguoiXong(e)) return; if (hold && e.pointerId === hold.id) holdEnd(); });
cv.addEventListener("pointercancel", (e) => { if (chamNguoiXong(e)) return; if (hold && e.pointerId === hold.id) holdEnd(); });
cv.addEventListener("lostpointercapture", (e) => { if (hold && e.pointerId === hold.id) holdEnd(); });
addEventListener("blur", holdEnd);

let curMob = null, mouseC = null; 
cv.addEventListener("pointermove", (e) => {
  mouseC = scenePoint(e);
  if (!world) return;
  if (chamNguoi && chamNguoiXong(e, true)) return;
  if (hold && e.pointerId === hold.id) {
    [hold.cx, hold.cy] = mouseC;
    if (e.button === 2 && e.buttons & 2) mouseAct(e); 
    if (!(e.buttons & 1)) holdEnd(); 
  }
  const [x, y] = mouseAt(e), nn = world.npcAt(x, y), on = nn ? (nn.obj ? 8 : 2) : world.mobAt(x, y) ? 1 : world.dropAt(x, y) ? 3 : 0; 
  if (on !== curMob) { curMob = on; cv.style.setProperty("--jxcur", P.hud.cursorCss(on)); }
});







const STEP = 1 / 30, CATCHUP = 120;
let simAt = 0, rafAt = 0;
function simulate(now) {
  if (!simAt) simAt = now;
  const gap = (now - simAt) / 1000, vang = (luat().uyThac || {}).vangGiay || 90;
  let el = (gap > vang ? 0 : Math.min(CATCHUP, gap)) * P.dev.speed; 
  simAt = now;
  if(travelBusy||travelQueue?.pending)return;


  let uong = 0;
  while (el > 1e-6) { const d = Math.min(STEP, el); world.update(d); el -= d; if (hudMounted && (uong += d) >= 0.25) { uong = 0; autoDrink(); } }
}
let looping = false, veLuc = 0;



const KHUNG_NEN = [20, 10, 0];
let khungNen = 20, coFocus = document.hasFocus();
try { const v = localStorage.getItem("vl_khungNen"); if (v != null && KHUNG_NEN.includes(+v)) khungNen = +v; } catch {}
addEventListener("focus", () => { coFocus = true; });
addEventListener("blur", () => { coFocus = false; });
function datKhungNen(v) { if (!KHUNG_NEN.includes(v)) return; khungNen = v; try { localStorage.setItem("vl_khungNen", String(v)); } catch {} }

const khungNenNay = () => (!coFocus && khungNen && !(DT && DT.on && !DT.mt) ? khungNen : 0);


let rafDem = 0, rafMoc = 0, rafHz = 0;
function loop(now) {
  if (!world) { looping = false; return; }
  rafDem++;
  if (now - rafMoc >= 1000) { if (now - rafMoc < 2000) rafHz = Math.round((rafDem * 1000) / (now - rafMoc)); rafDem = 0; rafMoc = now; }


  const kDt = DT && DT.on && DT.khung ? DT.khung : 0, kNen = khungNenNay(), kh = kNen && (!kDt || kNen < kDt) ? kNen : kDt; 
  if (kh && now - veLuc < 1000 / kh - 3) { requestAnimationFrame(loop); return; }
  veLuc = now;
  rafAt = now;
  holdTick(now);
  const tL = performance.now();
  simulate(now);
  fps.logic += performance.now() - tL; 
  snapCam();
  if (rsCho != null) { rs = rsCho; rsCho = null; resize(); } 
  ctx.setTransform(dpr * rs * zoom, 0, 0, dpr * rs * zoom, 0, 0);
  const t0 = performance.now();
  world.draw(ctx, cam, vw / zoom, vh / zoom);
  fpsTick(now, performance.now() - t0);
  hud();
  const p = world.player;
  P.hud.drawMinimap({ player: p, mobs: world.mobs, others: world.others.values(), path: p.path, dong: world.dongMinh, tk: TongKim.laTo() && TongKim.st ? { phe: TongKim.st.phe, pheNguoi: TongKim.pheNguoi } : null }); 
  if (DT) DT.tick();
  requestAnimationFrame(loop);
}

const fpsEl = document.createElement("div");
fpsEl.id = "fps";
// UI-8 (anh 16/11): bỏ dòng đo FPS khỏi màn hình (fpsEl chỉ còn là nơi ghi số, không gắn vào trang)
const fps = { n: 0, at: 0, draw: 0, logic: 0 };
let fpsLast = 0;
function fpsTick(now, drawMs) {
  fps.n++; fps.draw += drawMs;
  if (!fps.at) fps.at = now;
  if (now - fps.at < 500) return;
  const f = (fps.n * 1000) / (now - fps.at);
  fpsLast = Math.round(f); 

  rsTick(f, (fps.logic + fps.draw) / fps.n);
  fpsEl.textContent = `FPS ${Math.round(f)} · ${(1000 / f).toFixed(1)} ms · logic ${(fps.logic / fps.n).toFixed(1)} ms · vẽ ${(fps.draw / fps.n).toFixed(1)} ms · quái ${world.mobs.filter((m) => m.alive).length}`
    + (rs < 1 ? ` — nút ${Math.round(rs * 100)}%` : "")
    + (khungNenNay() ? ` · cửa sổ không dùng: tải đa ${khungNen}` : "") + (rafHz && rafHz < 30 ? ` — trình duyệt chỉ cho ${rafHz} lần / giây` : "");
  fpsEl.classList.toggle("low", f < 30);
  fps.n = 0; fps.draw = 0; fps.logic = 0; fps.at = now;
  datFps();
}



let fpsDuoi = false;
function datFps() {
  if (!hudMounted || !fpsEl.textContent || !fpsEl.isConnected) return;
  const b = P.hud.top.getBoundingClientRect(), can = 4 + fpsEl.offsetWidth + 6 - b.left, duoi = can > 0 || (fpsDuoi && can > -30);
  if (duoi !== fpsDuoi) { fpsDuoi = duoi; P.hud.datLech(duoi ? FPS_CAO : 0); }
  fpsEl.style.top = duoi ? Math.ceil(b.bottom) + 1 + "px" : "";
}
const FPS_CAO = 15;
addEventListener("resize", datFps);
henGio(() => {
  const now = performance.now();
  if (world && now - rafAt > 400) { simulate(now); hud(); }
  if (world && now - rafAt > 1000) { fpsEl.textContent = "FPS 0 · trang ẩn (không vẽ, game vẫn chạy)"; fps.at = 0; fps.n = 0; fps.draw = 0; }
}, 250);

let mocNhan = null;
function hud() {
  if (!hudMounted) return; 
  if (GW) GW.refresh();
  P.hud.tickInfo(performance.now());

  if (!!P.hud.toggles.Sit !== !!world.player.sit) P.hud.setToggle("Sit", !!world.player.sit);
  const riding = world.riding(); 
  if (!!P.hud.toggles.Horse !== riding) P.hud.setToggle("Horse", riding);
  autoDrink(); quickHud(); if (!TongKim.laTo()) treoTick(); if (!laPh(world.zone) && !TongKim.laTo()) { bossTick(); TuLam.tick(); } nguaThanh(); tuDungTick(); doiTick(); sapTick(); cooldownHud(); trangThaiHud(); nhiemVuHud(); pldTick(); vaTick(); ViemDe.tick(); if (QuaiChung.w && QuaiChung.w === world) QuaiChung.tick();
  world.phTuDanh = laPh(world.zone) && phO(); 
  if (PhongHoa.w && PhongHoa.w === world) { PhongHoa.tick(); phMuaTick(); } PhongHoa.ve(world);
  TongKim.tick(); 

  if (GW && GW.storeOpen) { const p0 = world.player; if (!world.npcs.some((n) => n.viec === "ruong" && ldist(p0.x, p0.y, n.x, n.y) <= 220)) GW.W.get("store").hide(); }
  (mocNhan = mocNhan || new MocNhanPanel(P)).update(world, false, !!(GW && GW.W.get("shop").visible)); 
  const p = world.player, need = P.chr.exp[hero.lvl - 1] || 1;
  P.hud.update({ lvl: hero.lvl, life: p.hp, lifeMax: p.hpMax, mana: p.mp, manaMax: p.mpMax, stamina: p.st, staminaMax: p.stMax, exp: hero.exp || 0, expMax: need, rank: hangCap ?? "?" });
}

// ---------- lưu ----------

const fmtN = (n) => Math.round(n).toLocaleString("vi-VN");
function loadSettings() { try { return { ...SETTINGS_DEF, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return { ...SETTINGS_DEF }; } }
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(P.settings)); } catch {} }




function boCuc(viec) {
  const H = P.hud;
  if (!hero || !hero.auto) return;
  if (viec === "bat") H.keoBang(true);
  else if (viec === "tat") return H.boCucDoi() ? GW.hoi("Lưu bố cục các bảng vừa kéo?", "Lưu", "Không lưu").then((ok) => boCuc(ok ? "luu" : "huy")) : boCuc("huy");
  else if (viec === "luu") { hero.auto.boCuc = H.boCucNay(); save(); H.datBoCuc(hero.auto.boCuc); H.keoBang(false); H.msg("Đã lưu bố cục màn hình — lần sau vào lại nhân vật này vẫn giữ"); }
  else if (viec === "huy") { H.datBoCuc(hero.auto.boCuc); H.keoBang(false); }
  else if (viec === "macDinh") { H.boCucMacDinh(); if (!H.dangKeo) { hero.auto.boCuc = {}; save(); H.datBoCuc({}); H.msg("Đã trả bố cục màn hình về mặc định"); } }
  if (TT && TT.w.visible) TT.render();
}

function save() {
  if (!hero) return;
  hero.last = Date.now();
  if (world && !zoneLoad) hero.tuDanh = world.auto ? 1 : 0; 
  if (world && world.player && !zoneLoad) hero.viTri = { z: world.zone.id, x: Math.round(world.player.x), y: Math.round(world.player.y), ...(world.chung ? { c: 1 } : {}) }; 
  Net.save(hero);
}
function loadSlot(i) { const h = Net.me && Net.me.nv[i]; return h && h.v === 1 && h.name ? fixLooks(JSON.parse(JSON.stringify({ ...h, slot: i }))) : null; }


function fixLooks(h) {


  const LOST = { 10: "Hoa Sơn", 11: "Võ Hạn", 12: "Tiêu Dao" };
  const f = h.fac != null && P.factions ? P.factions.find((x) => x.id === h.fac) : null;
  if (h.fac != null && P.factions && !f) { h.lostFac = LOST[h.fac] || `mã ${h.fac}`; h.fac = null; h.facKey = null; delete h.camp; delete h.rank; h.skills = {}; h.books = []; h.skPts = null; }
  else if (f) {
    const ok = new Set([...f.skills, ...soNhapSkills(h, P.skillDb)]), lost = new Set([...Object.keys(h.skills || {}).map(Number), ...(h.books || [])].filter((id) => !ok.has(id))).size;
    if (lost) { h.lostSkills = lost; h.skills = Object.fromEntries(Object.entries(h.skills || {}).filter(([id]) => ok.has(+id))); h.books = (h.books || []).filter((id) => ok.has(id)); h.skPts = null; }
  }
  const L = h.looks || {};
  if (L.helm === 1 && L.armor === 1 && L.weapon === 1 && !L.horse && !L.mantle) h.looks = {};
  return h;
}


if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) window.VL = { P, taiAnhTaoNv, get world() { return world; }, get hero() { return hero; }, get cam() { return cam; }, get zoom() { return zoom; }, get npcd() { return NPCD; }, get gw() { return GW; }, get dev() { return dev; }, get dt() { return DT; }, get tt() { return TT; }, get va() { return VaDoi; }, get vdd() { return VdDoi; }, get vde() { return ViemDe; }, get sn() { return SanNhim; }, get net() { return Net; }, get tl() { return TuLam; }, get bt() { return BossTG; }, get bd() { return { bossDi, bossTheo, bossVe, bossDaDi, thanh, diXe }; }, satThu: (b) => satThu(b), tayTuy: (b) => tayTuy(b), doi: (b) => doiLam(b), get ph() { return PhongHoa; }, get tk() { return TongKim; }, phVao: () => phVao(), phongHoaVe: (n) => phongHoaVe(n), phVeThanh: () => phVeThanh(), diBai: (id, at, chung) => gotoZone(P.maps.zones.find((z) => z.id === id), { at, ...(chung ? { chung: true } : {}) }) };

boot();

// hook kiểm thử (không dùng trong gameplay)
window.__hero = () => hero;
window.__world = () => world;
// CHỈ khi mở bằng ?test=1: cho automation vào thẳng một bãi (bỏ qua vaoDuoc/moBai) để kiểm trận thật
// (Tống Kim 380, Viêm Đế…) — không có trên bản chơi thường vì không truyền ?test.
if (/[?&]test=1\b/.test(location.search)) {
  // đếm để chẩn đoán đường sát thương quái cảnh (world.hit → trung → gửi mcv)
  window.__mcv = { world: 0, trung: 0, gui: 0, layNhip: 0 };
  // gửi tin qua kênh tức thời (WS) để kiểm Tống Kim/Phong Hỏa bằng browser — chỉ ?test=1
  window.__tkGui = (o) => Net.wsGui(o);
  // trạng thái Phong Hỏa cho kiểm thử (không lộ ra bản chơi thường)
  // trạng thái Quái chung cho kiểm thử (bãi chung)
  window.__qc = () => ({
    laTo: !!(QuaiChung.p && QuaiChung.w && QuaiChung.w.chung),
    chu: QuaiChung.p ? QuaiChung.p.chu : null,
    cap: QuaiChung.p ? QuaiChung.p.cap : null,
    laChu: !!(QuaiChung.laChu && QuaiChung.laChu()),
    ten: hero ? hero.name : null,
    mob: QuaiChung.mob ? QuaiChung.mob.size : -1,
    hp: QuaiChung.mob ? [...QuaiChung.mob.entries()].slice(0, 5).map(([u, m]) => [u, Math.round(m.hp), Math.round(m.hpMax)]) : [],
  });
  // trạng thái Vượt Ải cho kiểm thử (bãi của bậc đang mở)
  window.__vaGoi = (b) => vuotAi(b || { viec: "xem" });
  window.__va = () => {
    const D = hero && hero.va && hero.va.dang;
    return {
      laTo: !!(VaDoi.p && VaDoi.w && VaDoi.w.zone.id === VaDoi.p.bai),
      solo: !!D,
      id: VaDoi.p ? VaDoi.p.id : D ? D.cap : null,
      cap: D ? D.cap : VaDoi.p ? VaDoi.p.cap : 0,
      dot: D ? D.dot : VaDoi.p ? VaDoi.p.dot : 0,
      tong: D ? D.tong : VaDoi.p ? VaDoi.p.tong : 0,
      giet: VaDoi.p ? VaDoi.p.giet : 0,
      ket: D ? D.ket : VaDoi.p ? VaDoi.p.ket : null,
      mob: VaDoi.mob ? VaDoi.mob.size : -1,
      hp: VaDoi.mob ? [...VaDoi.mob.entries()].slice(0, 5).map(([u, m]) => [u, Math.round(m.hp), Math.round(m.hpMax)]) : [],
    };
  };
  // trạng thái Săn Nhím cho kiểm thử (bãi 37)
  window.__snThuong = null;
  window.__sn = () => ({
    co: !!(SanNhim && SanNhim.s),
    u: SanNhim && SanNhim.s ? SanNhim.s.u : null,
    tpl: SanNhim && SanNhim.s ? SanNhim.s.tpl : null,
    lv: SanNhim && SanNhim.s ? SanNhim.s.lv : null,
    dem: SanNhim && SanNhim.s ? SanNhim.s.dem : 0,
    ket: SanNhim && SanNhim.s ? SanNhim.s.ket : null,
    ds: SanNhim && SanNhim.s ? SanNhim.s.ds.slice(0, 4) : [],
  });
  // trạng thái Viêm Đế cho kiểm thử (bãi 853)
  window.__vdGoi = (b) => ViemDe.goi(b || { viec: "mo" });
  window.__vd = () => ({
    laTo: !!(VdDoi && VdDoi.p && VdDoi.w && VdDoi.w.zone.id === VdDoi.p.bai),
    id: VdDoi && VdDoi.p ? VdDoi.p.id : null,
    dot: VdDoi && VdDoi.p ? VdDoi.p.dot : 0, tong: VdDoi && VdDoi.p ? VdDoi.p.tong : 0,
    giet: VdDoi && VdDoi.p ? VdDoi.p.giet : 0, ket: VdDoi && VdDoi.p ? VdDoi.p.ket : null,
    mob: VdDoi && VdDoi.mob ? VdDoi.mob.size : -1,
    hp: VdDoi && VdDoi.mob ? [...VdDoi.mob.entries()].slice(0, 6).map(([u, m]) => [u, Math.round(m.hp), Math.round(m.hpMax)]) : [],
  });
  window.__ph = () => ({    laTo: !!(PhongHoa && PhongHoa.laTo && PhongHoa.laTo()),
    p: PhongHoa && PhongHoa.p ? { u: PhongHoa.p.u, pha: PhongHoa.p.pha, ket: PhongHoa.p.ket, diem: PhongHoa.p.diem, dich: PhongHoa.p.dich, nguoi: PhongHoa.p.nguoi } : null,
    mob: PhongHoa && PhongHoa.mob ? PhongHoa.mob.size : -1,
    hp: PhongHoa && PhongHoa.hpSv ? [...PhongHoa.hpSv.entries()].slice(0, 6) : [],
    uids: PhongHoa && PhongHoa.mob ? [...PhongHoa.mob.keys()].slice(0, 12) : [],
    ws: !!Net.wsOk, cho: PhongHoa && PhongHoa.cho ? PhongHoa.cho.size : -1,
    giet: PhongHoa && PhongHoa.p && PhongHoa.p.me ? PhongHoa.p.me.giet : 0,
  });
  window.__diBai = (id, opt) => {
    const z = P.maps.zones.find((x) => x.id === (Number(id) | 0));
    if (!z) return null;
    return gotoZone(z, opt || {}).then(() => ({ id: world.zone.id, n: world.zone.n, mob: world.mobs.length, chung: !!world.chung }));
  };
  // Mở thẳng trận Tống Kim (bãi 380) / Phong Hỏa (bãi 580) để kiểm bằng browser
  window.__tkVaoBai = async () => {
    const z = P.maps.zones.find((x) => Number(x.id) === 380);
    if (!z) return null;
    await gotoZone(z, { chung: true });
    await new Promise((r) => setTimeout(r, 1500));
    const w = world;
    return { zone: w.zone.id, ten: w.zone.n, tk: !!w.tk, bot: w.tk && w.tk.bot ? w.tk.bot.length : 0 };
  };
  window.__phVaoBai = async () => {
    const id = Number((P.phongHoa && P.phongHoa.bai) || 580);
    const z = P.maps.zones.find((x) => Number(x.id) === id);
    if (!z) return null;
    // đăng ký trận như bấm nút của NPC (client thật nhận `nv` từ API rồi mới vào được bãi)
    {
      const r = await fetch("/api/phong-hoa", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ viec: "vao", o: CS.sel | 0, test: 1 }) }).then((x) => x.json()).catch(() => null);
      if (r && r.nv) { hero.ph = r.nv.ph || hero.ph; if (r.nv.viTri) hero.viTri = r.nv.viTri; }
    }
    await gotoZone(z, { chung: true });
    await new Promise((r) => setTimeout(r, 1500));
    const w = world;
    return { zone: w.zone.id, ten: w.zone.n, laTo: !!(PhongHoa.laTo && PhongHoa.laTo()), u: PhongHoa.p && PhongHoa.p.u };
  };
}


