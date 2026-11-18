// Kh��i ����ng game: tải kho web -> ����ng nhập m�y chủ chung -> m�n chọn nh�n vật (3 �, như bản 2) -> [� tr��ng: chọn server -> tạo
import {nextTkAttack} from './tk-attack.js';
// nh�n vật] -> v�o b�i train; v�ng lặp vẽ / cập nhật; HUD. Nhân vật lưu tr�n m�y chủ (src/game/net.js ��� anh ch��t 24/10: 10 người
// chơi chung 1 m�y chủ; M5 l�m c�y khi tắt m�y).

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
import { HuongDan } from "./huongdan.js"; // Hư��ng dẫn hoạt ����ng: l��ch, giờ, y�u cầu, tra cứu (anh 05/11)
import { NhomZalo } from "./nhomzalo.js"; // khung m� QR nh�m Zalo (anh 09/11)
// G0: Phân Thân đã gỡ khỏi client (tính năng chưa mở trên bản web) — không import phanthan.js nữa. // Ph�n Th�n: thu� ph�n th�n của người chơi kh�c (anh 05/11 ��� khung Ki��u 2)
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
import { ViemDe, VdDoi, laVd } from "./viemde.js"; // Vi�m Đế Bảo T�ng (anh 04/11 ��� may-chu/viem-de.js)
import { QuaiChung } from "./quaichung.js";
import { TuLam } from "./tulam.js";
import { PhongHoa } from "./phonghoa.js";
import { TongKim, laZoneTk } from "./tongkim.js"; // T��ng Kim b�i thử ��� bot + PK (anh 05/11 ��� ��ợt 1, ch�� quản tr�� m��); ��ợt 2 (06/11): trận thật �� chiến trường 380 Xung phong ��� anh 06/11 chọn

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
const SLOT_N = 3, SLOT_PTR = "vlidle.slot"; // � ��ang chọn: nh�� theo m�y
// c�i ��ặt của m�y (kh�ng theo nh�n vật)
// bright / music / sound: thanh trượt 0..100 của cửa s�� T�y chọn (50 = ���� s�ng g��c; nhạc 45, tiếng 70 = mặc ����nh của audio.js)
// showName / showLife: ph�m F7 / F8 của client (hi��n t�n / thanh m�u tr�n ��ầu nh�n vật)
const SETTINGS_KEY = "vlidle.settings", SETTINGS_DEF = { mobShadow: true, bright: 50, music: 45, sound: 70, showName: true, showLife: false, muted: false, hieuUngNguoi: true };
// g�i 1 server (assets/server.json ��� tools/build-server-packs.mjs) ch�� hi��n ���ng server ��� (P.only)
const SERVERS = [
  { id: 1, n: "Đồ xanh", d: "Chơi Đồ xanh thuần + ngựa cổ điển tại Siêu Quang. Lối chơi nguyên bản." },
  { id: 2, n: "Hoàng Kim", d: "Thêm Đồ Hoàng Kim môn phái, An Bang, Định Quốc…, Bạch Kim môn phái." },
  { id: 3, n: "Tất cả", d: "Mọi trang bị của client: Thanh Câu, Kim Đao, Bạch Hổ, Xích Lân…, ngựa mới." },
];
const SERIES = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
const SERIES_COL = ["#f3d35b", "#6fd46a", "#5fb8ff", "#ff6a3a", "#c8965a"]; // m�u t�n theo h�� (bản 2 js/core.js)
const ACTS = ["NormalStand1", "FightStand", "NormalRun", "FightRun", "Attack1", "Attack2", "Magic", "Wound", "Die", "SitDown"]; // Magic: thi ph�p (v� c�ng CharAnimId 11)

const P = {}; // kho ��� tải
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
  dangKySW(); // service worker: giữ file assets/ ��� tải trong tr�nh duy��t (src/sw.js ��� anh 28/10)
  const msg = (s) => ($("#load-msg").textContent = s);
  const j = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); });
  // tải kho h�nh: c�ng m�n chờ v��i ����i bản ���� (anh 27/10 "Đồng bộ") ��� thanh tải theo s�� kho ��� tải xong
  const L = LOADING.start(null, "Đang lấy dữ liệu từ máy chủ…");
  try {
    msg("Đang lấy dữ liệu từ máy chủ…");
    const [jx, npc, maps, mons, chr, skills, audio, ui, hud, win, mobstats, fx, revive, maplist, full, npcDlg, skIcons, mapNpcs, skillTip, pack, , roi, vc, vatBanDo, trangThai, npcThem, pldData, satData, vaData, ttData, lkData, tinData, bcData, btgData, phData] = await Promise.all([
      JxChar.load("assets/web/jxchar/"), NpcPack.load("assets/web/npc/"), j("assets/web/map/map.json"),
      j("assets/data/monsters.json"), j("assets/data/char.json"), j("assets/web/skill/skills.json"), GameAudio.load(), j("assets/ui/ui.json"), Hud.load(), UiWins.load(),
      j("assets/data/mobstats.json"), // ch�� s�� qu�i theo cấp ��� chạy script cấp qu�i của client (tools/build-mob-stats.mjs)
      FxPack.load(), // hi��u ứng tr�ng ���n (tools/build-fx-pack.mjs)
      j("assets/data/revive.json"), // ��i��m h��i sinh của client (tools/build-revive.mjs)
      j("assets/data/maplist.json"), // thiết lập bản ���� của client: h�� qu�i��� (tools/build-maplist.mjs)
      j("assets/web/map/full/index.json").catch(() => null), // bản ���� dựng nguy�n từ client (tools/build-client-map.mjs) ��� c� th�� chưa dựng
      j("assets/data/npcdialog.json"), // h��i thoại NPC tiếp dẫn 10 ph�i ��� chạy script client (tools/build-npc-dialogs.mjs)
      j("assets/web/icon/skill-icons.json"), // icon v� c�ng của client (tools/build-client-icons.mjs)
      j("assets/data/mapnpcs.json").catch(() => null), // NPC ��ặt tr�n bản ���� ��� dữ li��u m�y chủ (tools/build-map-npcs.mjs)
      j("assets/web/skill/tip.json").catch(() => null), // � xem chi�u như client (tools/build-skill-tip.mjs)
      j("assets/server.json").catch(() => null), // g�i 1 server (tools/build-server-packs.mjs): { server } ��� game-moi kh�ng c� file n�y
      ItemDB.load(), // kho ���� + ch�� s�� g��c + bảng d�ng xanh: ch�� s�� nh�n vật t�nh theo ���� ��ang mặc ngay khi v�o game
      RoiPack.load().catch(() => null), // ���� + tiền rơi tr�n ��ất (cong-cu/dung-vat-roi.mjs)
      VoCongPack.load().catch(() => null), // v� c�ng trong trận (cong-cu/dung-vo-cong.mjs) ��� chưa dựng th� ch�� ���n thường
      j("assets/data/vat-ban-do.json").catch(() => null), // vật ��ặt tr�n bản ���� th�nh: rương chứa ���� (cong-cu/dung-vat-ban-do.js)
      j("assets/ui/trang-thai.json").catch(() => null), // h�ng bi��u tượng trạng th�i như client (cong-cu/dung-trang-thai.mjs)
      j("assets/data/npc-them.json").catch(() => null), // NPC game th�m: M� phu, Tiền trang Ba L��ng (anh 27/10)
      j("assets/data/phong-lang-do.json").catch(() => null), // Phong L��ng Đ��: ch�� Xa phu thả, cập bờ Bắc, tr�n thuyền (cong-cu/dung-phong-lang-do.mjs)
      j("assets/data/sat-thu.json").catch(() => null), // Boss S�t thủ: 160 boss ��� b�i, ch�� ��ứng, mẫu qu�i (cong-cu/dung-sat-thu.mjs)
      j("assets/data/vuot-ai.json").catch(() => null), // Vượt Ải: 28 ���m qu�i m��i bậc, ����i h�nh, ch�� v�o / về (cong-cu/dung-vuot-ai.mjs)
      j("assets/data/tay-tuy.json").catch(() => null), // Đảo Tẩy Tủy: ch�� v�o / về, cọc thử (cong-cu/dung-tay-tuy.mjs)
      j("assets/data/luyen-ky-nang.json").catch(() => null), // ���� luy��n cần m��i cấp của chi�u luy��n 90 / 120 (cong-cu/dung-luyen-ky-nang.mjs ��� anh 29/10)
      j("assets/data/tin-cap-nhat.json").catch(() => null), // tin cập nhật cho người chơi (Esc ��� Tin cập nhật ��� anh 29/10; viết tay)
      j("assets/ui/bieu-cam.json").catch(() => null), // bi��u cảm chat như client (cong-cu/dung-bieu-cam.mjs ��� anh 31/10)
      j("assets/data/boss-tg.json").catch(() => null), // boss thế gi��i: danh s�ch Boss Ho�ng Kim (cong-cu/dung-boss-tg.mjs ��� thẻ Boss TG của c�ng cụ thử)
      j("assets/data/phong-hoa.json").catch(() => null), // Phong Hỏa Li�n Th�nh: 3 ��ường, ch�� sinh qu�n, ��ại doanh (cong-cu/dung-phong-hoa.mjs ��� anh 04/11)
    ].map((p) => L.track(p, 1)));
    if (npcThem && npcDlg) Object.assign(npcDlg.scripts, npcThem.scripts || {});
    themXaPhuTayTuy(npcDlg); themLeQuan(npcDlg);
    BieuCam.nap(bcData);
    P.bossTg = btgData;
    P.phongHoa = phData; PhongHoa.D = phData;
    if (full) mergeFullMaps(maps, hud, full);
    alignZoneLevels(maps.zones, maplist);
    if (skillTip) setTextColors(skillTip.colors); // t�n m�u <color=���> của chữ client = bảng m�u engine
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
    datLuyen(P.skillDb, P.factions); // chi�u luy��n (s�ch 90 / 120 c� cờ luy��n) ��� rules.js LUYEN
    P.audio.setVolume("music", P.settings.music / 100); P.audio.setVolume("sfx", P.settings.sound / 100); if (P.settings.muted) P.audio.setMuted(true); applyBright();
    // con trỏ chu��t của client (assets/ui/hud/cursor) cho cả trang; tr�n qu�i ����i sang con trỏ tấn c�ng
    document.documentElement.style.setProperty("--jxcur", P.hud.cursorCss(0));
    document.body.classList.add("jxcur");
    keys = new Hotkeys(P.hud.M.hotkeys, keyAct);
  } catch (e) { L.end(); msg("Lỗi: " + e.message + " — mở game bằng Chay_Game.bat (node chay-game.js)"); return; }
  addEventListener("pointerdown", () => P.audio.unlock(), { capture: true });
  addEventListener("keydown", () => P.audio.unlock(), { capture: true });
  // tải sẵn ảnh m�n chọn m�y chủ / chọn nh�n vật / tạo nh�n vật ���� hi��n ngay
  for (const u of ["chon-may-chu/selectsever.webp", "entry-redesign/character-courtyard.webp", "tao_nv/newchar.webp", ...Object.values(P.ui.focus).map((x) => x.file)]) new Image().src = "assets/ui/" + u;
  Net.onLost = kicked;
  // boss thế gi��i (bosstg.js ��� anh 31/10): trạng th�i qua k�nh tức thời; c�u b�o thư��ng như tin kinh nghi��m / tiền + khung kết quả (windows.js ketQuaBoss)
  Net.wsNghe("btg", (m) => BossTG.capNhat(m.b));
  Net.wsNghe("rtb", (m) => ruongNhan(m.ds)); // Rương Thần B� (may-chu/ruong-tb.js ��� anh 03/11): rương ��ang c�, mọi b�i
  Net.wsNghe("snh", (m) => SanNhim.capNhat(m.s)); // S��n Nh�m B�o Ph� (sannhim.js ��� anh 03/11): nh�m, m�u chung, s�� con m�nh ��� bắt h�m nay
  Net.wsNghe("mcv", (m) => QuaiCanh.capNhat(m.s)); // qu�i canh c�y nhi��m vụ V� L�m Minh Chủ (quaicanh.js ��� anh 03/11): m�u chung, chết / s��ng lại
  // chi�u của người kh�c c�ng b�i (anh 31/10): vẽ lại �� m�y m�nh nếu bật Trợ Thủ ��� Kh�c "Hiệu ứng chiêu của người khác" (m�y yếu tắt ��i), người
  // ��� ��ứng trong 1200 quanh m�nh
  Net.wsNghe("chieu", (m) => {
    const w = world; if (!w || P.settings.hieuUngNguoi === false || !hero || m.ten === hero.name) return;
    const e = m.pt != null ? [...w.ptKhac.values()].find((c) => c.chu === m.ten && c.so === m.pt) : w.others.get(m.ten); // pt: chi�u của ph�n th�n người ��� (Ph�n Th�n ��� anh 05/11)
    if (!e || ldist(e.x, e.y, w.player.x, w.player.y) > 1200) return;
    w.chieuAo(m.id, m.lv, e, [m.px - m.x + e.x, m.py - m.y + e.y]);
  });
  BossTG.api = { msg: (t, k) => (k === "canh" ? P.hud.canh(t) : P.hud.msg(t, MAU_TIN[k])), bao: (h) => GW && GW.bao(h), ketQua: (ds) => GW && GW.ketQuaBoss(ds), tenMon: (k) => (ItemDB.item(k) || {}).n || k, fmt: fmtSo };
  SanNhim.api = { msg: (t, k) => P.hud.msg(t, MAU_TIN[k]), canh: (t) => P.hud.canh(t), tenMon: (k) => (ItemDB.item(k) || {}).n || k, fmt: fmtSo };
  // Trợ Thủ tự l�m nhi��m vụ ng�y (tulam.js ��� anh 03/11): ��i lại / vi��c �� th�nh / Xa phu của Trợ Thủ
  TuLam.api = { hero: () => hero, world: () => world, msg: (t) => P.hud.msg(t), canh: (t) => P.hud.canh(t),
    boKet: () => { if (thanh && performance.now() - thanh.t0 > 20000) { thanh = null; if (world) { world.holdMove = false; world.resting = false; } } }, // bấm Bắt ��ầu (tulam.js nut): gỡ vi��c �� th�nh ��ang kẹt
    ban: () => !!(zoneLoad || thanh || diXe || bossDi || (world && world.bossGan(false))), veThanh, lamThanh: (why) => { thanh = { buoc: "di", t0: performance.now(), why }; },
    xe: (o) => { diXe = { z: o.thanh || o.bai || 0, t0: 0, c: !!o.c, ...(o.thanh ? { thanh: 1 } : {}), ...(o.sat ? { sat: 1 } : {}) }; },
    baiTreo, thanhVe: () => (shopTown() || townZone() || {}).id, laThanh: (z) => TOWN_KINDS.has(z.kind), laBai: (z) => FARM_KINDS.has(z.kind) && !z.chiThuyen, laQc: (id) => laQc({ id }), moBai: (id) => { const z = P.maps.zones.find((x) => x.id === id); return !!z && moBai(z); },
    npcDt: (w) => w.npcs.find((n) => n.script && /seasonnpc\.lua$/i.test(n.script)) || null, npcSat: (w) => w.npcs.find((n) => n.sat) || null,
    satBoss: (nv) => (P.satThu && P.satThu.boss[nv]) || null, applyServer, luu: save,
    veNha: (o) => { if (o.x != null) hero.diemCu = { z: o.z, x: o.x, y: o.y, ...(o.c ? { c: 1 } : {}) }; diXe = { z: o.z, t0: 0, c: !!o.c }; }, batAuto: () => { if (world && !world.auto) toggleAuto(); } };
  // Vượt Ải t�� ����i + qu�i chung (anh 31/10 ��� vadoi.js, may-chu/vuot-ai.js ph�ng): trạng th�i ph�ng, chủ b�i b�o v�� tr� / mục ti�u, cho�ng / chậm người kh�c g�y
  Net.wsNghe("vt", (m) => { if (world) world.themMoc(m.ten, m.tr); }); // m��c v�� tr� người c�ng b�i qua k�nh tức thời (world.js themMoc)
  Net.wsNghe("va", (m) => VaDoi.capNhat(m.p));
  Net.wsNghe("vah", (m) => VaDoi.viTri(m.q));
  Net.wsNghe("vat", (m) => VaDoi.trangThai(m.st));
  Net.wsNghe("vd", (m) => VdDoi.capNhat(m.p)); Net.wsNghe("vdh", (m) => VdDoi.viTri(m.q)); Net.wsNghe("vdt", (m) => VdDoi.trangThai(m.st)); Net.wsNghe("vdc", (m) => ViemDe.chieu(m)); // Vi�m Đế Bảo T�ng (viemde.js)
  // qu�i chung �� b�i train (anh 02/11 ��� src/game/quaichung.js, may-chu/quai-chung.js): trạng th�i / v�� tr� chủ b�i b�o / cho�ng chậm người kh�c g�y
  Net.wsNghe("qc", (m) => QuaiChung.capNhat(m.p));
  Net.wsNghe("qch", (m) => QuaiChung.viTri(m.q, m.ts, m.d)); // d: tin b�o ���n
  Net.wsNghe("qct", (m) => QuaiChung.trangThai(m.st));
  // Phong Hỏa Li�n Th�nh (anh 04/11 ��� src/game/phonghoa.js, may-chu/phong-hoa.js): trạng th�i trận / v�� tr� chủ b�i b�o / cho�ng chậm người kh�c g�y
  Net.wsNghe("ph", (m) => PhongHoa.capNhat(m.p));
  Net.wsNghe("phh", (m) => PhongHoa.viTri(m.q, m.ts));
  Net.wsNghe("pht", (m) => PhongHoa.trangThai(m.st));
  Net.wsNghe("phLich", (m) => { PhongHoa.lich = m.l; });
  // T��ng Kim b�i thử (anh 05/11 ��� src/game/tongkim.js, may-chu/tong-kim.js): ph�ng m�� / ���ng, trạng th�i, v�� tr� bot, chi�u, ���n ���nh thẳng, cho�ng / chậm l�n bot, hạ
  Net.wsNghe("tkMo", (m) => TongKim.moPhong(m));
  Net.wsNghe("tk", (m) => TongKim.capNhat(m.p));
  Net.wsNghe("tkh", (m) => TongKim.viTri(m.q, m.ts, m.d)); // d: tin b�o ���n
  Net.wsNghe("tkc", (m) => TongKim.chieu(m.c));
  Net.wsNghe("tkt", (m) => TongKim.trungMinh(m));
  Net.wsNghe("tkst", (m) => TongKim.trangThai(m.st));
  Net.wsNghe("tkk", (m) => TongKim.giet(m.k));
  Net.wsNghe("tkhn", (m) => TongKim.hoiTu(m)); // bot c�ng phe h��i m�u m�nh (Nga My��� ��� chủ trận gửi qua m�y chủ)
  Net.wsNghe("tkBuff", (m) => TongKim.nhanBuff(m)); // trận thật: người c�ng phe d�ng Chiến c�� / L��nh B�i (��ứng gần th� nhận buff ��� tongkim.js)
  Net.wsNghe("lichHd", () => { if (HD) HD.taiLich(); }); // GM ����i l��ch hoạt ����ng �� F10 (may-chu/lich-hd.js) ��� Tra cứu tự tải lại khi phi�n bản ����i
  PhongHoa.api = { msg: (t, mau) => P.hud.msg(t, typeof mau === "string" && mau[0] === "#" ? [1, 3, 5].map((i) => parseInt(mau.slice(i, i + 2), 16)) : undefined), veThanh: () => phVeThanh(),
    // ���y kh��i bản ���� nhỏ (bản ����, tọa ����, n�t Tự ���nh��� ��� ph�ng to th� d�i ra): khung trạng th�i m�y t�nh ��ặt ngay dư��i
    duoiMM: () => { const mm = P.hud && P.hud.mm; let b = 0; if (mm) for (const e of mm.querySelectorAll("*")) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(); if (r.height && r.bottom > b) b = r.bottom; } return b; } };
  TongKim.api = { msg: PhongHoa.api.msg, duoiMM: PhongHoa.api.duoiMM, ten: () => (hero ? hero.name : ""), o: () => (hero ? hero.slot | 0 : 0), dt: () => !!(DT && DT.on), fps: () => fpsLast,
    attackTicket: frame => {
      if(!hero||frame.cid!==travelQueue?.active?.cid||frame.epoch!==(hero.srv?.travelEpoch??0))throw Error('Phiên đánh đã thay đổi — hãy vào lại chiến trường');
      return nextTkAttack(sessionStorage,frame,travelQueue.active.stream);
    },
    qt: () => !!(Net.me && Net.me.admin), // b�i thử: ch�� quản tr�� v�o, trừ khi quản tr�� m�� cho mọi người
    taiLai: () => { if (world && !zoneLoad) gotoZone(world.zone, { at: [world.player.x, world.player.y] }); }, // ph�ng thử ���ng: tải lại b�i cho qu�i thường về
    veBienKinh: (cau) => tkVeBienKinh(cau) }; // trận thật: hết trận / kh�ng c� t�n trong trận / rời chiến trường -> Bi��n Kinh
  // b�a lợi ����ng ����i d�ng l�n m�nh (anh 02/11 ��� Trợ Thủ "B�a lợi cho ����ng ����i", may-chu/to-doi.js "buaDoi"): như tự d�ng b�a ��� �� cấp người d�ng
  Net.wsNghe("buaDoi", (m) => { if (world) world.buaTuDoi(m.id, m.lv); });
  VaDoi.api = { sinh: (w, s, vt) => { const B = VaDoi.p && P.vuotAi && P.vuotAi.cap.find((c) => c.cap === VaDoi.p.cap); if (!B) return null; const m = vaQuai(w, B, { id: s[1], lv: s[2], he: s[3], ten: s[4], hp: s[5], boss: s[8], at: vt ? [vt.x, vt.y] : [s[6], s[7]] }); if (m) m.home = [s[6], s[7]]; return m; } };
  // Vi�m Đế Bảo T�ng (anh 04/11): qu�i �� ch�� m�y chủ chọn, ch�� s�� theo qu�i b�i cấp 95 của S1 (m�y chủ t�nh ��� s[9..12])
  VdDoi.api = { sinh: (w, s, vt) => { const m = vaQuai(w, { dot: [] }, { id: s[1], lv: s[2], he: s[3], ten: s[4], hp: s[5], boss: s[8], at: vt ? [vt.x, vt.y] : ViemDe.diem(w, s[6], s[7]) }); if (m) { m.home = ViemDe.diem(w, s[6], s[7]); m.vd = 1; m.dmg = [s[9], s[10]]; m.ar = s[11]; m.def = s[12]; if (s[13] > 0) m.res = Object.fromEntries(Object.entries(m.res).map(([k, r]) => [k, Math.min(r, s[13])])); } return m; } };
  ViemDe.api = { P, hero: () => hero, world: () => world, NPCD: () => NPCD, GW: () => GW, applyServer, diPld, travel:travelAction, richText, pulsing: () => pulsing, zoneLoad: () => zoneLoad, giayMs, dungVat: (b, them) => dungVat(b, them), MAU_KN: MAU_TIN.kn };
  Net.onWarn = (t) => { if (world && hudMounted) P.hud.msg(t); };
  startScreen().finally(() => L.end()); // m�n ����ng nhập / chọn nh�n vật ��� dựng sau m�n chờ
}

function fail(e) {
  console.error(e); LOADING.giu = false; LOADING.end(); show("s-load"); $("#load-msg").textContent = "Lỗi: " + (e && e.message || e);
  const b = $("#load-lai"); if (b) { b.style.display = ""; b.onclick = () => location.reload(); } // anh 09/11: m�n l��i c� ��ường tho�t (người chơi m��i kẹt �� m�n ��en, ��i��n thoại kh�ng c� F5)
}

// ---------- ����ng nhập m�y chủ chung ----------
// cookie phi�n c�n hạn th� v�o thẳng m�n chọn nh�n vật
async function startScreen() {
  let ok;
  try { ok = await Net.check(); } catch (e) { return loginScreen("Không vào được máy chủ: " + e.message); }
  if (ok) selectScreen(); else loginScreen();
}
function loginScreen(err = "") {
  show("s-login");
  $("#lg-err").textContent = err;
  // m�y chủ ��ang bảo tr� (anh 31/10 khuya ��� may-chu/bao-tri.js): b�o giờ m�� ngay tr�n m�n ����ng nhập (t�i khoản quản tr�� vẫn v�o ��ược)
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
// mất phi�n (t�i khoản vừa ����ng nhập �� nơi kh�c): dừng game, kh�ng lưu nữa, về m�n ����ng nhập
function kicked(t) {
  if (world) stopGame();
  hero = null;
  loginScreen(t);
}

// ---------- chọn nh�n vật (theo bản 2 js/csel.js: 3 �, � ��ang chọn s�ng + b�� v�ng, bảng th�ng tin + n�t �� dư��i) ----------
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CS = { sel: 0, del: -1, slots: [] };
// nh�n vật chưa nhập m�n (fac = null) -> Vô Môn Phái của h��
const facOf = (h) => (h.fac == null ? { n: "Vô Môn Phái", series: h.series } : P.factions.find((x) => x.id === h.fac));

function selectScreen() {
  // � mật khẩu ����ng nhập (tr�nh duy��t c� th�� tự ��iền sẵn khi v�o thẳng bằng phi�n cũ): x�a khi rời m�n ����ng nhập ��� khỏi b�� Chrome gắn v��i �
  // nhập s�� trong game r��i hỏi "Cập nhật mật khẩu?" (anh 27/10)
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

// csVao: ��ang v�o game ��� ��i��n thoại chạm nh�n vật ��ang chọn = v�o (anh 01/11), chạm 2 lần nhanh kh�ng v�o 2 lần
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

// ---------- tạo nh�n vật (theo bản 2 js/ui.js pickFaction) ----------
// Chọn gi��i (bấm h�nh nam / nữ) + h�� ngũ h�nh (5 n�t giữa) + ngoại hi��u. Nhân vật m��i l� Vô Môn Phái, nhập m�n ph�i �� cấp
// NOVICE_LV như bản 2 / V� L�m 1. H�� kh�ng c� ph�i n�o nhận gi��i ��ang chọn th� kh�a n�t OK.
const NOVICE_LV = 10;
// Ch�nh / T� / Trung lập theo client settings/faction/���派设��.ini (Camp)
const CAMP = { shaolin: "Chính phái", tianwang: "Tà phái", tangmen: "Trung lập", wudu: "Tà phái", emei: "Chính phái", cuiyan: "Trung lập",
  gaibang: "Chính phái", tianren: "Tà phái", wudang: "Chính phái", kunlun: "Trung lập", huashan: "Trung lập" };
// C�u tả h��: lấy nguy�n của bản 2 (FAC_DETAIL), phần danh s�ch m�n ph�i sinh từ dữ li��u (10 ph�i ��� anh ch��t 24/10 bỏ Hoa Sơn, V� H��n,
// Ti�u Dao: nam h�� Thủy kh�ng c� ph�i nhận -> kh�a n�t OK, b�o như bản 2)
const SERIES_FLAVOR = [
  "Ngoại công cương mãnh, cận chiến dũng mãnh vô song.",
  "Thân pháp phi phàm, ám khí cơ quan và độc sát trí mạng.",
  "Kiếm pháp băng sát làm chậm và trị liệu cứu nhân độ thế.",
  "Chưởng pháp và đao pháp bạo liệt, hỏa thiêu liên hoàn cuồng bạo.",
  "Kiếm khí lợi đánh, nội lực hư thực huyền diệu, quyền pháp vô song.",
];
const GAME_VER = "0.1.0";

function createScreen(server, slot) {
  const st = { sex: "m", s: 0 };
  $("#cc-ver").textContent = "Ver. " + GAME_VER;
  $("#cc-name").value = ""; $("#cc-err").textContent = "";
  $("#cc-series").innerHTML = SERIES.map((n, i) => `<button type="button" class="entry-btn cc-se" data-se="${i}" aria-label="Hệ ${n}" aria-pressed="false">${n}</button>`).join("");
  const sync = () => {
    // ph�i bản nh�p (Hoa Sơn 27/10 ��� cong-cu/dung-hoa-son.mjs, f.nhap): chưa c� NPC tiếp dẫn -> chưa hi��n �� ���y, v�o bằng c�ng cụ thử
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
      // t�n như bản 2: bỏ chữ "ph�i" �� cu��i (Thiếu L�m ph�i -> Thiếu L�m), "m�n" viết hoa (Th�y Y�n M�n)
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
    // attr = ��i��m tiềm n��ng ��� c��ng, pts / skPts = ��i��m tiềm n��ng / kỹ n��ng chưa d�ng (M2). Máy chủ ki��m t�n (kh�ng tr�ng cả m�y chủ)
    // r��i ��ặt �, server, cấp 1, ng�y tạo.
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

// ---------- v�o game ----------
const mainZones = () => P.maps.zones.filter((z) => z.kind === "chính" && !z.chiThuyen).sort((a, b) => a.lo - b.lo); // bờ Bắc Phong L��ng Đ��: ch�� t��i bằng thuyền
// b�i train m�� theo cấp (anh 25/10: ��ủ cấp m��i l�n b�i sau): cấp ��� cấp thấp nhất của b�i ��� thieuCap (cau-hinh.json vaoBai, m�y chủ gửi
// trong luat; m�y chủ cũng kh�ng t�nh qu�i giết �� b�i chưa ��ủ cấp ��� may-chu/do.js capVao). Th�nh / th�n v�o l�c n�o cũng ��ược.
const capVao = (z) => (FARM_KINDS.has(z.kind) ? Math.max(1, (z.lo | 0) - (luat().thieuCap | 0)) : 1);
const moBai = (z) => Net.server ? true : (hero.lvl || 1) >= capVao(z); // chế ���� server: c��ng cấp ch�� c�n vai tr� hi��n th��
const chuaMo = (z) => `Cần đạt cấp ${capVao(z)} mới vào được ${z.n}`;
// v�o game ��ứng �� b�i + ch�� l�c tho�t (anh 26/10 ��� bỏ "lu�n ��ứng �� Ba L��ng" của 24/10: về th�nh nay phải c� Th�� Đ��a Ph�), tắt tự đánhh;
// chưa lưu ch�� / b�i kh�ng c�n / chưa ��ủ cấp th� Ba L��ng huy��n (START_ZONE ��� cũng l� th�nh ���� về, c� Xa phu)
const START_ZONE = 53;

// m�n chờ (ảnh + thanh tải) phủ từ l�c bấm v�o game t��i khi giao di��n dựng xong ��� tải b�i ��ầu ti�n d�ng tiếp m�n ��� (LOADING.giu).
// Lần ��ầu v�o game (hoặc g�i t�i nguy�n vừa ����i): tải trư��c giao di��n / icon / v� c�ng của ph�i tr�n c�ng m�n chờ (src/game/tai-truoc.js)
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
    }; // bấm qu�i -> POST /api/danh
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
  ptTheo = null;   // G0: Phân Thân đã gỡ khỏi client // Ph�n Th�n của nh�n vật trư��c: bỏ (nh��p ��ầu của nh�n vật n�y tải lại ��� phanthan.js nhip)
  chuanAuto(hero, potHp); thanh = null; diXe = null;
  thuongCho = []; thuongDau = true; thuongVe = -1; P.hud.datThuong(0); // phần thư��ng ��ang chờ nhận: nh��p ��ầu của nh�n vật n�y b�o lại (capNhatThuong)
  ItemDB.vuKhi = luat().vuKhi || null; // ���� bền + gi� g��c vũ kh� (cau-hinh.json doBen.vuKhi)
  if (hero.oChieu) delete hero.oChieu.phim; // gắn ph�m Q W E��� bản ��ầu (��� bỏ) treoNghi.tui = treoNghi.thuoc = false; // Trợ Thủ (src/game/auto.js)
  const zs = mainZones(), v = hero.viTri, cu = v && P.maps.zones.find((z) => z.id === v.z && moBai(z) && vaoDuoc(z));
  // tho�t �� chiến trường T��ng Kim (��ặc tả ��ợt 2): trận c�n v� m�nh c� t�n trong trận -> v�o lại hậu doanh (kh�ng thu ph�), kh�ng -> Bi��n Kinh
  const tkDi = v && P.maps.zones.some((z) => z.id === v.z && laTk(z)) ? await tkDangNhap() : null;
  const zone = (tkDi && tkDi.zone) || cu || P.maps.zones.find((z) => z.id === START_ZONE) || zs.find((z) => z.id === hero.farmZone) || [...zs].reverse().find((z) => z.lo <= hero.lvl) || zs[0];
  await gotoZone(zone, tkDi ? (tkDi.at ? { at: tkDi.at } : {}) : { ...(cu && Number.isFinite(v.x) && Number.isFinite(v.y) ? { at: [v.x, v.y] } : {}), ...(cu && v.c ? { chung: true } : {}) }); // tho�t �� bản qu�i chung: v�o lại bản chung
  world.auto = false;
  // v�o game ��ứng y�n (anh 29/10): bỏ ��ường ��i / mục ti�u c� ��ược trong l�c m�n chờ c�n tải (World tạo ra ��� tắt tự đánhh ��� world.js)
  { const p = world.player; p.goal = null; p.path = null; p.target = null; p.loot = null; p.talkTo = null; p.manual = false; }
  // tho�t l�c ��ang tự đánhh (hero.tuDanh ��� save) mở vào lại để bãi luyện công: tự đánhh tiếp (anh 29/10 lần 2 "out game v�o lại auto n�n lưu"), bật
  // sau khi ��� tải xong; v�o �� th�nh th� vẫn ��ứng y�n
  const tiepDanh = !!hero.tuDanh && FARM_KINDS.has(world.zone.kind) && world.player.hp > 0;
  if (tiepDanh) { world.auto = true; world.neo = [world.player.x, world.player.y]; }
  mountHud();
  if (DT) DT.vaoGame(); // ��i��n thoại: v�o game l� thu gọn (anh 30/10 ��� người chơi cần th� m��)
  P.hud.datBoCuc(hero.auto.boCuc); // b�� cục m�n h�nh ��� lưu của nh�n vật n�y (Trợ Thủ ��� Kh�c ��� boCuc)
  setHudMap();
  // � T / P: lần v�o game ��ầu loadZone chạy trư��c mountHud n�n chưa vẽ (anh 30/10 lần 2 "v�o game th� kh�ng thấy kĩ n��ng ��� gắn v�o � T P" ���
  // phải ����i b�i / ����i chi�u m��i hi��n)
  skillHud();
  P.hud.setAuto(world.auto);
  P.hud.setToggle("Horse", !!(hero.looks && hero.looks.horse) && !hero.rideOff); // n�t L�n xu��ng ngựa theo nh�n vật vừa v�o
  show(null);
  daTau({viec:"ds"},true); // restore persisted daily task without opening a dialogue
  P.hud.msg(`${hero.name} vào ${world.zone.n}${world.chung ? ` (quái chung)` : ""}. Bấm đất để đi, bấm quái để đánh · Space: tự đánh · F1: giúp đỡ · đi bãi luyện công: nói chuyện với Xa phu, về thành: Thổ Địa Phù`);
  if (tiepDanh) P.hud.msg("Tự đánh: Bật — lần trước thoát game lúc đang tự đánh (Space để tắt)");
  // tin cập nhật chưa xem (anh 29/10): 1 d�ng nhắc + chữ "M��i" �� n�t Tin cập nhật của bảng Esc / chấm ��ỏ �� n�t T�y ch��nh thanh dư��i
  { const moi = tinChuaXem(); GW.datTinMoi(moi.length > 0); if (moi.length) P.hud.msg(`Có ${moi.length} tin cập nhật mới — mới nhất: ${moi[0].ten} (${moi[0].ngay}). Bấm Esc → Tin cập nhật để xem.`, [255, 217, 78]); }
  // ��� ����ng k� x�a mật m� rương (L�� quan ��� moPassRuong): nhắc ng�y x�c nhận như client (ResetBox:AnnounceResetBoxDate l�c v�o game)
  if (hero.xoaMk) {
    const s = String(hero.xoaMk), so = (t) => +new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
    const xoa = so(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) + 7 * 864e5), nay = so(Date.now() + 7 * 3600e3);
    if (nay === xoa) P.hud.msg("Hôm nay là ngày xác nhận xóa pass rương — đến Lệ quân (Ba Lăng huyện) để xác nhận, qua hôm nay đăng ký sẽ bị hủy");
    else if (nay < xoa) P.hud.msg(`Pass rương sẽ được xóa vào ngày ${ngayXoaMk(xoa)} — đúng ngày đến Lệ quân xác nhận, nếu không đăng ký xóa pass rương sẽ bị hủy`);
  }
  saveCleanup();
  if (!looping) { looping = true; requestAnimationFrame(loop); }
}

// Về m�n chọn nh�n vật: lưu (gửi l�n m�y chủ ngay), b�o rời game (người kh�c th�i thấy), dừng b�i, tắt nhạc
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
  Net.wsDong(); BossTG.thoat(); SanNhim.thoat(); QuaiCanh.thoat(); VaDoi.thoat(); VdDoi.thoat(); // k�nh tức thời + bảng boss thế gi��i + ph�ng Vượt Ải t�� ����i
  if (HD) { HD.dong(); HD.L = null; HD.api.chamDo(false); } // Hư��ng dẫn hoạt ����ng: l��ch của nh�n vật cũ
  if (mocNhan) mocNhan.update(null); // bảng m��c nh�n Ba L��ng: kh�ng c�n �� lại m�n ����ng nhập / chọn nh�n vật
  P.hud.keoBang(false); // ��ang k�o thả bảng m� tho�t: bỏ phần chưa lưu (v�o lại lấy b�� cục ��� lưu ��� vaoGame)
  document.querySelector(".qt-loa")?.classList.remove("on"); // d�ng th�ng b�o của quản tr��
  if (GW) GW.closeAll();
  if (NPCD) NPCD.close();
  P.dev.speed = 1;
  world = null; simAt = 0; P.audio.stopMusic();
}

// Đ��i bản ����: m�n chờ + thanh tải (src/game/loading.js ��� anh mu��n 26/10: qua Internet chờ hơn 10 gi�y m� kh�ng thấy g�). Đang chuy��n m�
// bấm chuy��n nữa (hoặc Trợ Thủ tự ����i b�i) th� bỏ qua, trả lời hẹn của lần ��ang ��i.
const LOADING = new ZoneLoading();
const MAP_EST = 2.5e6, ACT_EST = 60e3, TILE_EST = 1.5e6; // ư��c lượng byte (ảnh bản ���� ~1���3,3 MB; thanh tải thay bằng s�� thật khi biết)
// Anh 28/10 "thanh loading ki��m tra kĩ, tr�nh l��i dẫn ��ến kh�ng Đồng bộ game" (ảnh: kẹt "Đang v�o Th�ch thức thời gian (Cao cấp)��� 100%"):
//   - mọi phần tải c� hạn (map.js, npc-pack.js, jx-char.js, sw.js): mạng / ��ường hầm khựng 1 t��p kh�ng l�m m�n chờ treo m�i; phần kh�ng cần ����
//     v�o b�i (h�nh qu�i / NPC, h�nh nh�n vật, � ảnh quanh ch�� ��ứng) qu� TAI_PHAN th� v�o lu�n, vẽ t��i ���u tải tiếp t��i ���;
//   - l��i l�c tải bản ���� (trư��c khi ����i world) th� thử lại 1 lần, kh�ng ��ứng �� m�n l��i;
//   - zoneToi: trong l�c tải, nh��p b�o m�y chủ b�i ĐANG T��I ��� bản ��ầu b�o b�i cũ, tải qu� 20 gi�y (qua ��ường hầm) th� m�y chủ coi như ��� rời
//     ải / thuyền v� hủy (mất ph� Vượt Ải).
let zoneLoad = null, zoneToi = null, chungToi = false; // chungToi: b�i ��ang t��i l� bản qu�i chung
const TAI_PHAN = { quai: 30000, nguoi: 20000, o: 15000 };
const DUNG_YEN = 10000; // thanh tải ��ứng y�n chừng n�y (ms) th� th�i chờ phần ���
// p xong / l��i, hoặc qu� ms, hoặc thanh tải ��ứng y�n DUNG_YEN (m��i giai ��oạn ��ếm từ l�c bắt ��ầu) ��� c�i n�o t��i trư��c; ch�� b�o console khi phải
// bỏ chờ thật (bản thử ��ầu b�o cả l�c ��� xong từ l�u)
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
// opt.revive: v�o th�nh sau khi trọng thương ��� ��ứng �� ��i��m h��i sinh của client, sinh lực / n��i lực REVIVE_HP, dưỡng sức r��i quay lại b�i.
// opt.chung: v�o bản qu�i chung của b�i (anh 03/11 ��� b�i c� trong luat().quaiChung.bai; kh�ng c� th� bản qu�i ri�ng)
async function loadZone(zone, opt, L) {
  const chung = !!opt.chung && laQc(zone);
  // bỏ h�nh qu�i của b�i cũ (giữ loại của b�i m��i) ���� b�� nh�� kh�ng c��ng d��n qua c�c b�i; tải sẵn h�nh qu�i b�i m��i
  // (c�ng l�c v��i ảnh bản ����) ���� v�o b�i l� thấy qu�i ngay, kh�ng ch�� thấy t�n. NPC (anh 02/11 ��� Bi��n Kinh dựng nguy�n 68 NPC: tải hết mọi ����ng
  // t�c l�c v�o l� ~20 MB): kh�ng tải trư��c �� ���y ��� ch�� h�nh ��ứng (stand1, World.drawNpc) của NPC trong khung nh�n l�c v�o (cu��i h�m), NPC xa tải
  // khi ��i t��i gần (World ch�� vẽ trong khung nh�n ��� npc-pack draw tự tải)
  if (laTk(zone)) await coHanP(TongKim.napDuLieu(), 5000, "dữ liệu Tống Kim"); // chiến trường T��ng Kim: NPC hậu doanh (Qu�n y, rương) theo tong-kim.json
  const npcs = zoneNpcs(zone);
  const mobTypes = [...(zone.m || []), ...(zone.boss != null ? [zone.boss] : [])].map((id) => P.mons[id] && P.mons[id].anim).filter(Boolean);
  const types = mobTypes.concat(npcs.map((n) => n.type).filter(Boolean)); // vật bản ����: kh�ng c� h�nh kho NPC
  P.npc.retain(types);
  if (NPCD) NPCD.close();
  // phần vi��c của thanh tải ��ặt ��ủ từ ��ầu (thanh kh�ng tụt l�i): ảnh bản ����, h�nh qu�i / NPC từng tấm, h�nh nh�n vật, � ảnh bản ���� th�nh
  const mapPart = L.part(MAP_EST), actPart = L.part(ACTS.length * ACT_EST), tilePart = (P.maps.maps[zone.map] || {}).tiles ? L.part(TILE_EST) : null;
  const [map] = await Promise.all([GameMap.load(P.maps, zone.map, undefined, mapPart).then((m) => { mapPart(1); return m; }), coHanP(P.npc.ensureAll(mobTypes, (p, b) => L.track(p, b)), TAI_PHAN.quai, "hình quái", L)]);
  // ����i bản ���� giữ sinh lực / n��i lực ��ang c� (như client ��� kh�ng h��i ��ầy khi qua bản ����); h��i sinh �� th�nh: REVIVE_HP
  const cur = world && world.player.hp > 0 ? { hp: world.player.hp / world.player.hpMax, mp: world.player.mp / world.player.mpMax } : {};
  // ch�� ��ứng rơi v�o � vật cản (ch�� Xa phu thả / Thuyền phu ��ưa về �� bến Phong L��ng Đ�� nằm tr�n cầu t�u): � ��i ��ược gần nhất trong 12 � ���
  // engine client cũng ��ẩy ra; kh�ng c� th� như cũ (ngẫu nhi�n / ��i��m h��i sinh)
  const oDi = (a) => { if (!a) return null; if (map.walkable(a[0], a[1])) return a; const i = map.grid ? map.nearestCell(a[0], a[1], 12) : -1; return i >= 0 ? map.center(i) : null; };
  const oVao = oDi(diemVao(zone)), atVao = opt.revive ? null : oVao;
  let atOpt = oDi(opt.at);
  if (atOpt && oVao && zone.bo && map.vung(atOpt[0], atOpt[1]) !== map.vung(oVao[0], oVao[1])) atOpt = null; // ch�� ��ứng cũ �� bờ kia s�ng: v�o ch�� của b�i
  const w = new World(P, map, zone, hero, { npcs, vcOpen: vcOpen(), canBang: luat().canBang, noiCong: luat().noiCong, quaiVC: luat().quaiVoCong, tanThu: luat().tanThu, tuiHoi: luat().tuiHoi, buffs: opt.revive ? null : carryBuffs(), diem: diemQuai(zone), suKien: laThuyen(zone) || laAi(zone) || laVd(zone) || laPh(zone) || laTk(zone) || chung,
    ...(opt.revive ? { at: atOpt || revivePoint(zone, map), hp: REVIVE_HP, rest: true } : { ...cur, ...(TOWN_KINDS.has(zone.kind) ? { at: revivePoint(zone, map) } : {}), ...(atVao ? { at: atVao } : {}), ...(atOpt ? { at: atOpt } : {}), ...(opt.rest ? { rest: true } : {}) }) });
  if(!Net.server){
    const saved=hero.srv?.mau;
    const health=opt.health||(hero.srv?.chet||saved?{hp:hero.srv?.chet?0:saved.hp,hpMax:w.player.hpMax,mp:saved?.mp??0,mpMax:w.player.mpMax}:null);
    if (!(opt.revive && (!health || health.hp <= 0))) applyWorldHealth(w,health); // hồi sinh: giữ REVIVE_HP, không lấy lại sinh lực 0 của phiên vừa chết
  }
  w.chung = chung; // bản qu�i chung: ch�� thấy người c�ng bản (nh��p s.c ��� may-chu/the-gioi.js)
  w.qcManh = chung ? (luat().quaiChung || {}).manh || null : null; // qu�i bản chung mạnh hơn (anh 03/11 ��� quaichung.js: s�t thương, tần suất ���nh)
  w.satDat = (luat().satThu || {}).dat || null; // Boss S�t thủ chung bậc từ doKho.tuCap: s�t thương / ch�nh x�c / n� tr�nh ��ặt sẵn (quaichung.js)
  w.baiTrain = FARM_KINDS.has(zone.kind); w.tangIch = luat().tangIchDoi || null; // t��ng �ch t�� ����i ch�� �� b�i train (World.tangIchDoi ��� anh 03/11)
  // b�a ����ng ����i d�ng l�n m�nh (World.buaTuDoi ���nh dấu tuDoi) kh�ng theo sang bản ri�ng / b�i chưa c� bản chung (anh 06/11 "buff ch�� c� th�� c��ng �� b�i qu�i
  // chung" ��� so�t 06/11: carryBuffs mang theo mọi b�a ��ang c�)
  if (!w.chiaBuff()) { let bo = false; for (const [k, b] of w.player.buffs) if (b.tuDoi) { w.player.buffs.delete(k); bo = true; } if (bo) w.refreshStats(false); }
  initializeMana(hero,w,pending.uong.cid,world);
  datMocNhan(w, zone, P); // Ba L��ng huy��n: 5 m��c nh�n 5 h�� luyện công (mocnhan.js)
  if (laDao(zone)) datCocDao(w, zone, P); // Đảo Tẩy Tủy: Cọc g�� / Bao c�t / M��c nh�n của client (mocnhan.js)
  if (world) { w.auto = world.auto; w.dev = world.dev; w.doiTen = world.doiTen; w.luyenDem = world.luyenDem; } // giữ tự đánhh + cờ c�ng cụ thử + ����ng ����i (v�ng s�ng) + ���n luy��n chưa gửi khi ����i b�i
  if (world && !opt.revive) { w.player.potHp = world.player.potHp; w.player.potMp = world.player.potMp; } // thu��c ��ang h��i
  w.onLevel = (lvl, n) => {
    const mo = mainZones().filter((z) => capVao(z) > lvl - n && capVao(z) <= lvl).map((z) => z.n);
    P.audio.ui("levelup"); P.hud.msg(`Lên cấp ${lvl}! +${n * 5} điểm tiềm năng, +${n} điểm kỹ năng${mo.length ? " — Đã mở bài " + mo.join(", ") : ""}`); save();
    // vừa qua m��c thư��ng th��ng cấp (may-chu/thuong-cap.js ��� anh 02/11)
    const moc = (luat().thuongCap || []).filter((c) => c > lvl - n && c <= lvl);
    if (moc.length) P.hud.msg(`Đạt mốc thưởng thăng cấp ${moc.join(", ")} — mở Nhận thưởng — Thưởng thăng cấp để nhận quà`, MAU_TIN.tien);
  };
  // qua c��ng th�n / th�nh (khu an to�n ��� World map.an, anh 02/11): b�o trạng th�i như client ����i khi qua trap c��ng
  // T��ng Kim trận thật: kh�ng b�o �� ���y ��� ����i pha b�o danh / xong l�m cả bản ���� "an to�n"; v�o / ra hậu doanh ��� b�o l�c qua bẫy (tongkim.js dichChuyen)
  w.onAnToan = (an) => TongKim.laTran() || laTk(zone) ? null : TongKim.laTo() ? P.hud.msg(an ? "Vào doanh trại phe mình — khu an toàn, không đánh nhau được" : "Rời doanh trại — vào trận") : P.hud.msg(an ? `Vào khu vực an toàn của ${zone.n} — trạng thái phi chiến đấu, không thể đánh nhau` : `Rời khu vực an toàn — trạng thái chiến đấu`);
  // Rương chứa ���� (vật bản ���� ��� script client OpenBox()): m�� khung rương + cửa s�� Đ�� d�ng
  w.onTalk = (n) => {
    if (n.viec === "ruong") return Net.server || laPh(zone) || laTk(zone) ? GW && GW.openStore() : moKhoGoi(n);
    if (n.tkHau) return tkQuanY(n); // T��ng Kim trận thật: Qu�n y hậu doanh (b�n thu��c, rời chiến trường)
    // Đi��m b�o danh T��ng Kim 325 (anh 09/11 "map v�o t��ng kim, xa phu ��i v�o, c� t��ng v� kim như client"): M�� binh quan / Qu�n Nhu quan m��i phe (script client song_ / jin_ signup, shop)
    { const bd = /[\\/](song|jin)_(signup|shop)\.lua$/.exec(n.script || ""); if (bd) return tongKimNpc(bd[2] === "shop" ? { viec: "qn" } : { viec: "mo", phe: bd[1] === "jin" ? 1 : 0 }, n); }
    if (n.tk) return tongKimNpc({ viec: n.tk === "qn" ? "qn" : "mo" }, n); // Bi��n Kinh: M�� binh quan (tk "mb") / Qu�n Nhu quan (tk "qn") ��� may-chu/tong-kim.js lam
    if (n.ph) return phNpc(n); // Phong Hỏa Li�n Th�nh: Qu�n Nhu quan / Xa phu của ��ại doanh (anh 04/11)
    if (n.name === "Vệ binh Thành môn" && zone.id === PH_THANH) return phongHoaVe(n); // Bi��n Kinh: "Tham gia chiến dịch thủ thành" l�c trận nhận b�o danh
    if (n.sap) return GW && GW.cho.xemSap(n.sap); // NPC tr�ng sạp chợ trời (chủ vắng mặt ��� sapTick): khung RAO B�N
    if (n.script && /seasonnpc\.lua$/i.test(n.script)) return daTau({ viec: "mo" }); // D� Tẩu (anh 27/10 ��� may-chu/da-tau.js)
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
    if (n.pld) return pld({ viec: "mo", bo: n.pld.bo, ben: n.pld.ben }); // Thuyền phu Phong L��ng Đ�� (anh 27/10 ��� may-chu/phong-lang-do.js)
    if (n.sat) return satThu({ viec: "mo" }); // Nhiếp Th� Trần ��� Boss S�t thủ (anh 27/10 ��� may-chu/sat-thu.js)
    if (n.pq) return phuQuy({ viec: "mo" }); // Thần T�i Bi��n Kinh ��� Ph� Qu� Cẩm Hạp (anh 03/11 ��� may-chu/phu-quy.js)
    if (n.vd) return ViemDe.goi({ viec: "mo" }); // B�nh B�nh c� nương ��� Vi�m Đế Bảo T�ng (anh 04/11 ��� may-chu/viem-de.js)
    if (n.rtb) return moRuongTb(n.rtb); // Rương Thần B� (anh 03/11 ��� may-chu/ruong-tb.js)
    if (n.mc) return n.mc === "su" ? minhChu({ viec: "mo" }) : n.mc === "thu" ? minhChu({ viec: "nguoi", ai: n.name }, n.name) : haiCay(n); // nhi��m vụ V� L�m Minh Chủ (anh 03/11)
    if (n.tay) return tayTuy({ viec: "mo" }); // Th�ch Minh ��� ��ảo Tẩy Tủy (anh 28/10 ��� may-chu/tay-tuy.js)
    if (!NPCD || !NPCD.open(n)) P.hud.msg(`${n.name}: hội thoại chưa làm`);
  }; // TẠM c�u b�o (script chưa giải ��ược)
  // giết qu�i / trọng thương: gom lại, nh��p sau gửi m�y chủ t�nh (kinh nghi��m, ng�n lượng, rơi ����, phạt ��� applyServer b�o kết quả)
  // r[7] = 1: ph�n th�n ra ���n kết li��u (World.hit ptGiet ��� anh 05/11): m�y chủ cho ��ủ kinh nghi��m, kh�ng tiền / ���� (may-chu/do.js)
  w.onKill = (m) => { pending.kills.push([w.zone.id, m.id, m.lvl, m.va ? 4 : m.sat ? 3 : m.boss ? 1 : m.ta ? 2 : 0, m.series, Math.round(m.x), Math.round(m.y), m.ptGiet ? 1 : 0, Math.round(m.hpMax || 0), Math.max(0, Math.round((m.hpMax || 0) - (m.hp || 0))), m.lastSkill | 0, m.lastCrit ? 1 : 0]); pending.at.push([m.x, m.y, w]); };
  w.onDeath = () => { if (!laAi(zone) && !laVd(zone) && !laPh(zone) && !laTk(zone) && !TongKim.laTo()) pending.deaths++; }; // Vượt Ải: tử vong trong ải kh�ng mất kinh nghi��m (ải tắt phạt ��� player_death.lua); Phong Hỏa: SetPunish(0); T��ng Kim: b�� hạ kh�ng mất g� (thiết kế mục 3)
  w.onTkChet = () => TongKim.chet(); // T��ng Kim: b�o người kết li��u, 8 gi�y sau ��ứng dậy �� doanh (tongkim.js)
  w.onPick = (d) => pending.nhat.push(d.g); // nhặt vật tr�n ��ất: b�o m�y chủ k�m nh��p
  w.onSkMsg = (t) => P.hud.canh(t); // v� c�ng: thiếu n��i lực, chưa h��i chi�u, sai vũ kh�, ��ang cưỡi ngựa��� -> � tin dư��i khung chat
  w.potFull = () => potTotal() >= (luat().mang || 60); // mang ��ủ 60 b�nh thu��c: tự nhặt bỏ qua thu��c
  w.laQt = !!(Net.me && Net.me.admin); // t�i khoản quản tr��: t�n v�ng kim + v�ng s�ng Qu�n qu�n li�n ��ấu (world.js QT_MAU / QT_VONG)
  // t�� ����i: người ��ang theo / ch�� ����i trư��ng ��ang ���nh (World.theoSau, nearestMob); Trợ Thủ ��ang tự l�m nhi��m vụ ng�y / ��ang về b�i treo (tulam.js chiem): bỏ
  // qua theo sau (anh 03/11 lượt 18), về t��i b�i th� theo tiếp
  w.theo = () => (TuLam.chiem ? null : theoCua(w));
  w.onBuaDoi = (ten, id, lv) => Net.wsGui({ t: "buaDoi", ten, id, lv }); // Trợ Thủ d�ng b�a lợi l�n ����ng ����i (World.buaDoi -> may-chu/to-doi.js)
  w.onSkills = () => { skillHud(); save(); }; // Trợ Thủ ����i v�ng s�ng �� � tay phải
  w.onSkillHud = () => skillHud(); // Trợ Thủ xoay v�ng s�ng Nga My (World.xoayVong ��� m��i 0,5 gi�y: ch�� vẽ lại �, kh�ng lưu)
  baiMoi = zone.id; // v�o b�i: hỏi m�y chủ vật c�n nằm tr�n ��ất �� b�i n�y (rơi l�c trư��c, chưa nhặt)
  // trọng thương -> về th�nh dưỡng sức (anh ch��t 23/10, như client); chưa c� th�nh n�o th� ��ứng dậy tại ch�� như trư��c
  const town = townZone();
  if (town || Net.server) w.onRevive = () => deathBox(town);
  // dưỡng sức xong: ��ang tự đánhh th� quay lại b�i train cũ (treo m�y: b�i treo m�y); ���nh tay th� b�o ���� tự chọn b�i
  w.onRested = () => {
    // Phong Hỏa Li�n Th�nh: h��i sinh �� ��ại doanh xong ��� ��ứng lại (Trợ Thủ "�� lại trận": tự đánhh tiếp); kh�ng bật th� Trợ Thủ về b�i treo như thường
    if (laPh(w.zone) && (!w.auto || phO())) { thanh = null; w.holdMove = false; return; }
    if (thanh && thanh.buoc !== "nghi") return; // Trợ Thủ c�n ��ang ��i b�n / mua
    const treo = !!thanh; thanh = null;
    // anh 03/11: boss Ho�ng Kim c�n s��ng m� Trợ Thủ ��ang ��ưa ��i / vừa ���nh (boss.quay, boss.tuDi) -> ��i t��i boss; tự l�m nhi��m vụ ng�y c�n vi��c (tulam.js)
    // -> n� lo bư��c tiếp (gặp NPC, Xa phu t��i b�i / boss S�t thủ)
    if (world === w && w.auto && (bossSauThanh() || TuLam.sauThanh())) { w.holdMove = false; return; }
    veBai(w, treo);
  };
  // t��i b�i luyện công: vi��c �� th�nh / ��i Xa phu của Trợ Thủ ��� xong hoặc b�� bỏ d�� (tắt tự đánhh giữa chừng, tự ��i Xa phu���) ��� x�a, kh�ng th�
  // treoTick coi như c�n ��ang �� th�nh v� kh�ng bao giờ x�t tự về th�nh nữa (anh 31/10 khuya "��ầy kho cũng kh�ng về")
  if (FARM_KINDS.has(zone.kind)) { thanh = null; diXe = null; }
  world = w;
  if(!Net.server&&laThuyen(zone)){
    const refresh=()=>{if(world===w)pld({viec:'lich'});};
    if(zoneLoad)zoneLoad.then(refresh,()=>{});else queueMicrotask(refresh);
  }
  await Net.privateFarmLifecycle?.enter(w,{onPulse:j=>receivePulse(j,w,w.zone.id,true),preservePotion:()=>pending.uong.size>0});
  if (ptTheo) w.datPhanThan(ptTheo); // Ph�n Th�n (anh 05/11): ph�n th�n ��ang theo hi��n �� b�i train (nhanvatmay.js ��� ngo�i b�i train bỏ)
  datBossSat();
  // boss thế gi��i m�u chung (anh 31/10 ��� bosstg.js): sinh boss nếu ��ang �� b�i của n�; k�nh tức thời b�o b�i m��i
  w.onBtg = (m, v) => BossTG.trung(m, v);
  w.onNhim = (m, v) => SanNhim.trung(m, v); // S��n Nh�m B�o Ph� (sannhim.js ��� anh 03/11): nh�m �� Ba L��ng huy��n / Bi��n Kinh
  // Vượt Ải t�� ����i (vadoi.js): s�t thương gửi l�n m�u chung, cho�ng / chậm m�nh g�y chuy��n cho m�y kh�c
  w.onVaDoi = (m, v, pt, sk) => (m.ph ? PhongHoa.trung(m, v) : m.qc ? QuaiChung.trung(m, v, pt) : m.vd ? VdDoi.trung(m, v, sk) : VaDoi.trung(m, v, sk)); // m.qc: qu�i chung b�i train; m.ph: qu�n Phong Hỏa; pt: s�t thương ph�n th�n (mục dp)
  w.onVaTT = (m) => (m.ph ? PhongHoa.ttMoi(m) : m.qc ? QuaiChung.ttMoi(m) : m.vd ? VdDoi.ttMoi(m) : VaDoi.ttMoi(m));
  w.onNgoai = (m, dt) => (m.ph ? PhongHoa.ngoai(m, dt) : QuaiChung.ngoai(m, dt)); // qu�i chung �� m�y kh�ng l�m chủ b�i: con kh�ng ��u��i m�nh vẽ theo chủ b�i (World.updateMob m.ngoai)
  w.onDanhNpc = (m, p) => PhongHoa.danhNpc(m, p); // Phong Hỏa: l�nh <-> v�� binh / tư��ng qu�n (m�y chủ b�i t�nh s�t thương)
  // hi��u ứng chi�u cho người c�ng b�i xem (vocong.js castFire -> onChieu; ws.js chuy��n; nhận: Net.wsNghe("chieu") -> chieuAo)
  w.onChieu = (id, lv, x, y, pt, so) => TongKim.laTo() && w.tk ? w.tk.guiChieu("", id, lv, x, y, pt[0], pt[1], "") : Net.wsGui({ t: "chieu", id, lv, x: Math.round(x), y: Math.round(y), px: Math.round(pt[0]), py: Math.round(pt[1]), ...(so != null ? { pt: so } : {}) }); // so: chi�u của ph�n th�n thứ mấy (nhanvatmay.js)
  BossTG.ganWorld(w);
  SanNhim.ganWorld(w);
  ruongDat(); // Rương Thần B� của b�i m��i
  w.onMcv = (m, v) => { if (window.__mcv) window.__mcv.world++; QuaiCanh.trung(m, v); }; // qu�i canh c�y V� L�m Minh Chủ (quaicanh.js): s�t thương gửi m�y chủ
  QuaiCanh.ganWorld(w);
  Net.wsMo({ t: "vao", o: hero.slot | 0, zone: zone.id, chung: chung ? 1 : 0, ten: hero.name }); // ten: máy chủ biết ai (phòng Tống Kim/Viêm Đế) // lu�n gửi chung: m�y chủ biết trang m��i (may-chu/quai-chung.js qcVao)
  VaDoi.ganWorld(laAi(zone) ? w : null);
  VdDoi.ganWorld(laVd(zone) ? w : null);
  QuaiChung.ganWorld(chung ? w : null);
  PhongHoa.ganWorld(laPh(zone) ? w : null);
  TongKim.ganWorld(w); // T��ng Kim b�i thử: ph�ng ��ang m�� �� b�i n�y th� v�o trận
  if (chung && hudMounted) P.hud.msg(`${zone.n} — bãi quái chung: cùng đánh với người chơi khác, chia EXP theo sát thương`, MAU_TIN.kn);
  if (w.auto) w.neo = [w.player.x, w.player.y]; // Trợ Thủ "quanh chỗ bật tự đánh": v�o b�i m��i th� lấy ch�� ��ứng ��ầu ti�n
  // v�o th�nh / th�n l�c tự đánhh ��ang bật (Th�� Đ��a Ph�, trọng thương, Trợ Thủ về l�m vi��c���): tạm dừng tự đánhh ��� kh�ng lao v�o ���nh m��c nh�n
  // (anh 31/10 khuya); ra b�i th� World m��i tự đánhh tiếp, bấm bật lại (Space 2 lần) th� ���nh m��c nh�n như thường. Trợ Thủ ��ang về l�m vi��c ��
  // th�nh / ��i Xa phu th� kh�ng b�o. Boss thế gi��i ��ang �� th�n / th�nh n�y (anh 02/11 ��� ngo�i c��ng): b�o ch��, t��i gần boss l� tự đánhh boss
  if (w.auto && TOWN_KINDS.has(zone.kind)) {
    w.tamDung = true;
    const bt = BossTG.b && !BossTG.b.ket && BossTG.b.bai === zone.id ? BossTG.b : null, sn = SanNhim.s && !SanNhim.s.ket && SanNhim.s.ds.some((r) => r[1] === zone.id && !r[8]);
    if (!thanh && !diXe) P.hud.msg(`Tự đánh tạm dừng ở ${zone.n} (không đánh mốc nhân) — ra bãi luyện công sẽ tự đánh tiếp${bt ? `; boss thế giới ${bt.ten} ${bt.noi || "ngoài thành"} — tới gần boss là tự đánh boss` : ""}${sn ? "; đang có Nhóm bảo phủ ngoài thành — tới gần nhóm là tự đánh nhóm" : ""}`);
  }
  hero.zone = zone.id; save();
  const look = world.player.look;
  let nAct = 0;
  await coHanP(Promise.all(ACTS.map((a) => P.jx.ensure(look, a).finally(() => actPart(++nAct / ACTS.length)))), TAI_PHAN.nguoi, "hình nhân vật", L); // ��� ����i world: kh�ng n�m l��i
  P.audio.playMapMusic(zone.map);
  snapCam();
  if (tilePart) { const tw = map.warm(cam, vw / zoom, vh / zoom); let n = 0; tilePart(tw.length ? 0 : 1); await coHanP(Promise.all(tw.map((p) => p.then(() => tilePart(++n / tw.length)))), TAI_PHAN.o, "ở ảnh bản đồ", L); }
  // h�nh ��ứng của NPC trong khung nh�n l�c v�o (khung như World.draw): tải xong m��i m�� m�n ��� v�o l� thấy NPC ��ứng sẵn, NPC xa tải khi t��i gần
  const gan = world.npcs.filter((n) => n.type && !n.obj && n.x > cam.x - 200 && n.x < cam.x + vw / zoom + 200 && n.y > cam.y - 60 && n.y < cam.y + vh / zoom + 250);
  if (gan.length) await coHanP(Promise.all(gan.map((n) => P.npc.ensure(n.type, "hình NPC"))), TAI_PHAN.quai, "hình NPC", L);
  if (hudMounted) { setHudMap(); skillHud(); }
}

// ---------- v� c�ng: � kỹ n��ng T / P, bảng chọn chi�u, ph�m gắn chi�u (src/game/vocong.js) ----------
// Ph�i m�� v� c�ng (cau-hinh.json voCong.moPhai ��� m�y chủ gửi trong luat; anh duy��t 25/10: l�m b�� m�y + 2 ph�i mẫu Thiếu L�m, Nga My
// trư��c, anh xem xong m��i m�� 8 ph�i c�n lại). Ph�i chưa m��: chi�u học ��ược, ���nh vẫn ���n thường.
function vcOpen() {
  // Nhân vật vô môn phái vẫn dùng được quyền pháp đã học từ Võ sư.
  if (hero && hero.fac == null) return true;
  const L = luat().voCong || ["shaolin", "emei"], f = hero && hero.fac != null && P.factions.find((x) => x.id === hero.fac);
  return !!f && (L.includes("*") || L.includes(f.key));
}
// b�a ��ang c� giữ qua bản ���� (����ng h�� của World m��i chạy lại từ 0)
function carryBuffs() {
  if (!world || world.player.hp <= 0 || !world.player.buffs.size) return null;
  const m = new Map(); for (const [k, b] of world.player.buffs) m.set(k, { ...b, until: b.until - world.time });
  return m;
}
// ���n thường theo vũ kh� ��ang cầm như client settings/clientweaponskill.txt (anh 29/10 lần 2 ��� icon: cong-cu/dung-icon-don-thuong.mjs): tay kh�ng /
// kiếm / ��ao / song kiếm / song ch�y: chi�u 53 "C�ng k�ch vật l�", trường c�n (2) / trường thương (3): chi�u 1, �m kh�: chi�u 2
const donThuong = () => { const k = weaponKind(hero); return k >= 100 ? 2 : k === 2 || k === 3 ? 1 : 53; };
const DON_TEN = { 53: "Công kích vật lý", 1: "Công kích vật lý (trường binh)", 2: "Công kích vật lý (ám khí)" };
const donO = () => { const id = donThuong(); return { ic: P.skillIcon[id] || null, n: DON_TEN[id], tip: `<color=Yellow>${DON_TEN[id]}<color>
Đòn thường của vũ khí đang cầm — ${id === 2 ? "sát thương theo Thân pháp" : "sát thương theo Sức mạnh"}
Bấm Q W E để chọn chiêu khác` }; };
function skillHud() {
  if (!hudMounted || !hero) return;
  const O = hero.oChieu || {}, one = (id) => { const s = id && P.skillDb[id]; return s ? { ic: P.skillIcon[id] || null, n: s.n } : null; };
  P.hud.setSkills({ left: one(O.trai) || donO(), right: one(O.phai) }); // � T tr��ng: ���n thường của vũ kh�
  if (P.vc) for (const id of [O.trai, O.phai, ...quick().map((q) => q && q.s)]) if (id) P.vc.warm(id);
}
// chi�u ��� học d�ng trong trận (bảng chọn chi�u, Trợ Thủ): [{ id, n, lv, kind }]
function skillsUsable() {
  if (!GW || !hero || !P.vc) return [];
  return GW._skillList(hero).filter((id) => ((hero.skills || {})[id] | 0) > 0 && P.vc.sk(id)).map((id) => ({ id, n: P.skillDb[id].n, lv: hero.skills[id] | 0, kind: kindOf(P.skillDb[id], P.skillDb), heal: isHeal(P.skillDb[id], hero.skills[id] | 0) }))
    .filter((x) => x.kind !== "passive" && x.kind !== "other");
}
function setSkill(side, id) {
  const O = (hero.oChieu = hero.oChieu || {}), k = side === "left" ? "trai" : "phai";
  O[k] = id || 0;
  if (world) { world.player.once = null; world.refreshStats(false); } // v�ng s�ng �� � tay phải ����i ch�� s��
  skillHud(); save();
}
// Bảng chọn chi�u (bấm � T / P như client). Tr�i: ���n thường + chi�u tấn c�ng / b�a hại ��ặt ��ược tay tr�i (LRSkill ��� 2); phải: mọi chi�u
// d�ng ��ược (tấn c�ng, b�a hại, b�a lợi, v�ng s�ng ��� v�ng s�ng �� � phải l� v�ng s�ng ��ang bật). Gắn ph�m Q W E��� bản ��ầu ��� bỏ (anh 25/10:
// kh�ng ��n) ��� chi�u hay d�ng k�o v�o thanh d�ng nhanh 1���9.
function skillPick(side, anchor) {
  // ��i��n thoại, � kỹ n��ng ��ang kh�a (dienthoai.js datOKhoa ��� ch�� dòng): chạm � T / P = ra chi�u tay ��� (handUse); m�� kh�a m��i m�� bảng chọn chi�u
  if (DT && DT.on && DT.oKhoa) return handUse(side);
  const old = document.querySelector(".jx-skpick"); if (old) { old.remove(); if (old.dataset.side === side) return; }
  if (!hero) return;
  if (!P.vc) return P.hud.msg("Võ công: thiếu gói assets/web/vocong (node cong-cu/dung-vo-cong.mjs)");
  const O = (hero.oChieu = hero.oChieu || {}), cur = side === "left" ? O.trai : O.phai;
  const list = skillsUsable().filter((x) => side === "right" || ((x.kind === "attack" || x.kind === "curse") && (P.vc.sk(x.id) || {}).lr !== 2));
  const m = document.createElement("div"); m.className = "jx-skpick"; m.dataset.side = side;
  m.innerHTML = [{ id: 0, n: side === "left" ? "Đòn thường" : "Bỏ trống" }, ...list].map((x) => {
    const ic = x.id ? P.skillIcon[x.id] : side === "left" && P.skillIcon[donThuong()]; // � 0 tay tr�i: icon ���n thường của vũ kh�
    return `<div data-id="${x.id}" class="${(cur || 0) === x.id ? "on" : ""}">${ic ? `<img src="assets/web/icon/${ic}" alt="" draggable="false">` : `<span>${x.n}</span>`}</div>`;
  }).join("") + `<p>${list.length ? "Bấm để chọn ô chiêu hay dùng: kéo từ bảng Võ công (F5) vào thanh dùng nhanh 1–9" : "Chưa học chiêu nào dùng được (F5 Võ công: cộng điểm)"}${vcOpen() ? "" : " — phái này đang soát võ công — đánh vẫn đòn thường"}</p>`;
  m.onclick = (e) => { const d = e.target.closest("[data-id]"); if (!d) return; P.audio.ui("click"); if (GW) GW._hideSkTip(); setSkill(side, +d.dataset.id); m.remove(); };
  // r� chu��t l�n chi�u trong bảng chọn: � xem chi�u của game như bảng V� c�ng; ��i��n thoại: chạm 1 lần l� chọn, chạm giữ (contextmenu) ���� xem
  // (anh 30/10 "bấm v�o th� n� ra th�ng tin kĩ n��ng, rất kh� ���� chọn" ��� dienthoai.js kh�ng bắt chạm ��ầu ch�� xem �� .jx-skpick)
  m.onmousemove = (e) => { const d = e.target.closest("[data-id]"); if (!GW) return; if (d && +d.dataset.id) GW._skillTipAt(+d.dataset.id, e); else GW._hideSkTip(); };
  m.oncontextmenu = (e) => { e.preventDefault(); m.onmousemove(e); };
  m.onmouseleave = () => GW && GW._hideSkTip();
  popup(m, anchor.getBoundingClientRect(), "up");
}
// chọn chi�u / vật phẩm cho � d�ng nhanh i (anh 30/10: "c�c � bấm nhanh chưa c� cơ chế ���� ���� hay ���� kĩ n��ng v�o, ��� v�o th� n� ra bảng c�i
// ��ặt"): bảng như bảng chọn chi�u � T / P ��� chi�u chủ ����ng ��� học + thu��c / Th�� Đ��a Ph� ��ang c� trong t�i (s�� b�nh), � ��ang c� th� th�m "Gỡ
// khỏi �". Bấm 1 lần l� ��ặt (chi�u / m�n ��� �� � kh�c th� dời sang); xem: r� chu��t / chạm giữ. M��: bấm � tr��ng, chạm giữ � (��i��n thoại)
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
// r� chu��t l�n � kỹ n��ng T / P: � xem chi�u của game (c�ng khung v��i bảng V� c�ng / � d�ng nhanh); � tr��ng (���n thường) th� kh�ng hi��n
function skillSlotTip(side, e) {
  if (!GW) return;
  const O = (hero && hero.oChieu) || {}, id = side === "left" ? O.trai : side === "right" ? O.phai : null;
  if (id && P.skillDb[id]) GW._skillTipAt(id, e); else GW._hideSkTip();
}

// ---------- bản ���� dựng nguy�n từ client (th�n / th�nh ��� anh mu��n 23/10, thử Ba L��ng huy��n) ----------
// g��p assets/web/map/full/index.json v�o kho bản ����: ảnh �, lư��i vật cản, b�i (kind th�n / th�nh), ảnh bản ���� nhỏ của client
function mergeFullMaps(maps, hud, full) {
  for (const [k, m] of Object.entries(full.maps)) {
    maps.maps[k] = m;
    if (m.mini) hud.M.minimap.maps[k] = { file: "../../web/map/" + m.mini.file, w: m.mini.w, h: m.mini.h, from: "client" }; // t�nh từ assets/ui/hud/
  }
  Object.assign(maps.jmo, full.jmo);
  for (const z of full.zones) if (!maps.zones.some((x) => x.map === z.map)) maps.zones.push(z);
}
const TOWN_KINDS = new Set(["thành", "thôn"]);

// ---------- trọng thương: về th�nh dưỡng sức ----------
const FARM_KINDS = new Set(["chính", "phụ"]);
const REVIVE_HP = 0.1; // TẠM: sinh lực / n��i lực l�c h��i sinh �� th�nh (client kh�ng ghi s�� ��� engine); ng��i dưỡng sức t��i khi ��ầy
// th�nh ���� về (trọng thương, Th�� Đ��a Ph�): client h��i sinh �� ��i��m ��� lưu (nh�n vật m��i: Giang T�n Th�n, bản ���� 20 ��� newplayerini
// irevivalid). Game: Ba L��ng huy��n ��� v�o game cũng ��ứng �� ���y, c� Xa phu / Dược ��iếm / Tạp h�a (bản trư��c về Bi��n Kinh: bản ���� kh�ng NPC,
// từ 26/10 ch�� ��i bằng Xa phu th� kẹt)
const townZone = () => P.maps.zones.find((z) => z.id === START_ZONE) || P.maps.zones.find((z) => z.kind === "thành");
// bảng trọng thương của client (ui\ui3\提示2.ini ��� khung 1 n�t; chữ G_MSG_RENASCENCE "Bạn ��� b�� trọng thương!", n�t G_MSG_BACK_TO_TOWN
// "Về th�nh dưỡng sức" của stringtable_client). Bấm n�t -> về th�nh. Đang tự đánhh th� tự bấm sau AUTO_BACK gi�y (TẠM ��� b�n c�ng auto).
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
  if (TongKim.laTo() || revivePending) return; // T��ng Kim: tongkim.js tự cho ��ứng dậy �� doanh sau 8 gi�y (kh�ng về th�nh)
  reviveAck = false; // chết lần mới: đồng bộ lại sinh lực máy chủ, không chờ nhịp hồi sinh cũ
  if (NPCD) NPCD.close(); // ��ang n�i chuy��n v��i NPC th� ���ng (khung info2 d�ng chung)
  const w = P.win.get("info2"), S = P.win.strings;
  w.sticky = true;
  w.set("Info", (S.G_MSG_RENASCENCE || "Bạn đã bị trọng thương!").trim()).set("OK", (S.G_MSG_BACK_TO_TOWN || "Về thành dưỡng sức").trim());
  // Vi�m Đế Bảo T�ng (player_death.lua): c� H�nh nh�n -> n�t H��i sinh �� nơi xuất ph�t, kh�ng c� -> về Bi��n Kinh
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
    // Trợ Thủ (��ang tự đánhh ��� như tự về th�nh, kh�ng cần bật "Treo ��"; anh 31/10 khuya): về th�nh c� Dược ��iếm, b�n / mua thu��c + Th�� Đ��a Ph�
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
// ��i��m h��i sinh của th�nh (assets/data/revive.json = settings\revivepos.ini): tọa ���� logic client -> bản ���� web như bản ���� nhỏ. Đi��m rơi
// ngo�i phần bản ���� ��� cắt (Bi��n Kinh: cả 4 ��i��m, gần nhất ��� ��i��m 23 ��� l��ch 48 ��i��m khỏi m�p tr�i) th� k�o v�o c�ch m�p 150 ��i��m (��ứng
// s�t m�p th� khung nh�n kh�ng ��i t��i, h�nh b�� khuất) r��i lấy � ��i ��ược gần nhất; l��ch xa hơn 300 ��i��m th� bỏ. Kh�ng c� th� ngẫu nhi�n.
function revivePoint(zone, map) { const l = revivePoints(zone, map); return l.length ? l[Math.floor(Math.random() * l.length)] : null; }
function revivePoints(zone, map) { return selectRevivalPoints(zone,map,P,hero); }

// ---------- NPC của th�n / th�nh (anh ch��t 23/10: NPC tiếp dẫn c�c ph�i �� Ba L��ng ��� 24/10 bỏ Hoa Sơn / V� H��n / Ti�u Dao, c�n 10; n�i chuy��n, nghe gi��i thi��u m�n ph�i, ����ng � l� v�o
// ph�i, nh�n vật vẫn �� bản ���� ���) ----------
// Ch�� ��ứng = dữ li��u M�Y CHỦ (assets/data/mapnpcs.json ��� tools/build-map-npcs.mjs ��ọc �� ��ĩa m�y ảo anh gửi): tọa ���� logic client -> bản
// ���� web như ��i��m h��i sinh. NPC ph�i (dlg = kh�a ph�i) m�� h��i thoại script client (assets/data/npcdialog.json); NPC kh�c chưa c� h��i
// thoại (TẠM b�o); cọc g�� / m��c nh�n / bao c�t (b�i v� sư) ch�� ��ứng ���. Hư��ng ��ứng: dữ li��u m�y chủ kh�ng c� -> hư��ng 0 (TẠM).
// Nhân vật lưu trư��c khi ����i dữ li��u (anh ch��t 24/10 bỏ Hoa Sơn / V� H��n / Ti�u Dao + kỹ n��ng 180): ph�i kh�ng c�n trong g�i v� c�ng
// -> ��� về Vô Môn Phái l�c nạp (fixLooks), �� ���y b�o 1 lần; chi�u kh�ng c�n -> ��� bỏ, trả ��i��m. M�n kh�ng c�n trong kho ���� + ki��u d�ng
// theo ���� mặc: m�y chủ sửa l�c nạp (may-chu/do.js chuan, 25/10).
function saveCleanup() {
  if (hero.lostFac) { P.hud.msg(`Phái ${hero.lostFac} đã bỏ (game còn 10 phái) — ${hero.name} về Vô Môn Phái, điểm kỹ năng đã trả lại`); delete hero.lostFac; save(); }
  if (hero.lostSkills) { P.hud.msg(`Bỏ ${hero.lostSkills} chiêu không còn trong game (kỹ năng 180+) — điểm kỹ năng đã trả lại`); delete hero.lostSkills; save(); }
  haChieu();
}
// chi�u cao hơn mức cấp nh�n vật cho (anh 29/10 ��� c��ng ��i��m như client, rules.js capChieu: nh�n vật c��ng trư��c 29/10, c�ng cụ thử hạ cấp) ->
// hạ về ���ng mức, trả lại ��i��m thừa, b�o 1 lần; m�y chủ cũng hạ l�c lưu (may-chu/api.js luuNv)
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
// Vật ��ặt tr�n bản ���� th�nh (26/10 ��� assets/data/vat-ban-do.json, dữ li��u m�y chủ: Rương chứa ���� Ba L��ng) v�o c�ng danh s�ch: { obj
// (DataID ��� h�nh kho vật), viec ("ruong"), name } ��� bấm như NPC
function zoneNpcs(zone) {
  const m = P.maps.maps[zone.map], c = m && m.client, s = P.maps.scale, them0 = (c && P.npcThem && P.npcThem.maps[c.id]) || [];
  // bản ���� chưa c� NPC m�y chủ (ải Vượt Ải ��� bản ���� client 464) vẫn c� NPC game th�m (Phụng Phụng ��� nhi��m vụ V� L�m Minh Chủ, anh 03/11)
  if (laPh(zone)) return phNpcs(); // Phong Hỏa Li�n Th�nh: NPC ��ại doanh (k��ch bản th�m l�c m�� trận ��� mission.lua)
  if (laTk(zone)) return tkNpcs(); // chiến trường T��ng Kim: Qu�n y + Rương chứa ���� �� 2 hậu doanh (tong-kim.json)
  const L = c && c.region && ((P.mapNpcs && P.mapNpcs.maps[c.id]) || (them0.length ? { talk: [] } : null));
  if (!L) return [];
  const xy = (n) => ({ x: (n.x - c.region[0] * 512) * s, y: ((n.y - c.region[1] * 1024) / 2) * s });
  const vat = (P.vatBanDo && P.vatBanDo.maps[c.id]) || [], them = (P.npcThem && P.npcThem.maps[c.id]) || []; // NPC game th�m (assets/data/npc-them.json)
  // tk: M�� binh quan ("mb") / Qu�n Nhu quan ("qn") T��ng Kim �� Bi��n Kinh (anh 06/11 ��� ��ặc tả ��ợt 2)
  return [...filterFunctionalNpcs([...L.talk, ...them],P.npcDlg,c.id).map((n) => ({ key: n.dlg || null, script: n.script, name: n.name, type: n.res, role: n.kind, ...(n.pld ? { pld: n.pld } : {}), ...(n.sat ? { sat: 1 } : {}), ...(n.tay ? { tay: 1 } : {}), ...(n.pq ? { pq: 1 } : {}), ...(n.vd ? { vd: 1 } : {}), ...(n.mc ? { mc: n.mc } : {}), ...(n.tk ? { tk: n.tk } : {}), ...xy(n) })),
    ...vat.map((o) => ({ obj: o.id, viec: o.viec, script: o.script, name: o.ten, role: "talk", ...xy(o) }))];
}
// vi��c của script khi nhập ph�i (SetFaction / SetCamp / SetRank���, src/game/npcdlg.js) -> nh�n vật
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
    anOpt: (id) => id === "BanDoSatThu" && !satNv(), // Xa phu "Đưa ta đến bản đồ nhiệm vụ sát thủ": ch�� hi��n khi ��ang nhận nhi��m vụ (anh 03/11)
    setRank: (n) => { hero.rank = n; save(); },
    // lựa chọn ��i bản ���� kh�c của script (NewWorld): game chưa c� bản ���� ��� -> b�o (TẠM c�u b�o)
    travel: (id) => { const m = P.maplist.maps[id]; P.hud.msg(`${m ? m.name : "Bản đồ " + id}: chưa có trong game`); },
  };
}

// Bản ���� nhỏ: ảnh + ����i tọa ���� bản ���� web <-> tọa ���� hi��n tr�n client (X = x logic / 256, Y = y logic / 512 ��� như � tọa ����
// của client; x logic = v�ng �� 512 + x m�n h�nh, y logic = v�ng �� 1024 + 2 �� y m�n h�nh; bản ���� web = m�n h�nh client �� 0.75)
function setHudMap() {
  const m = P.maps.maps[world.zone.map], c = m && m.client, reg = c && c.region ? c.region : [0, 0], s = P.maps.scale;
  const fromClient = (X, Y) => [((X + 0.5) * 256 - reg[0] * 512) * s, (((Y + 0.5) * 512 - reg[1] * 1024) / 2) * s];
  P.hud.setMap({ key: world.zone.map, name: world.zone.n + (world.chung ? " (chung)" : ""), toClient: (x, y) => [Math.floor((reg[0] * 512 + x / s) / 256), Math.floor((reg[1] * 1024 + (2 * y) / s) / 512)], fromClient });
  world.fromClient = fromClient; // Trợ Thủ tự đánhh theo tọa ����
}

// ---------- giao di��n client (n�t, menu T�y ch��nh, chat) ----------
let hudMounted = false;
// t�nh n��ng nhiều người: anh sẽ m�� m�y chủ chơi n��i b�� (23/10) -> l�m ��ầy ��ủ khi dựng m�y chủ (T�� ����i, Hảo hữu, Bang ph�i, Ph�ng:
// c� khung cửa s�� client ��� src/game/windows.js; PK: n�t bật tắt của client). Giao d��ch (anh 30/10): n�t Exchange = m�� / ���ng giao d��ch (gdLam)
const ONLINE = { PK: "PK", Rec: "Ghi hình" };
function mountHud() {
  if (hudMounted) return;
  hudMounted = true;
  P.hud.mount($("#hud"), {
    onButton(k, on) {
      P.audio.ui("click");
      if (GW.toggle(k)) return; // Nhân vật, Đ�� d�ng, T�i h�nh trang, V� c�ng, Nhi��m vụ, T�y ch��nh (bảng h�� th��ng)
      if (k === "Horse") return toggleHorse(on);
      if (k === "Sit") {
        if (on && world.riding()) { P.hud.setToggle("Sit", false); return P.hud.canh("Lúc cỡi ngựa không thể thiền tọa!"); } // G_CORESHELL_1 ��� chữ ��ỏ � tin như c�u cảnh b�o client
        if (!world.sit(on)) P.hud.setToggle("Sit", false);
        return;
      }
      if (k === "Auto") return toggleAuto();
      if (k === "TroThu") return TT && TT.toggle();
      if (k === "HuongDan") return HD && HD.toggle(); // Hư��ng dẫn hoạt ����ng (anh 05/11 ��� � 3 c��t icon / � Hoạt ����ng bảng Giang h��)
      if (k === "PhanThan") return;   // G0: Phân Thân đã gỡ khỏi client (nút không làm gì) // Ph�n Th�n (anh 05/11 ��� � 4 c��t icon / � Ph�n th�n bảng Giang h��)
      if (k === "NhomZalo") return NZ && NZ.toggle(); // Nh�m Zalo (anh 09/11 ��� � 5 c��t icon / � Nh�m Zalo bảng Giang h��)
      if (k === "NhanThuong") return nhanThuong();
      if (k === "XepHang") return GW.openXepHang();
      if (k === "SendBtn") return P.hud.send();
      // bi��u cảm như client (bieucam.js): bảng chọn tr�n n�t, bấm mặt -> m� v�o � g� chat
      if (k === "Face") { const inp = P.hud.bot.querySelector(".jx-input"); if (!BieuCam.mo(P.hud.bot.querySelector('[data-k="Face"]'), (ma) => { BieuCam.chen(inp, ma); inp.focus(); })) P.hud.msg("Biểu cảm: thiếu gói assets/ui/bieu-cam (node cong-cu/dung-bieu-cam.mjs)"); return; }
      if (k === "Exchange") return gdLam({ viec: "mo", on: on ? 1 : 0 });
      if (k === "ChoTroi") return GW.cho.moBang(); // n�t Chợ Trời (anh 02/11 ��� ch�� n�t Chạy b�� cũ của thanh dư��i, cong-cu/dung-nut-cho-troi.mjs): bảng Chợ Trời �� ���u cũng m��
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
    onMoi: moiTraLoi, // lời mời t�� ����i: chữ trong � tin h�� th��ng / bi��u tượng (hud.js moiDoi)
    onGoto: diToaDo, onNhiemVu: bamNhiemVu, onDoi: () => { P.audio.ui("click"); P.win.get("team").show(); }, // bảng ����i ngũ -> khung Lập nh�m
    onSlot: quickClick, onSlotMenu: quickMenu, onSlotTip: quickTip,
    onSkillSlot: skillPick, onSkillTip: skillSlotTip, onSlotDown: quickDown,
    onBoCuc: (k) => { P.audio.ui("click"); boCuc(k); }, // thanh Lưu b�� cục � Mặc ����nh � Hủy l�c k�o thả bảng
  });
  GW = new GameWindows(P.win, {
    // oThanh: Kỳ Tr�n C�c ch�� mua �� th�nh / th�n; doi: t�� ����i (khung Lập nh�m)
    P, hero: () => hero, world: () => world, save, saveSettings, oThanh: () => !!world && TOWN_KINDS.has(world.zone.kind), doi: (b) => doiLam(b), msg: (t) => P.hud.msg(t), leaveGame, toggleAuto, toggleSound, get dev() { return devOn() ? dev : null; }, applyBright, doItem, thuongDN, xepHang: () => Net.xepHang(),
    applyLooks: () => world && world.applyLooks(), help: showHelp, baoLoi: () => moBaoLoi({ P, hero: () => hero, world: () => world }), drink, dungPhu: (b) => dungPhu(b), dungVat: (b) => dungVat(b), luat, bought: quickAdd, troThu: () => TT && TT.open(), nhiemVu: () => (hero && world ? nhiemVuDs() : []), bamNv: (k) => bamNhiemVu(k),
    tin: () => P.tin || [], tinXem: () => (hero && hero.auto && hero.auto.tinXem) | 0, daXemTin, quanTri: () => !!(Net.me && Net.me.admin), qtBang: () => qt, // Tin cập nhật, Gi�p ��ỡ (anh 29/10)
    gd: (b) => gdLam(b), // khung giao d��ch (anh 30/10 ��� windows.js _giaoDich)
    cho: (b) => choLam(b), moSap: (on) => moSap(on), // chợ trời (anh 02/11 ��� src/game/chotroi.js)
    dragSkill: (e, id) => dragBegin(e, { s: id, ic: P.skillIcon[id] }),
    skillsChanged: (newId) => { if (world) world.refreshStats(false); skillHud(); if (newId && !(hero.oChieu || {}).trai) P.hud.msg(DT && DT.on ? "Chọn chiêu đánh: chạm nút khóa cạnh ô kỹ năng (mở khóa) rồi chạm ô T" : "Chọn chiêu đánh: bấm ô kỹ năng tay trái (T) ở thanh dưới"); },
  });
  // � chữ g�c tr�i dải tr�n: t�n m�y chủ của nh�n vật, s�� người trực tuyến, ping t��i m�y chủ game
  NPCD = new NpcDialog(P.win, P.npcDlg, npcApi());
  TT = new TroThu(P.win, { P, net: Net, hoi: (...a) => GW.hoi(...a), hero: () => hero, world: () => world, save, saveSettings, msg: (t) => P.hud.msg(t), doItem, farmZones: () => P.maps.zones.filter((z) => FARM_KINDS.has(z.kind) && !z.chiThuyen).sort((a, b) => a.lo - b.lo || (a.kind === "chính" ? -1 : 1)), moBai: (z) => moBai(z), capVao, coChung: (z) => laQc(z), treo: treoStart, shown: (o) => P.hud.setTroThu(o),
    doi: () => doiTt, boCuc, dangKeo: () => !!P.hud.dangKeo, dt: () => DT, hz: () => rafHz, khungNen: () => khungNen, datKhungNen,
    skills: skillsUsable, skillsChanged: () => { if (world) world.refreshStats(false); skillHud(); },
    // anh 03/11: thẻ con Boss Ho�ng Kim (trạng th�i boss), Về th�nh (th�nh c� bản ����), Ti��n �ch ��� Nhi��m vụ ng�y (tulam.js ��� m�� kh�a bằng Xu)
    bossTg: () => BossTG.b, phLich: () => PhongHoa.lich || null, coBai: (id) => P.maps.zones.some((z) => z.id === id), tl: () => hero && TuLam.tl(hero) && { ...TuLam.tl(hero), gia: (hero.tl && hero.tl.gia) || { dt: 10, st: 5 } },
    // Ti��n �ch ��� Tra cứu (anh 05/11): dữ li��u Tra cứu của khung Hư��ng dẫn hoạt ����ng, m�� bảng l��n �� 1 mục
    traCuu: () => (HD ? HD.TC : null), layTraCuu: () => HD && HD.layTc(), moTraCuu: (muc, q) => { if (!HD) return; HD.tim = q || ""; HD.open(1, muc); },
    lichHd: () => (HD ? HD.L : null), // l��ch s��ng (giờ Boss Ho�ng Kim GM ����i �� F10)
    moTl: moKhoaTuLam, tlNut: (loai) => { TuLam.nut(loai); if (TT) TT.render(); }, tlChay: (loai) => TuLam.chay(loai), tlBatDau: () => { TuLam.batDau(); if (TT) TT.render(); }, tlDang: () => TuLam.dang || (TuLam.s.dtDung ? "Đã thôi Dã Tẩu: " + TuLam.s.dtDung : TuLam.s.stDung ? "Đã thôi Sát thủ: " + TuLam.s.stDung : "") });
  HD = new HuongDan(P.win, { P, net: Net, hero: () => hero, nguHanh: (h, lai) => TT.nguHanhDom(h, lai), openTin: () => GW.openTin(), dangMo: (on) => P.hud.setHuongDan(on), chamDo: (co) => P.hud.chamHuongDan(co),
    diBai: (id) => { const z = P.maps.zones.find((x) => x.id === id); if (z) xeToi(z); }, // M4: "Đến" trong tab Map luyện cấp = nhờ Xa phu (cùng đường với NPC)
    tcXong: () => { if (TT && TT.w.visible) TT.render(); } });
  // Ph�n Th�n (anh 05/11): khung thu�; ph�n th�n ��ang theo ����i -> dựng / bỏ nh�n vật m�y �� b�i (phanThanTheo)
  NZ = new NhomZalo(P.win, { P, msg: (t) => P.hud.msg(t) });
  // G0: Phân Thân đã gỡ — không tạo khung PT.
  P.hud.setInfo(() => ({ server: (SERVERS.find((s) => s.id === (hero && hero.server)) || {}).n || "-", online: Net.online || 1, ping: Net.ping }));
  // ��i��n thoại (anh 29/10 ��� mẫu 1 C�� phong; anh 31/10: ��i��n thoại tự bật, ?dt=0 tắt ��� src/game/dienthoai.js); m�y t�nh d�ng chu��t: giao di��n
  // ��i��n thoại khi k�o cửa s�� dọc hẹp (anh 02/11 ��� mt)
  const dtChe = DienThoai.cheDo();
  if (dtChe) DT = new DienThoai({ P, cv, hero: () => hero, world: () => world, GW: () => GW, TT: () => TT, toggleAuto, facOf, tinMoi: tinChuaXem, thuongCho: () => thuongCho, help: showHelp, baoLoi: () => moBaoLoi({ P, hero: () => hero, world: () => world }), joy: joyMove, vut: () => throwHeld(true),
    fps: () => fpsLast, ping: () => Net.ping, online: () => Net.online, mt: dtChe === "mt" });
  chamGiu(() => GW, () => !!(DT && DT.on), P.win); // m�y t�nh bảng: ��� giữ m�n / chi�u ���� xem + n�t vi��c l�m (anh 09/11)
}
let GW = null; // cửa s�� của c�c n�t (src/game/windows.js)
let DT = null; // chế ���� ��i��n thoại dựng dọc (src/game/dienthoai.js) ��� null: giao di��n m�y t�nh
let hangCap = null; // thứ tự cấp trong m�y chủ (nh��p ��� may-chu/xep-hang.js), � Hạng dải tr�n
let buffLuc = 0; // l�c nhận hero.buff (trạng th�i vật phẩm) từ m�y chủ ��� ��ếm l�i giữa 2 nh��p
// c�c trạng th�i vật phẩm ��ang c��ng ch�� s�� (B�ch Quả L�� ��� World.bonus): bật / hết hạn th� t�nh lại ch�� s��
const buffChiSo = (b) => Object.keys(b || {}).filter((k) => { const T = b[k] > 0 && ItemDB.buffDef(k); return !!(T && (T.khang || T.attrs)); }).sort().join(); // + b�a Phong Hỏa (ItemDB.buffDef)
let TT = null; // khung Trợ Thủ (src/game/trothu.js)
let HD = null; // khung Hư��ng dẫn hoạt ����ng (src/game/huongdan.js ��� anh 05/11)
// G0: Phân Thân đã gỡ (không còn khung PT). // khung Ph�n Th�n (src/game/phanthan.js ��� anh 05/11)
let NZ = null; // khung Nh�m Zalo (src/game/nhomzalo.js ��� anh 09/11)
// Ph�n Th�n ��ang theo (phanthan.js doiTheo ��� trạng th�i ��ầy ��ủ { ra, ds: [{ id, ten, snap }] }): World dựng / bỏ nh�n vật m�y �� b�i train
let ptTheo = null;
function phanThanTheo(tt) { ptTheo = tt; if (world && world.datPhanThan) world.datPhanThan(tt, hero); }
// Chat: k�nh c� m�y chủ (may-chu/the-gioi.js) gửi cho mọi người ��� thế gi��i: cả m�y chủ, phụ cận / th�nh th��: c�ng bản ����, ����i ngũ (anh 28/10
// lần 5): người c�ng ����i. Tin của m�nh hi��n ngay khi m�y chủ nhận. K�nh kh�c (m�n ph�i, bang���) chưa c�: ch�� hi��n �� m�y m�nh như trư��c.
const NET_CH = new Set(["CH_WORLD", "CH_NEARBY", "CH_CITY", "CH_TEAM"]);
function sendChat(ch, t) {
  if (ch === "CH_TEAM" && !doiTt) return P.hud.canh("Bạn chưa có đội ngũ — lập nhóm / vào nhóm rồi mới nói được ở Tần số đội ngũ");
  if (!NET_CH.has(ch)) { P.hud.chat(ch, hero.name, t, true); return P.hud.msg("Kênh này chưa có trên máy chủ — tin chỉ hiện ở máy mình. Nói với mọi người: kênh Phụ cận / Thành thị / Thế giới"); }
  Net.chat(hero.slot | 0, ch, t).then(() => P.hud.chat(ch, hero.name, t, true)).catch((e) => { if (e.ma !== "het-phien") P.hud.msg("Chưa gửi được: " + e.message); });
}
// Hẹn giờ chạy cả khi tab ẩn (anh 01/11: ẩn tab / thu nhỏ / cửa s�� kh�c che th� nh�n vật tự chết): nh��p từ lu��ng phụ src/game/dong-ho-nen.js ���
// b�� hẹn giờ của trang b�� tr�nh duy��t h�m t��i 1 lần / ph�t khi ẩn l�u, game b� cả ph�t ���nh nhau m��t l�c. Kh�ng tạo ��ược lu��ng phụ th� setInterval
function henGio(fn, ms) {
  try { const w = new Worker(new URL("./dong-ho-nen.js", import.meta.url)); let chay = false; w.onmessage = () => { chay = true; fn(); }; w.onerror = () => { if (!chay) { chay = true; setInterval(fn, ms); } }; w.postMessage(ms); return; } catch { /* tr�nh duy��t chặn lu��ng phụ */ }
  setInterval(fn, ms);
}
// Thấy nhau tr�n bản ���� (anh mu��n 25/10): ghi m��c v�� tr� / ����ng t�c 4 lần m��i gi�y, gửi l�n m�y chủ t��i ��a 2 lần m��i gi�y ��� c�c nh��p c�ch nhau
// ��� NHIP_CACH ms (anh 01/11: bản trư��c tab ẩn gửi m��i lần lấy m��c, trang c� tiếng th� tr�nh duy��t kh�ng h�m -> 4 nh��p / gi�y, m�y chủ b�o nghi t��ng
// t��c; nd = 1: trang giữ nh��p như vậy ��� may-chu/chong-hack.js) k�m ���� ��ang mặc; nhận người kh�c c�ng bản ���� (World.setOthers) + tin chat m��i; ��o
// ping + s�� người trực tuyến lu�n �� ���y. M��c: [����ng h�� m�y (ms), x, y, hư��ng, ����ng t�c, atkN, ���n 1|2|3 (3 = thi ph�p), thế ���nh 0|1] ��� may-chu/the-gioi.js.
// Anh 02/11 (qu�i chung: "giữa 2 acc vẫn c�n khoảng lag v� delay, kh�ng mượt như game g��c"): ghi m��c 10 lần / gi�y (bản trư��c 4) ��� người xem vẽ
// tr�� ��� khoảng c�ch 2 m��c + ���� chậm mạng l�c nhanh l�c chậm (world.js updateOther): 0,48 gi�y -> khoảng 0,25 gi�y
const SAMPLE_MS = 100, NHIP_CACH = 1000, BOSS_MS = 250;   // kiểm phát hành 11/11/2026: 450 → 1000 ms (giảm một nửa số yêu cầu/ghi D1)
// F12 (12/11/2026): tab ẩn thì giãn nhịp lên 3000 ms cho đỡ tốn pin/mạng. Máy chủ kẹp mỗi nhịp tối đa
// ONL.giayNhipToiDa = 10 s nên nhịp 3 s vẫn tính ĐỦ giờ online (thongke.js).
const NHIP_CACH_AN = 3000;
const trail = [];
const ptTrail = new Map(); // Ph�n Th�n (anh 05/11): m��c của từng ph�n th�n ��ang theo (m� -> m��c) ��� gửi k�m nh��p s.pt, người c�ng b�i thấy (may-chu/the-gioi.js)
let pulsing = false, nhipLuc = -1e9, bossLuc = -1e9;
henGio(async () => {
  if (!world || !hero || !Net.me) { trail.length = 0; return; }
  if(travelBusy||travelQueue?.pending)return;
  const bay = performance.now();
  if (bay - bossLuc >= BOSS_MS) { bossLuc = bay; BossTG.tick(); SanNhim.tick(); QuaiCanh.tick(); } // boss thế gi��i: gửi s�t thương qua k�nh tức thời, m�u ��o�n trư��c, bảng tr�n giữa m�n (4 lần / gi�y như cũ)
  const w = world, p = w.player;
  // ch�� + m� con ��ang nhắm (qu�i chung / Vượt Ải: m� chung cả b�i ��� m.vaDoi): ����i vi�n bật "���nh c�ng mục ti�u" ���nh ���ng con ��� (theoCua)
  const moc = [Math.round(bay), Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.dir, p.act, p.atkN || 0, p.attack === "Attack2" ? 2 : p.attack === "Magic" ? 3 : 1, p.target ? 1 : 0,
    ...(p.target ? [Math.round(p.target.x), Math.round(p.target.y), p.target.vaDoi | 0] : [])];
  trail.push(moc);
  if (trail.length > 12) trail.shift();
  if (w.phanThan.length || ptTrail.size) {
    for (const k of [...ptTrail.keys()]) if (!w.phanThan.some((a) => a.id === k)) ptTrail.delete(k);
    for (const a of w.phanThan) { const L = ptTrail.get(a.id) || ptTrail.set(a.id, []).get(a.id); L.push([Math.round(bay), Math.round(a.x * 10) / 10, Math.round(a.y * 10) / 10, a.dir, a.act, a.atkN || 0, a.attack === "Attack2" ? 2 : a.attack === "Magic" ? 3 : 1, a.fight ? 1 : 0]); if (L.length > 12) L.shift(); }
  }
  // gửi ngay m��c vừa ghi qua k�nh tức thời (anh 01/11 khuya "mọi người thao t�c b�� khựng" ��� người c�ng b�i nhận liền, kh�ng chờ 2 nh��p;
  // may-chu/the-gioi.js "vt"); k�nh chưa m�� th� th�i, nh��p vẫn gửi ��ủ m��c
  Net.wsGui({ t: "vt", tr: [moc] });
  if (pulsing || bay - nhipLuc < (document.hidden ? NHIP_CACH_AN : NHIP_CACH)) return;
  nhipLuc = bay; pulsing = true;
  Net.privateFarmLifecycle?.tick(w);
  const pulseHero=hero,tr = trail.splice(0), bai = baiMoi, extra = takePending(bai);
  baiMoi = null;
  try {
    const daNhan = Net.tinId != null; // lần nh��p ��ầu nhận lại c�c tin gần nhất: th�ng b�o cũ của quản tr�� kh�ng hi��n lại giữa m�n h�nh
    // auto: ủy th�c (may-chu/do.js); hp / mp %: bảng ����i ngũ của ����ng ����i; vs: v�ng s�ng h�� trợ ��ang bật ��� ����ng ����i ��ứng gần ��ược hư��ng (anh 29/10)
    // dv: bản danh s�ch m�n người chơi vứt ra (chung cả b�i ��� anh 30/10) World n�y ��ang c�; kh�c bản m�y chủ th� m�y chủ gửi dc
    const zn = zoneToi ?? w.zone.id, dv = datChung.w === w && datChung.z === zn ? datChung.v : -1, bst = BossTG.layNhip(), nst = SanNhim.layNhip(), mcv = QuaiCanh.layNhip(), vad = VaDoi.layNhip(), vdd = VdDoi.layNhip(), qcd = QuaiChung.layNhip(), phd = PhongHoa.layNhip();
    // chv: bản danh s�ch sạp chợ trời của b�i World n�y ��ang c� (kh�c bản m�y chủ th� m�y chủ gửi cho ��� sapNhan)
    const chv = choV.w === w && choV.z === zn ? choV.v : 0;
    // While the destination loads, the coordinates still belong to the previous map.
    const viTriNhip = zn === w.zone.id ? { x: Math.round(p.x), y: Math.round(p.y) } : {};
    const j = await Net.pulse(hero.slot | 0, { zone: zn, ...viTriNhip, ...((zoneToi != null ? chungToi : w.chung) ? { c: 1 } : {}), lvl: hero.lvl, look: looksOf(hero), tr: w.svTr ? w.svTr(tr) : tr, auto: w.auto ? 1 : 0,
      hp: Math.round((p.hp * 100) / p.hpMax), mp: Math.round((p.mp * 100) / p.mpMax), vs: w.vongPhat(), bl: w.buaPhat(),
      ...(w.phanThan.length ? { pt: w.phanThan.map((a) => ({ i: a.id, tr: (ptTrail.get(a.id) || []).splice(0), vs: a.vs || [], bl: a.bl || [] })) } : {}) }, { ...extra, dv, chv, tc: Math.round(performance.now()), nd: 1, ...(bst ? { bst } : {}), ...(nst ? { nst } : {}), ...(mcv ? { mcv } : {}), ...(vad ? { vad } : {}), ...(vdd ? { vdd } : {}), ...(qcd ? { qcd } : {}), ...(phd ? { phd } : {}) }); // tc: ����ng h�� trang ��� m�y chủ d� t��ng t��c (may-chu/chong-hack.js)
    if(hero===pulseHero)receivePulse(j,w,zn,daNhan,extra && extra.at);
  } catch (e) {
    Net.ping = null;
    if (bai != null && baiMoi == null) baiMoi = bai;
    if (hero===pulseHero&&e.net && extra) { pending.kills.unshift(...extra.k); pending.at.unshift(...extra.at); pending.nhat.unshift(...extra.nhat); pending.deaths += extra.chet; if(!pending.uong.batch)for (const [u, n] of extra.uong) pending.uong.set(u, (pending.uong.get(u) || 0) + n); if (extra.luyen && world) for (const [id, n] of extra.luyen) world.luyenDem.set(id, (world.luyenDem.get(id) || 0) + n); } // Web drink intents remain persisted until ACK.
  } finally { pulsing = false; }
}, SAMPLE_MS);
// qu�i ��� giết / s�� lần trọng thương / thu��c ��� u��ng (m� m�n -> s�� b�nh) chưa gửi (gửi k�m nh��p; rời game th� gửi k�m lần b�o rời).
// at = ch�� từng con chết [x, y, b�i] (kh�ng gửi ��i ��� m�y chủ trả m�n / tiền rơi theo thứ tự con trong k, vẽ rơi ���ng ch�� ���)
// nhat = m� vật tr�n ��ất vừa nhặt; bai = vừa v�o b�i ��� (m�y chủ trả vật c�n nằm tr�n ��ất �� b�i)
function receivePulse(j,w,zn,daNhan,at) {
  if(!Net.server&&(!characterView.accepts(j)||j.drinks&&pending.uong.accepts&&!pending.uong.accepts(j.drinks)))return;
  const p=w.player;
    if (world === w) { w.svSync ? w.svSync(j) : w.setOthers(j.ai); w.phe = j.cp ?? null; } if (world === w && Net.server && j.tt && j.tt.src === "db" && j.tt.hpMax > 0) { p.hpMax = j.tt.hpMax; p.hp = Math.max(Net.server && j.tt.hp <= 0 ? 0 : 1, Math.min(j.tt.hp, j.tt.hpMax)); if (j.tt.mpMax > 0) { p.mpMax = j.tt.mpMax; p.mp = Math.max(0, Math.min(j.tt.mp, j.tt.mpMax)); } } /* sinh luc tuyet doi cua minh: op 68 moi nhat (gateway: tt) */ // cp: phe ��ang theo của m�nh (m�u t�n, v�ng s�ng ��� World.pheMinh)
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
    if (j.gh) ghimNhan(j.gh); // ghim của quản tr�� �� khung chat (anh 03/11)
    ghimDau = false;
    if ("doi" in j) doiApply(j.doi);
    if ("gd" in j) gdApply(j.gd);
    if (j.dc && world === w && w.zone.id === zn) { w.datChung(j.dc.ds); Object.assign(datChung, { w, z: zn, v: j.dc.v }); }
    if (j.cho && world === w && w.zone.id === zn) { Object.assign(choV, { w, z: zn, v: j.cho.v }); sapNhan(w, j.cho.ds); }
    if (j.dat && world === w) for (const v of j.dat) if (v.z == null || v.z === w.zone.id) w.drop(v.x, v.y, { g: v.g, tuoi: v.tuoi || 0.01, ...(v.tien ? { gold: v.tien } : { item: v }) });
    if (hudMounted) for (const m of j.tin) { P.hud.chat(m.ch, m.name, m.text); if (m.qt && daNhan) loaThongBao(m.text); } // qt: th�ng b�o của quản tr�� (bảng quản tr��)
    applyServer(j, at);
}
const pending = { kills: [], at: [], nhat: [], deaths: 0, uong: new Map() };
Net.drinkPacket=o=>!Net.server&&hero&&(hero.slot|0)===o&&pending.uong.batch?pending.uong.batch(256):undefined;
let baiMoi = null;
// danh s�ch m�n người chơi vứt ra (chung cả b�i): World + b�i + bản m�y chủ ��� vẽ (nh��p gửi dv)
const datChung = { w: null, z: null, v: -1 };
// danh s�ch sạp chợ trời của b�i (may-chu/cho-troi.js nhip): World + b�i + bản m�y chủ ��� gửi (nh��p gửi chv)
const choV = { w: null, z: null, v: 0 };
// hao = s�� lần [ra ���n, b�� ���nh tr�ng, sang v�ng bản ���� kh�c] của World từ nh��p trư��c (m�y chủ trừ ���� bền ��� may-chu/do.js hao)
function takePending(bai) {
  const hz = world && world.hao, hao = hz && (hz[0] || hz[1] || hz[2]) ? hz.splice(0, 3, 0, 0, 0) : null;
  // luyen = s�� lần tr�ng qu�i của từng chi�u luy��n từ nh��p trư��c (vocong.js misHit ��� m�y chủ c��ng ���� luy��n, anh 29/10)
  const lk = world && world.luyenDem && world.luyenDem.size ? [...world.luyenDem] : null;
  // hit = ý định từng đòn đánh quái (mã quái, mã chiêu, chí mạng) — máy chủ cộng dồn sát thương PvE
  const hit = world && world.hitLog && world.hitLog.length ? world.hitLog.splice(0, 300) : null;
  // Phong Hỏa: gửi sát thương KÈM NHỊP nữa (dự phòng khi kênh tức thời đổi bãi/đứt) — máy chủ vẫn tự tính sát thương
  const ph = PhongHoa && PhongHoa.laTo && PhongHoa.laTo() ? PhongHoa.layNhip() : null;
  if (!pending.kills.length && !pending.deaths && !pending.uong.size && !pending.nhat.length && bai == null && !hao && !lk && !hit && !ph) return undefined;
  if (lk) world.luyenDem.clear();
  const r = { k: pending.kills.splice(0, 200), chet: pending.deaths, uong: pending.uong.batch?pending.uong.batch():[...pending.uong], nhat: pending.nhat.splice(0), ...(hit ? { hit } : {}), ...(ph ? { ph } : {}), ...(bai != null ? { bai } : {}), ...(hao ? { hao } : {}), ...(lk ? { luyen: lk } : {}) };
  pending.deaths = 0; if(!pending.uong.batch)pending.uong.clear();
  Object.defineProperty(r, "at", { value: pending.at.splice(0, r.k.length) }); // kh�ng ��ếm ��ược -> kh�ng v�o JSON gửi ��i
  return r;
}
// m�u tin trong khung chat (anh 27/10 "nhặt tiền m�u g�, exp m�u g�, ���� hi��n th�� thế n�o ��� kh� quan trọng"): t�n ���� theo m�u t�n vật của client
// (settings\obj\ObjNameColor.ini ��� như t�n ���� nằm tr�n ��ất: trắng / xanh lam c� d�ng / v�ng cam ���� ��ặc bi��t: ���� ch�, mật ����, vật phẩm Kỳ Tr�n C�c);
// kinh nghi��m xanh l� của client (ObjNameColor 0,255,0), tiền xanh ngọc (anh chọn 27/10 ��� kh�c hẳn v�ng của tin thường / t�n ����); c�u cảnh b�o ��ỏ ��
// � tin dư��i khung chat (hud.canh); tin mảnh Sơn H� X� Tắc / ����a ���� ch� v� "h�nh trang ��� ��ầy" ��ỏ như c�u cảnh b�o (anh 27/10). D�ng nhận kinh
// nghi��m khi ���nh qu�i (ri�ng, chia ����i, qu�i chung, Vượt Ải) v� nhặt tiền gửi hud.msg(���, true): ch�� �� thẻ Kh�c (anh 02/11)
const MAU_TIN = { kn: [0, 255, 0], tien: [0, 220, 220], do: [255, 96, 96], ghim: [255, 154, 60] };
// ghim của quản tr�� (may-chu/quan-tri.js ghim ��� anh 03/11 chọn ki��u 1): d�ng [Ghim] ��ầu khung chat (hud.js ghim; ��i��n thoại: ��ầu khung chat ���
// dienthoai.js). Ghim m��i t��i l�c ��ang chơi (kh�ng phải nh��p ��ầu sau khi v�o trang) th� th�m 1 d�ng tin cho người chơi ���� �
let ghimDau = true;
function ghimNhan(g) {
  P.hud.ghim(g);
  if (g.t && !ghimDau) P.hud.msg(`[Ghim] ${g.t}`, MAU_TIN.ghim);
}
// phần thư��ng ��ang chờ nhận (anh 03/11 ��� "nh�n vật ��ủ ��iều ki��n nhận thư��ng nhưng họ qu�n th� l�m sao nhắc", chọn ki��u 1 "chấm ��ỏ c� s��"):
// m�y chủ gửi m��i nh��p ntc = loại thư��ng của n�t Nhận thư��ng c�n nhận ��ược (api.js). S�� ��ỏ tr�n n�t (m�y t�nh: c��t icon dư��i bản ���� nhỏ ��� hud.js
// datThuong; ��i��n thoại: n�t Nhận thư��ng + thẻ Giang h�� + � ��ầu Vi��c cần l�m ��� dienthoai.js _dau), mục c�n qu� trong khung chọn ghi "(c� th��
// nhận)" (nhanThuong). D�ng tin: nh��p ��ầu sau khi v�o game (c�n mấy loại) + loại m��i c� trong l�c chơi (sang ng�y, l�n m��c cấp, ��ủ giờ ph�c
// duy�n ��� Online nhận thư��ng ��� c� c�u b�o ri�ng l�c ��ủ m��c: may-chu/online.js)
const TEN_THUONG = { dn: "Đồng nhập nhận thưởng", cap: "Thưởng thăng cấp", onl: "Online nhận thưởng", pd: "Phúc duyên" };
let thuongCho = [], thuongDau = true, thuongVe = -1; // thuongVe: s�� ��ang vẽ tr�n n�t (-1: chưa vẽ)
function capNhatThuong(ds) {
  if (!hudMounted) { thuongCho = ds; return; } // nh��p t��i l�c thanh giao di��n chưa dựng (lần v�o game ��ầu ��� gotoZone trư��c mountHud): chờ nh��p sau
  const cu = thuongCho; thuongCho = ds;
  if (thuongVe !== ds.length) { thuongVe = ds.length; P.hud.datThuong(ds.length); }
  const moi = thuongDau ? ds : ds.filter((k) => !cu.includes(k) && k !== "onl");
  if (moi.length) P.hud.msg(`${thuongDau ? `Còn ${ds.length} phần thưởng chưa nhận` : "Có phần thưởng mới"}: ${moi.map((k) => TEN_THUONG[k]).join(", ")} — ${DT && DT.on ? "chạm Giang hồ — Nhận thưởng" : "bấm nút Nhận thưởng (dưới bản đồ nhỏ)"}.`, MAU_TIN.tien);
  thuongDau = false;
}
const mauMon = (m) => { const M = (P.roi && P.roi.M.mau) || []; return M[m.db ? 2 : m.d ? 3 : 0] || [255, 255, 255]; };
const fmtSo = (n) => Math.round(n).toLocaleString("vi-VN");
// Kết quả m�y chủ t�nh (may-chu/do.js, 25/10): cấp / kinh nghi��m / ng�n lượng, t�i + ���� mặc, ���� vừa nhặt, phạt khi trọng thương.
// Bản �� m�y (Net.me.nv) cập nhật lu�n ��� kh�ng gọi save(): m�y chủ kh�ng nhận c�c trường n�y từ tr�nh duy��t.
// at = ch�� c�c con qu�i của lần b�o giết n�y: m�n + tiền rơi xu��ng ��ất �� ch�� con ��� (c�n �� b�i ���); nhặt =
// kết quả nhặt vật tr�n ��ất; vut = m�n vừa vứt ra ��ất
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
  // boss thế gi��i (bosstg.js ��� anh 31/10): trạng th�i k�m nh��p (k�nh tức thời chưa m�� / dự ph�ng) + thư��ng theo % s�t thương
  if ("btg" in j) BossTG.capNhat(j.btg);
  if (j.ntc) capNhatThuong(j.ntc); // phần thư��ng ��ang chờ nhận (s�� ��ỏ tr�n n�t Nhận thư��ng)
  if (j.rtb) ruongNhan(j.rtb); // Rương Thần B� ��ang c� (k�nh tức thời chưa m�� / dự ph�ng)
  if (j.btgThuong) BossTG.thuong(j.btgThuong);
  // S��n Nh�m B�o Ph� (sannhim.js ��� anh 03/11): trạng th�i k�m nh��p + thư��ng người ra ���n kết li��u
  if ("snh" in j) SanNhim.capNhat(j.snh);
  if ("mcv" in j) QuaiCanh.capNhat(j.mcv); // qu�i canh c�y V� L�m Minh Chủ
  if (j.snThuong) { if (window.__snThuong !== undefined) window.__snThuong = j.snThuong; SanNhim.thuong(j.snThuong); }
  // Vượt Ải t�� ����i (may-chu/vuot-ai.js ph�ng): trạng th�i ph�ng (k�nh tức thời chưa m��), thư��ng ���m / xong ải + ���� rơi của qu�i chung (nằm ��ất ��
  // ch�� con chết ��� ri�ng m�nh), ����i trư��ng vừa b�o danh cả ����i -> v�o ải
  if ("vaPhong" in j) VaDoi.capNhat(j.vaPhong);
  if (j.vaKq) {
    const r = j.vaKq;
    if (r.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(r.kn)} điểm kinh nghiệm.`, MAU_TIN.kn, true);
    for (const t of r.tin || []) P.hud.msg(t);
    if (world) for (const m of r.nhan || []) if (world.zone.id === m.z) world.drop(m.x, m.y, { g: m.g, item: m });
  }
  if (j.vaDi) { for (const t of j.vaDi.tin || []) P.hud.msg(t); if (j.vaDi.di) diPld(j.vaDi.di); }
  // Vi�m Đế Bảo T�ng (may-chu/viem-de.js ph�ng): như Vượt Ải t�� ����i
  if ("vdPhong" in j) VdDoi.capNhat(j.vdPhong);
  if (j.vdKq) ViemDe.thuong(j.vdKq);
  if (j.vdDi) { for (const t of j.vdDi.tin || []) P.hud.msg(t); if (j.vdDi.di) diPld(j.vdDi.di); }
  // qu�i chung �� b�i train (may-chu/quai-chung.js nhanThuong): kinh nghi��m (người ���nh nhiều nhất nhận trọn, người ���nh phụ theo phần s�t thương) +
  // m�n / tiền rơi �� ch�� con chết (ri�ng người nhận trọn)
  if (j.qcKq) {
    const r = j.qcKq;
    if (r.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(r.kn)} điểm kinh nghiệm.`, MAU_TIN.kn, true);
    for (const t of r.tin || []) P.hud.msg(t);
    if (world) for (const m of r.nhan || []) if (world.zone.id === m.z) world.drop(m.x, m.y, { g: m.g, item: m });
    if (world) for (const o of r.roi || []) if (world.zone.id === o.z) world.drop(o.x, o.y, { g: o.g, gold: o.tien });
  }
  // Phong Hỏa Li�n Th�nh (may-chu/phong-hoa.js nhanThuong): kinh nghi��m giết qu�i + thư��ng thắng trận (c�u ri�ng)
  if (j.phKq) {
    const r = j.phKq, kk = r.kn - (r.thang | 0);
    if (kk > 0) P.hud.msg(`Bạn nhận được ${fmtSo(kk)} điểm kinh nghiệm.`, MAU_TIN.kn, true);
    for (const t of r.tin || []) P.hud.msg(t, r.thang ? MAU_TIN.kn : undefined);
    if (world) for (const m of r.nhan || []) if (world.zone.id === m.z) world.drop(m.x, m.y, { g: m.g, item: m }); // rơi th�m (anh 04/11): nằm ��ất ch�� con chết
  }
  // luy��n kỹ n��ng (anh 29/10 ��� may-chu/do.js luyen*): ���� luy��n + cấp c�c chi�u luy��n (m�y chủ quyết); vừa l�n cấp: b�o + t�nh lại ch�� s��
  if (j.luyen) {
    hero.luyen = j.luyen.exp || {}; hero.skills = hero.skills || {};
    let doiCap = false;
    for (const [id, lv] of Object.entries(j.luyen.lv || {})) if ((hero.skills[id] | 0) !== lv) { hero.skills[id] = lv; doiCap = true; }
    if (doiCap) { if (world) world.refreshStats(false); skillHud(); if (GW) GW.refresh(true); }
  }
  for (const [id, cu, moi] of j.luyenLen || []) P.hud.msg(`${((P.skillDb[id] || {}).n || "Kỹ năng").trim()} luyện thành công: cấp ${cu} — ${moi}`, MAU_TIN.kn);
  const previousLevel=hero.lvl;
  if (j.tui) { Object.assign(hero, j.tui); bagMinus(pending.uong); syncRanged(hero); if (world) world.applyLooks(); skillHud(); } // ����i vũ kh�: icon ���n thường � T // thu��c u��ng m� chưa gửi: trừ lại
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
  if (kq && kq.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(kq.kn)} điểm kinh nghiệm.`, MAU_TIN.kn, true); // c�u client MSG_GET_EXP (g��p c�c con của 1 nh��p)
  // t�� ����i (may-chu/do.js chiaDoi): phần ����ng ����i giết chia cho + l�n cấp th��ng so�i
  if (j.chia && j.chia.kn > 0) P.hud.msg(`Bạn nhận được ${fmtSo(j.chia.kn)} điểm kinh nghiệm (từ tổ đội).`, MAU_TIN.kn, true);
  for (const t of (j.chia && j.chia.tin) || []) P.hud.msg(t);
  for (const t of j.mcTin || []) P.hud.msg(t); // nhi��m vụ V� L�m Minh Chủ: con qu�i nhi��m vụ ����ng ����i hạ gi�p
  if (kq && kq.tin) for (const t of kq.tin) P.hud.msg(t); // Boss S�t thủ: xong nhi��m vụ, nhận S�t Thủ l��nh
  if (j.nv && world) datBossSat();
  if (kq) {
    const here = (i) => { const a = at && at[i]; return a && a[2] === world ? a : null; };
    for (const m of kq.nhan) { const a = here(m.i); if (a) world.drop(a[0], a[1], { g: m.g, item: m }); }
    for (const [i, g, id] of kq.roi || []) { const a = here(i); if (a) world.drop(a[0], a[1], { g: id, gold: g }); }
  }
  const n = j.nhat;
  if (n) {
    if (world) for (const m of n.nhan) if (m.hoi) world.hoiNgay(m.hoi); // b�a Phong Hỏa h��i ngay (may-chu/do.js nhatBua)
    for (const m of n.nhan) { if (m.tin) P.hud.msg(m.tin, MAU_TIN.do); else P.hud.msg([["Nhặt được "], [m.sl ? `${m.sl} ${m.n}` : m.n, mauMon(m)], [m.sl ? (m.con ? ` (còn ${m.con} bình trên đất)` : "") : m.d ? ` (${m.d} dùng)` : " (đồ trắng)"]]); if (world && !m.con) world.dropGone(m.g); }
    if (world) for (const g of n.du || []) world.dropBack(g);
    if ((n.du || []).length) P.hud.msg(`Đã mang đủ ${luat().mang || 60} bình thuốc (mọi loại) — thuốc còn lại vẫn nằm trên đất`);
    if (world) { for (const g of n.mat) world.dropGone(g); for (const g of n.day) world.dropBack(g); }
    if (n.day.length) P.hud.msg("Hành trang đã đầy — đồ vẫn nằm trên đất, dọn túi rồi bấm vào đồ để nhặt", MAU_TIN.do);
    if (world) for (const g of n.vang) world.dropGone(g);
    if (n.tien && world) world.text(world.player, `+${n.tien} lượng`, "#ffe680");
    if (n.tien) P.hud.msg(`Bạn nhận được ${fmtSo(n.tien)} lượng bạc!`, MAU_TIN.tien, true); // c�u client MSG_EARN_MONEY
  }
  if (j.vut && world) world.drop(j.vut.x, j.vut.y, { g: j.vut.g, chung: 1, item: j.vut }); // m�n vứt ra: chung cả b�i (người kh�c nhặt th� nh��p bỏ ��i)
  // ���� bền: c�u client ��� về 0: G_STR_ITEM_ABRADETOZERO (bản VNG: m�n t��n hại, kh�ng d�ng ��ược t��i khi sửa); c�n ��� 5: MSG_ITEM_NEARLY_DAMAGED
  if (j.hao) {
    for (const n of j.hao.hong) P.hud.msg(`${n} — tổn hại, không thể tiếp tục sử dụng — sửa ở cửa hàng (nút Sửa)`);
    for (const n of j.hao.sap) P.hud.msg(`Những thứ bạn trang bị ${n} — sắp bị hao mòn, xin kịp thời xử lý`);
  }
  if (j.phat) P.hud.msg(`Bạn đã trọng thương: mất ${fmtN(j.phat.exp)} kinh nghiệm${j.phat.gold ? `, ${fmtMoney(j.phat.gold)}` : ""}`);
  if (j.uyThac) baoUyThac(j.uyThac);
  if (j.hang !== undefined) hangCap = j.hang;
  // s�ch / ��i��m từ vật phẩm Kỳ Tr�n C�c (m�y chủ giữ): n�ng chi�u t��i cấp t��i thi��u, t�nh lại ��i��m chưa d�ng
  if (j.kn) {
    const K = j.kn; Object.assign(hero, { books: K.books, skMin: K.skMin, kyNangThem: K.kyNangThem, tiemNangThem: K.tiemNangThem, mt: K.mt, tt: K.tt });
    hero.skills = hero.skills || {}; for (const [id, m] of Object.entries(K.skMin)) if ((hero.skills[id] | 0) < m) hero.skills[id] = m;
    hero.pts = null; hero.skPts = null; fixPoints(hero); if (world) world.refreshStats(false); skillHud(); save();
  }
  if (j.buff) { const cu = buffChiSo(hero.buff); hero.buff = j.buff; buffLuc = performance.now(); if (world && buffChiSo(j.buff) !== cu) world.refreshStats(false); } // trạng th�i vật phẩm c�n bao nhi�u gi�y (m�y chủ ��� may-chu/do.js buffCon) // � Hạng dải tr�n (thứ tự cấp trong m�y chủ)
  // chợ trời (may-chu/cho-troi.js): sạp của m�nh (vừa ����nh gi� / thu h��i / m�� / c� người mua) + c�u b�o người b�n
  if (j.sap && !(hero.sap && (hero.sap.v | 0) > (j.sap.v | 0))) hero.sap = j.sap; // bản cũ về mu��n (2 vi��c liền nhau): bỏ
  for (const t of j.choTin || []) baoChoTin(t);
  if (j.tui || j.nv || j.sap) { if (Net.me) Net.me.nv[hero.slot | 0] = JSON.parse(JSON.stringify(hero)); if (GW) { GW.refresh(true); if (j.sap) GW.cho.ve(); } }
  // qu� quản tr�� gửi (bảng quản tr�� ��� may-chu/quan-tri.js): t�i / tiền ��� cập nhật �� tr�n; b�o �� khung tin + khung b�o của client
  if (j.qua && j.qua.length) {
    for (const q of j.qua) P.hud.msg(`Quản trò gửi quà: ${q.ds.join(", ")}${q.loi ? ` — "${q.loi}"` : ""}`, MAU_TIN.tien);
    if (GW) GW.bao(`<color=yellow>Bạn nhận được quà từ quản trò<color>${j.qua.map((q) => `<enter>${q.ds.join(", ")}${q.loi ? `<enter>"${q.loi}"` : ""}`).join("")}`);
  }
  // quản tr�� vừa ����i nh�n vật (may-chu/quan-tri.js ��� anh 04/11): c�u b�o (cấp m��i ��� nhận �� j.nv); giải kẹt: về Ba L��ng ngay
  for (const t of j.qtTin || []) P.hud.msg(t, MAU_TIN.tien);
  if (j.qtDi) { P.hud.msg(j.qtDi.tin || "Quản trò — đưa bạn về Ba Lăng", MAU_TIN.tien); diPld({ z: j.qtDi.z }); }
  for (const t of j.onlBao || []) P.hud.msg(t, MAU_TIN.tien); // Online nhận thư��ng: vừa ��ủ m��c giờ (may-chu/online.js)
  // Bảo rương ���� xanh chờ nhận vừa v�o t�i / t�i ��ầy (may-chu/do.js nhanRuongCho ��� anh 04/11)
  for (const t of j.rxBao || []) P.hud.msg(t, MAU_TIN.tien);
  if (j.pqBao) P.hud.msg(j.pqBao, MAU_TIN.tien); // Ph� Qu� Cẩm Hạp: ��ợt vừa quay c� s�� tr�ng chưa nhận (may-chu/phu-quy.js bao)
  // Ph�n Th�n (may-chu/phan-than.js ��� anh 05/11): giờ c�n lại / ph�n th�n ��ang theo (kh�c phi�n bản th� tải ��ầy ��ủ), c�u b�o (hết giờ, tiền c�ng)
  // G0: bỏ xử lý j.pt — Phân Thân đã gỡ khỏi client
  for (const t of j.ptTin || []) P.hud.msg(t, MAU_TIN.tien);
  // T��ng Kim trận thật (anh 06/11 ��� may-chu/tong-kim.js ketThuc ghi h.tkTin, nh��p gửi như qu� quản tr��): thư��ng cu��i trận ��� c�u b�o + khung b�o của client
  // c�n �� chiến trường (bảng kết quả Chiến b�o ��ang m�� ��� tkchienbao.js): ch�� in d�ng tin, kh�ng m�� khung b�o ��� l�n bảng (thử 06/11: khung b�o m�� c�ng l�c
  // bảng kết quả, che mất m��t phần). D�ng thư��ng ch�� in �� ���y (Chiến b�o kh�ng in thư��ng ��� khỏi lặp 2 lần)
  if (Array.isArray(j.tkTin) && j.tkTin.length) {
    const L = j.tkTin.map((t) => (typeof t === "string" ? t : t && (t.tin || t.t || t.text)) || "").filter(Boolean);
    for (const t of L) P.hud.msg(t.replace(/<color=?\w*>/g, ""), MAU_TIN.tien);
    if (GW && L.length && !TongKim.laTo()) GW.bao(`<color=yellow>Tống Kim — thưởng cuối trận<color>${L.map((t) => `<enter>${t}`).join("")}`);
  }
  if(j.nhipBo?.mana)applyManaSnapshot(hero,world,pending.uong.cid,j.nhipBo.mana,pending.uong.size>0);
  if(!Net.server)characterView.observe(j);
  return true;
}
// Nhận thư��ng (n�t c��t icon phải / bảng Giang h�� ��i��n thoại ��� anh 30/10 "gom c�c loại thư��ng v�o ���y"): khung Say chọn Đ��ng nhập nhận thư��ng
// hoặc Online nhận thư��ng (anh 31/10 khuya ��� t�ch lũy online m��c 1 / 2 / 3 giờ). Khung Đ��ng nhập ��ang m�� th� bấm lại = ���ng như trư��c
function nhanThuong() {
  if (!hero || !NPCD) return;
  if (GW && GW.W.get("loginprize") && GW.W.get("loginprize").visible) return GW.openLoginPrize();
  const co = (k) => TEN_THUONG[k] + (thuongCho.includes(k) ? " <color=green>(có thể nhận)<color>" : ""); // mục c�n qu� chờ nhận (capNhatThuong)
  NPCD.choose("msgsel", "InfoText", richText("Đại hiệp, xin hãy chọn phần thưởng:", hero.name),
    [[co("dn"), () => GW.openLoginPrize()], [co("cap"), () => thuongCap({ viec: "mo" })], [co("onl"), () => thuongOnline({ viec: "mo" })], [co("pd"), () => phucDuyen({ viec: "mo" })], ["Kết thúc", null]]);
}
// Ph�c duy�n (anh 31/10 khuya lần 2 ��� may-chu/phuc-duyen.js, lời V� L�m Minh Truyền Nh�n của client): say / talk / tin như Online nhận thư��ng;
// shop: 93 = m�� cửa h�ng Thần b� Thương Nh�n Li��u Ất (gi� ��i��m ph�c duy�n ��� windows.js openShop(93, "pd"))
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
// Ph� Qu� Cẩm Hạp ��� Thần T�i Bi��n Kinh (anh 03/11 ��� may-chu/phu-quy.js, c�u theo script m�y chủ fuguijinhe.lua): say { text, opts: [[nh�n, vi��c,
// s�� h��p mua]] } / talk (xong quay lại khung) / tin ��� như Ph�c duy�n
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
// Nhi��m vụ V� L�m Minh Chủ hằng ng�y (anh 03/11 ��� may-chu/minh-chu.js, c�u theo script m�y chủ activitysys\config\32): Hắc Bạch Sứ Giả (Bi��n Kinh,
// Ba L��ng ��� NPC cờ mc "su") / người nhận thư (Ti��u Chi�u, Phụng Phụng ��� mc "thu": b.ai = t�n): say / talk / tin như Ph� Qu�; n�i hết c�u v��i sứ
// giả th� quay lại khung ��ầu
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
// H�i c�y (nhi��m vụ thu thập ��� gatherobj.lua): hỏi m�y chủ h�i ��ược kh�ng -> thanh "Đang thu thập" (khung client progressbar.ini ��� windows.js
// tienDo) haiGiay gi�y; ��i / ���nh / b�� ���nh / chết l� hỏng (progressconfig.txt d�ng 1: EVENT_MOVE, EVENT_ATTACK, EVENT_ATTACKED, EVENT_DEATH���);
// ��ủ giờ -> m�y chủ ph�t 1 c�y; c�y vừa h�i ẩn cd gi�y (m�y chủ cũng chặn h�i lại)
let haiDang = null;
function haiCay(n) {
  if (!hero || !world || haiDang || !GW) return;
  const id = n.mc.cay;
  haiDang = { id };
  const p0 = world.player; p0.target = null; if (p0.act === "attack") world.setAct(p0, "stand"); // h�i: th�i ���nh mục ti�u cũ (vừa hạ qu�i canh)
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
// c�y vừa h�i: bỏ khỏi b�i giay gi�y r��i trả lại (như gatherobj.lua KillNpcWithIdx ��� c�y mọc lại)
function anCay(w, id, giay) {
  const i = w.npcs.findIndex((q) => q.mc && q.mc.cay === id); if (i < 0) return;
  const n = w.npcs[i]; w.npcs.splice(i, 1);
  setTimeout(() => { if (world === w && !w.npcs.includes(n)) w.npcs.push(n); }, (giay || 60) * 1000);
}
// Thư��ng th��ng cấp (anh 02/11 ��� may-chu/thuong-cap.js): như Online nhận thư��ng ��� say / talk (c�c trang m��c, xong quay lại khung) / tin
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
// Online nhận thư��ng: m�y chủ trả say { text, opts: [[nh�n, vi��c]] } | talk [c�u] (xong quay lại khung), tin = c�u b�o khung tin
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
// Ủy th�c (27/10 ��� may-chu/do.js): m�y chủ vừa c�y thay l�c vắng mặt -> bảng t��ng kết trong khung h��i thoại của client (khung Say)
const gioPhut = (s) => { const g = Math.floor(s / 3600), p = Math.floor((s % 3600) / 60); return g ? `${g} giờ${p ? ` ${p} phút` : ""}` : `${p} phút`; };
// Gọn trong 6 d�ng của � lời khung Say (377 �� 96, chữ 14 ��� ~53 k� tự / d�ng; anh 27/10 "giao di��n kết th�c ủy th�c hơi lỏ": bản ��ầu li��t k�
// từng m�n, tr�n ��� n�t Đ�ng): ���� giữ lại g��p theo s�� d�ng; t�n từng m�n + s�� b�n / bỏ qua ��ưa xu��ng khung tin h�� th��ng.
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
  const DB = Object.entries(k.dacBiet || {}); // ���� ch�, mật ����, Thủy Tinh ��� (m�y chủ nhặt lu�n)
  if (DB.length) P.hud.msg(`Ủy thác nhặt được: ${DB.map(([n, c]) => `${c} ${n}`).join(", ")}`);
  if (k.giuN) P.hud.msg(`Đồ ủy thác giữ lại: ${k.giu.map((x) => `${x.n}${x.d ? ` (${x.d} dùng)` : ""}`).join(", ")}${k.giuN > k.giu.length ? ` — (${k.giuN} món)` : ""}`);
  if (k.ban + k.day || k.bo) P.hud.msg(`Ủy thác: bán ${fmtN(k.ban + k.day)} món được ${fmtMoney(k.banTien)}${k.day ? ` (${k.day} món vì túi đầy)` : ""}${k.bo ? ` — bỏ qua ${fmtN(k.bo)} món (bị lọc nhặt)` : ""}`);
  if (NPCD) NPCD.choose("msgsel", "InfoText", richText(L.join("<enter>"), hero.name), [["Đồng", null]]);
}
// ---------- D� Tẩu (anh 27/10: "l�m d� tẩu, tham khảo client") ��� luật �� m�y chủ (may-chu/da-tau.js, theo script client seasonnpc.lua) ----------
// ---------- Phong L��ng Đ�� (anh 27/10 ��� may-chu/phong-lang-do.js, assets/data/phong-lang-do.json ��� cong-cu/dung-phong-lang-do.mjs) ----------
// Bản ���� 336 dựng nguy�n 2 bờ (s�ng chặn giữa ��� lư��i vật cản client): bờ Nam = b�i 336 (Xa phu thả �� ch�� waypoint của client), bờ Bắc = b�i
// 3360 (chiThuyen ��� ch�� t��i bằng thuyền, kinh nghi��m +20 % m�y chủ t�nh). Thuyền phu bờ Nam (script south_boatman*.lua): b�o danh giờ chẵn
// 10 ph�t, v� qua khung Giao vật phẩm -> thuyền 337���339 (b�i "thuyền"). Tr�n thuyền m��i người ���nh qu�i của m�nh: ��ếm giờ theo l��ch m�y chủ
// (pldTick) ��� ph�t baoDanh thuyền chạy, sinh thuyTac Thủy tặc; c�c ph�t dauLinh m��i lần 1 Thủy tặc ��ầu lĩnh; ph�t capBo hỏi m�y chủ cập bờ ->
// bờ Bắc. C�u b�o của fld_smalltimer.lua / mission.lua. Thuyền + bờ Bắc kh�ng d�ng Th�� Đ��a Ph�; Thuyền phu bờ Bắc ��ưa về bờ Nam (200 lượng).
const laThuyen = (z) => !!z && z.kind === "thuyền";
const laAi = (z) => !!z && z.kind === "ải"; // Vượt Ải (b�i 464 sơ cấp / 480 cao cấp ��� cong-cu/dung-vuot-ai.mjs)
const laDao = (z) => !!z && z.kind === "đảo"; // Đảo Tẩy Tủy (bản ���� 242 ��� cong-cu/dung-tay-tuy.mjs)
const laTk = (z) => laZoneTk(z); // chiến trường T��ng Kim 380 (kind "tongkim" ��� ch�� v�o qua M�� binh quan Bi��n Kinh; tongkim.js)
const vaoDuoc = (z) => Net.server ? true : (laTk(z) ? false : laVd(z) ? !!(hero.vd && hero.vd.dang && !hero.vd.dang.ket) : laAi(z) ? !!(hero.va && hero.va.dang && P.maps.zones.some((x) => x.id === z.id && x.cap === hero.va.dang.cap)) : laPh(z)||z.chiThuyen||laThuyen(z) ? hero.viTri?.z===z.id&&Number.isFinite(hero.viTri.x)&&Number.isFinite(hero.viTri.y) : true);
const camPhu = () => !!(hero.pld && (hero.pld.bac || hero.pld.chuyen)) || (!!world && (laThuyen(world.zone) || !!world.zone.chiThuyen || laAi(world.zone) || laVd(world.zone) || laDao(world.zone) || laTk(world.zone))); // T��ng Kim: rời trận �� Qu�n y hậu doanh
// ch�� v�o b�i khi kh�ng c� ch�� ��ứng sẵn: bờ Nam = ch�� Xa phu thả; bờ Bắc = ch�� cập bờ của bến; thuyền = 1 ��i��m ngẫu nhi�n tr�n thuyền
function diemVao(z) {
  if (laAi(z)) return P.vuotAi ? P.vuotAi.vao : null;
  if (laDao(z)) return P.tayTuy ? P.tayTuy.vao : null;
  const D = P.pld; if (!D) return null;
  if (z.id === D.nam) return D.vao;
  if (z.id === D.bac) return D.doBo[(((hero.pld && hero.pld.ben) || 1) - 1) % D.doBo.length];
  if (laThuyen(z)) return D.thuyen[Math.floor(Math.random() * D.thuyen.length)] || null;
  return null;
}
// ��i��m ��ặt qu�i của b�i tr�n bản ���� dựng nguy�n (assets/data/mapnpcs.json maps[m� client].mobs ��� qu�i của b�i), px bản ���� web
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
let pldLich = null; // l��ch chuyến m�y chủ gửi: { chuyen, t, gio, baoDanh, dauLinh, capBo, thuyTac } + lech (giờ m�y chủ ��� giờ m�y)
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
// phản h��i Phong L��ng Đ�� (Thuyền phu hoặc c�ng cụ thử)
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
// m�y chủ bảo ��i (��� thu v� / ph�): ��ang tải d�� bản ���� kh�c th� chờ tải xong r��i ��i ��� gotoZone l�c ��ang tải bỏ qua l��nh m��i (thử Vượt Ải 28/10:
// vừa về Ba L��ng bấm v�o ải ngay -> mất ph�, kh�ng sang ải)
function diPld(di) {
  const z = P.maps.zones.find((x) => x.id === di.z);
  // tr�nh duy��t c�n bản danh s�ch b�i cũ (chưa c� b�i m�y chủ vừa th�m ��� vd ��ảo Tẩy Tủy): b�o, kh�ng ��ứng im (anh 28/10)
  if (!z) { P.hud.canh("Trình duyệt chưa có bản đồ này — tải lại trang (F5) rồi nói chuyện lại với NPC"); return; }
  if (NPCD) NPCD.close();
  const at = Array.isArray(di.at) ? di.at : null, di1 = () => gotoZone(z, di.hoiSinh ? { revive: true, at } : { ...(at ? { at } : {}), ...(di.chung ? { chung: true } : {}) }).catch(fail); // chung: bản qu�i chung (Boss S�t thủ ��� c�ng cụ thử)
  if (zoneLoad) zoneLoad.catch(() => {}).finally(di1); else di1();
}
// tr�n thuyền: b�o giờ, sinh Thủy tặc / ��ầu lĩnh, t��i giờ th� cập bờ (m��i khung h�nh ��� ch�� l�m khi t��i m��c)
function pldTick() {
  const w = world; if (!w || !laThuyen(w.zone) || !pldLich || zoneLoad) { if (P.hud && P.hud.thuyenOn && !(w && (laAi(w.zone) || laVd(w.zone)))) P.hud.setThuyen(null); return; }
  const L = pldLich, t = (Date.now() + L.lech - L.chuyen) / 60000, phut = Math.floor(t), S = w._pld || (w._pld = { bao: new Set(), chay: false, ra: 0, cap: 0 });
  const bao = (k, txt) => { if (!S.bao.has(k)) { S.bao.add(k); P.hud.msg(txt); } };
  if (performance.now() - (S.hoi || (S.hoi = performance.now())) > 30000) { S.hoi = performance.now(); pld({ viec: "lich" }); } // hỏi lại l��ch (l��ch ����ng h��, m�y chủ kh��i ����ng lại)
  const dot = L.dotThuyTac || [L.baoDanh], ra = L.dauLinh.filter((m) => t >= m).length, keDl = L.dauLinh.find((m) => t < m), keDot = dot.find((m) => t < m);
  // d�ng ��ếm giờ giữa tr�n m�n h�nh (anh 27/10 "hi��n th�� thời gian c�n lại của thuyền v��i thời gian ��ầu lĩnh xuất hi��n")
  const mmss = (m) => { const s = Math.max(0, Math.ceil(m * 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  P.hud.setThuyen(t < L.baoDanh ? `Thuyền rời bến sau ${mmss(L.baoDanh - t)}` : [`Đến bờ Bắc sau ${mmss(L.capBo - t)}`,
    keDl != null ? `Đầu lĩnh ${ra + 1}/${L.dauLinh.length} sau ${mmss(keDl - t)}` : `Đầu lĩnh — ra đủ ${L.dauLinh.length}`,
    keDot != null ? `Thủy tặc đợt ${dot.length - dot.filter((m) => m > t).length + 1}/${dot.length} sau ${mmss(keDot - t)}` : `Thủy tặc — ra đủ ${dot.length} đợt`].join("  ·  "));
  if (t < L.baoDanh) { if (phut > 0 && phut % 3 === 0) bao("r" + phut, `còn ${L.baoDanh - phut} phút rời bến`); return; } // b�o danh: chưa ���nh nhau
  if (!S.chay) { S.chay = true; S.dot = 0; P.hud.msg("Thuyền đi rồi! 30 phút sau sẽ đến bờ Bắc Phong Lăng Độ."); }
  // Thủy tặc theo ��ợt (cau-hinh.json phongLangDo.dotThuyTac ��� client 1 ��ợt 30 con l�c thuyền chạy): m��i ��ợt thuyTac con, s��ng t��i ��a songToiDa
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
  if (t >= L.capBo && performance.now() - S.cap > 5000) { S.cap = performance.now(); pld({ viec: "cap" }); } // m�y chủ chưa t��i giờ th� 5 gi�y hỏi lại
}
// ---------- Phong Hỏa Li�n Th�nh (anh 04/11 ��� src/game/phonghoa.js, may-chu/phong-hoa.js, assets/data/phong-hoa.json ��� cong-cu/dung-phong-hoa.mjs) ----------
// V�� binh th�nh m�n Bi��n Kinh (script\global\map_helper.lua) m�� l��i l�c trận nhận b�o danh (19:00 ��� cau-hinh phongHoa.gio); bản S1 bỏ bản ���� b�o danh 518: lời Tư��ng qu�n thủ th�nh
// (cd_signnpc.lua) ngay sau ���, n��p ph� l� v�o ��ại doanh. Trong trận: Qu�n Nhu quan b�n thu��c, Rương chứa ����, Xa phu về Bi��n Kinh (cd_transer.lua).
// Trợ Thủ kh�ng tự ��i (anh 04/11 "người chơi tự ��i"); t�y chọn "�� lại trận" (hero.auto.ph.o): h��i sinh �� ��ại doanh tự ra ���nh tiếp, sắp hết thu��c mua ��
// Qu�n Nhu quan, kh�ng về b�i treo; hết trận về Bi��n Kinh th� Trợ Thủ vi��c �� th�nh r��i về b�i treo như thường
const laPh = (z) => !!z && z.kind === "chiến" && !laTk(z); // kh�ng bao giờ l� chiến trường T��ng Kim (kind "tongkim" ��� ��ặc tả ��ợt 2)
const PH_THANH = 37; // Bi��n Kinh ��� th�nh phe Kim của k��ch bản g��c
const phO = () => !!(hero && hero.auto && hero.auto.ph && hero.auto.ph.o);
const phHoiSinh = () => { const L = (P.phongHoa && P.phongHoa.hoiSinh) || []; return L.length ? L[Math.floor(Math.random() * L.length)] : null; };
function phNpcs() {
  const D = P.phongHoa; if (!D) return [];
  return [...D.quanNhu.map(([x, y]) => ({ name: "Quân Nhu quan", type: "enemy005", role: "talk", ph: "qn", x, y })),
    ...D.ruong.map(([x, y]) => ({ name: "Rương chứa đồ", type: "passerby198", role: "talk", viec: "ruong", x, y })),
    { name: "Xa phu", type: "passerby040_4", role: "talk", ph: "xp", x: D.xaPhu[0], y: D.xaPhu[1] }];
}
// về Bi��n Kinh (Xa phu ��ại doanh, hết trận, chưa b�o danh): ��ang tự đánhh th� Trợ Thủ vi��c �� th�nh r��i về b�i treo (như về th�nh dưỡng sức)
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
// ---------- T��ng Kim trận thật (anh 06/11 ��� ��ặc tả ��ợt 2: src/game/tongkim.js, may-chu/tong-kim.js lam, assets/data/tong-kim.json) ----------
// Bi��n Kinh: M�� binh quan (npc-them.json tk "mb" ��� b�o danh, chọn phe, n��p ph�, v�o lại trận) / Qu�n Nhu quan (tk "qn" ��� shop ��i��m T��ng Kim, ���c Nhạc Vương
// Kiếm): m�y chủ trả say { text, opts: [[nh�n, vi��c, x?]] } / talk { text } / vao { zone, at } / shop { hang: [[k, gi�]], diem } / tin ��� khung h��i thoại của client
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
    // cửa h�ng Qu�n Nhu quan: h�ng + gi� ��i��m T��ng Kim (windows.js openShop tiền "tk" ��� mua qua act muaTk)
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
// v�o chiến trường (m�y chủ ��� nhận b�o danh / cho v�o lại): ��ang tải d�� bản ���� kh�c th� tải xong r��i ��i (như diPld)
function tkVaoTran(vao) {
  const z = P.maps.zones.find((x) => x.id === vao.zone);
  if (!z) { P.hud.canh("Trình duyệt chưa có bản đồ chiến trường Tống Kim — tải lại trang (F5) rồi nói chuyện lại với Mộ binh quan"); return; }
  if (NPCD) NPCD.close();
  thanh = null; diXe = null;
  const di = () => gotoZone(z, Array.isArray(vao.at) ? { at: vao.at } : {}).catch(fail);
  if (zoneLoad) zoneLoad.catch(() => {}).finally(di); else di();
}
// về Bi��n Kinh (hết trận / kh�ng c� t�n trong trận / rời chiến trường �� Qu�n y): ch�� về của g�i bản ���� (tong-kim.json bienKinh.ra), kh�ng c� th� ��i��m h��i
// sinh của th�nh; ��ang tự đánhh th� Trợ Thủ l�m vi��c �� th�nh r��i về b�i treo (như rời Phong Hỏa)
function tkVeBienKinh(cau) {
  const z = P.maps.zones.find((x) => x.id === TK_THANH); if (!z) return;
  if (cau) P.hud.msg(cau, MAU_TIN.tien);
  if (NPCD) NPCD.close();
  if (world && world.auto) thanh = { buoc: "di", t0: performance.now(), why: "rời chiến trường Tống Kim" };
  const ra = TongKim.D && TongKim.D.bienKinh && TongKim.D.bienKinh.ra;
  const di = () => gotoZone(z, ra ? { at: ra } : {}).catch(fail);
  if (zoneLoad) zoneLoad.catch(() => {}).finally(di); else di();
}
// v�o game m� ch�� lưu �� chiến trường: hỏi m�y chủ v�o lại (viec "vao" ��� kh�ng thu ph�; c� t�n trong trận ��ang b�o danh / ���nh th� trả ch�� �� hậu doanh) -> { zone,
// at } ��� kh�ng ��ược th� Bi��n Kinh (ch�� về của g�i bản ����). Chờ t��i ��a 6 gi�y
async function tkDangNhap() {
  let j = null;
  try { j = await Promise.race([Net.tongKim(hero.slot | 0, { viec: "vao" }), new Promise((r) => setTimeout(() => r(null), 6000))]); } catch { j = null; }
  const z = j && j.vao && P.maps.zones.find((x) => x.id === j.vao.zone);
  if (z) return { zone: z, at: Array.isArray(j.vao.at) ? j.vao.at : null };
  await coHanP(TongKim.napDuLieu(), 4000, "dữ liệu Tống Kim");
  const bk = P.maps.zones.find((x) => x.id === TK_THANH), ra = TongKim.D && TongKim.D.bienKinh && TongKim.D.bienKinh.ra;
  return bk ? { zone: bk, at: ra || null } : null;
}
// NPC 2 hậu doanh (tong-kim.json phe[i].hau): Qu�n y (mẫu client 55 T��ng / 49 Kim ��� b�n thu��c, rời chiến trường) + Rương chứa ����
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
// Qu�n y hậu doanh (client marshal/doctor.lua: "Hậu doanh do ta phụ tr�ch!���" + Sale thu��c): mua thu��c (cửa h�ng thu��c 39 ��� lượng), rời chiến trường về Bi��n
// Kinh (v�o lại �� M�� binh quan: giữ phe, ��i��m, chức, kh�ng thu ph� lần nữa)
function tkQuanY(n) {
  if (!NPCD || !hero) return;
  NPCD.choose("msgsel", "InfoText", richText("Quân y: Hậu doanh do ta phụ trách! Ngươi có cần giúp đỡ gì không?", hero.name, n.name),
    [["Mua dược phẩm", () => GW && GW.openShop(39)],
     ["Rời chiến trường", () => NPCD.choose("msgsel", "InfoText", richText("Quân y: Rời chiến trường về Biện Kinh? Muốn quay lại thì nhờ Xa phu đưa đến Điểm báo danh Tống Kim — vẫn giữ phe, điểm và chức, không phải nộp phí lần nữa.", hero.name, n.name),
       [["Về Biện Kinh", () => { P.audio.ui("click"); tkVeBienKinh(); }], ["Ở lại", null]])],
     ["Không cần", null]]);
}
// Trợ Thủ "�� lại trận": sắp hết thu��c (mức Treo m�y) -> chạy về Qu�n Nhu quan gần nhất mua theo danh s�ch mua của Treo m�y (kh�ng b�n / cất); 60 gi�y
// m��i thử lại 1 lần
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
    // kh�ng mua th�m ��ược b�nh n�o (thiếu tiền / t�i ��ầy): 5 ph�t sau m��i thử lại ��� kh�ng chạy ��i chạy lại bỏ ���nh
    const duoc = hpPotions() + mpPotions() > truoc;
    if (!duoc) P.hud.canh("Trợ Thủ: không mua được thuốc ở Quân Nhu quan (thiếu tiền hoặc hành trang đầy) — đánh tiếp, 5 phút sau thử lại");
    phMua = null; phMuaLuc = performance.now() + (duoc ? 60000 : 300000); if (world) world.holdMove = false;
  });
}
// ---------- Boss S�t thủ (anh 27/10 ��� may-chu/sat-thu.js, assets/data/sat-thu.json ��� cong-cu/dung-sat-thu.mjs) ----------
// Nhiếp Th� Trần (Ba L��ng): nhận nhi��m vụ theo bậc cấp, chọn 1 trong 20 boss, hợp th�nh S�t thủ giản. C� nhi��m vụ th� v�o b�i của boss l� boss
// ��ứng �� ch�� của n� (boss ri�ng từng người như qu�i b�i luyện công), t�n cam "BOSS S�t thủ - t�n"; hạ xong m�y chủ trả thư��ng (do.js loại 3).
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
// boss của nhi��m vụ ��ang nhận �� b�i ��ang ��ứng: chưa c� th� dựng �� ch�� của n� (mẫu, cấp, h�� m�y chủ b��c); ����i / bỏ nhi��m vụ th� bỏ boss cũ
function datBossSat() {
  const w = world; if (!w || !hero) return;
  const S = hero.satThu, b = S && S.nv && P.satThu ? P.satThu.boss[S.nv] : null;
  const cu = w.mobs.find((m) => m.sat && m.alive && !m.vaDoi); // boss ri�ng (boss chung �� bản qu�i chung: quaichung.js ��� m.vaDoi)
  if (cu && (!b || cu.sat !== S.nv)) w.mobs.splice(w.mobs.indexOf(cu), 1);
  // b�i c� bản qu�i chung (anh 03/11 "��ưa boss s�t thủ l�n b�i chung hết"): boss ch�� ra �� bản chung, m�y chủ sinh (may-chu/quai-chung.js satBai)
  if (!b || b.bai !== w.zone.id || laQc(w.zone) || (cu && cu.sat === S.nv) || w.mobs.some((m) => m.sat === S.nv && !m.alive && !m.vaDoi)) return;
  const m = w.spawnMob(false, 0, { id: b.tpl, lvl: b.lv, series: S.he | 0, at: [b.x, b.y], sat: S.nv, ten: `BOSS Sát thủ - ${b.ten}` });
  // m�u �� h�� s�� bậc (cau-hinh.json satThu.mau ��� ��o t��c ���� hạ 27/10; ngo�i h�� s�� b�i canBang như qu�i thường)
  const k = ((luat().satThu || {}).mau || {})[b.cap];
  if (m && k > 0) { m.hpMax = Math.max(1, Math.round(m.hpMax * k)); m.hp = m.hpMax; }
  // bậc từ doKho.tuCap (anh 28/10: "boss s�t thủ tr�n cấp 90 thấp nhất 3 tri��u m�u", phải c� ���� kh�): m�u, s�t thương, ch�nh x�c, n� tr�nh m�y chủ
  // ��ặt theo qu�i thường c�ng cấp (do.js SAT_DAT ��� mẫu boss client mượn cho bậc S1 th�m kh�ng theo cấp)
  const D = ((luat().satThu || {}).dat || {})[b.cap];
  if (m && D) { m.hpMax = D.mau; m.hp = D.mau; m.dmg = D.st.slice(); m.ar = D.ar; m.def = D.def; }
}
// ---------- Đảo Tẩy Tủy (anh 28/10 ��� may-chu/tay-tuy.js, assets/data/tay-tuy.json ��� cong-cu/dung-tay-tuy.mjs) ----------
// Xa phu Ba L��ng th�m lựa chọn "Đi ��ảo Tẩy Tủy" (client: script\global\station.lua GotoClearSkillMap ��� Xa phu 7 th�nh l��n; Xa phu th�n Ba
// L��ng kh�ng c�) ngay tr�n "Kh�ng cần ���u"; tr�n ��ảo n�i chuy��n Th�ch Minh. Máy chủ trả lời (say / talk / tin), ��i bản ���� (di), ��i��m sau khi
// tẩy (tay: { skills } | { attr } ��� ghi ��� ��i��m của tr�nh duy��t, t�nh lại ��i��m c�n tr��ng)
// + "Khu vực luyện công" ��ầu danh s�ch (anh 29/10: b�i chia theo cấp, b�i c�ng cấp chung 1 � ��� xaPhuFn KhuLuyenCong)
function themXaPhuTayTuy(D) {
  for (const [k, s] of Object.entries((D && D.scripts) || {})) {
    if(!Object.values(s.nodes||{}).some(node=>node.opts?.some(option=>['WayPointFun','StationFun','TownPortalFun'].includes(option[1]))))continue;
    const o = s.nodes && s.nodes.main && s.nodes.main.opts;
    if (o && !o.some((x) => x[1] === "GotoClearSkillMap")) o.splice(Math.max(0, o.length - 1), 0, ["Đi đảo Tẩy Tủy", "GotoClearSkillMap"]);
    if (o && !o.some((x) => x[1] === "KhuLuyenCong")) o.unshift(["Khu vực luyện công", "KhuLuyenCong"]);
    if (o && !o.some((x) => x[1] === "TkBaoDanh")) o.unshift(["Điểm báo danh Tống Kim", "TkBaoDanh"]); // anh 09/11 ��� xaPhuFn
    if (o && !o.some((x) => x[1] === "BanDoSatThu")) o.unshift(["Đưa ta đến bản đồ nhiệm vụ sát thủ", "BanDoSatThu"]); // anh 03/11 ��� ch�� hi��n khi ��ang nhận (NPCD anOpt)
  }
}
// L�� quan (script client 路人_礼��.lua ��� Ba L��ng): th�m "Nhập m� k�ch hoạt" ��ầu danh s�ch (anh 29/10 ��� chucNangFn NhapMaKichHoat).
// Anh 29/10 lần 3 ("giao di��n L�� quan hơi tr��ng, bấm Đ�m Huy Ho�ng nhảy ra khung kh�c kh�ng ����ng nhất"): script m�� menu bằng DailogClass:Show
// (CreateNewSayEx ��� lời mặc ����nh "<npc>Ch�o mừng bạn ��ến v��i V� L�m Truyền Kỳ���", c�ng cụ dựng dữ li��u kh�ng lấy ��ược lời n�n khung Say tr��ng)
// -> menu ch�nh cũng l� khung Describe c� ch�n dung + t�n như c�c trang Đ�m Huy Ho�ng; th�m "Kết th�c ����i thoại" cu��i như DailogClass;
// "M�� Pass Rương" (ResetBox) chạy thật ��� moPassRuong
const LE_QUAN = "<link=image[0,13]:\\spr\\npcres\\passerby\\passerby181\\passerby181_pst.spr>Lễ quan:<link> ";
function themLeQuan(D) {
  for (const [k, s] of Object.entries((D && D.scripts) || {})) {
    if (!/路人_礼官\.lua$/.test(k)) continue;
    const m = s.nodes && s.nodes.main; if (!m) continue;
    m.t = "desc";
    m.text = [LE_QUAN + "Chào mừng bạn đến với <color=yellow>Võ Lâm Truyền Kỳ<color>!<enter>Ta lo việc ban thưởng của võ lâm: đại hiệp có <color=yellow>mã kích hoạt<color> thì nhập ở chỗ ta để nhận quà; quản mật mã rương chứa đồ thì tìm ta để mở pass rương; vật phẩm không cần nữa, kể cả vật phẩm <color=green>khóa bảo hiểm<color>, thì đưa ta hủy."];
    // anh 05/11: th�m "Hủy vật phẩm" (huyVatPham) trư��c "Kết th�c ����i thoại"
    m.opts = [["Nhập mã kích hoạt", "NhapMaKichHoat"], ...(m.opts || []).filter((x) => x[1] !== "NhapMaKichHoat" && x[1] !== "HuyVatPham" && x[1] != null).map(([t, f]) => [t, t === "Mở Pass Rương" ? "MoPassRuong" : f]),
      ["Hủy vật phẩm", "HuyVatPham"], ["Kết thúc đối thoại", null]];
  }
}
// L�� quan ��� Hủy vật phẩm (anh 05/11: "th�m v�o l�� quan 1 chức n��ng ��� l� hủy vật phẩm, c� th�� hủy tất cả c�c loại vật phẩm bao g��m kh�a bảo
// hi��m") ��� như script client gm_tool\dispose_item.lua DisposeItem: khung Giao vật phẩm (GiveItemUI "Hủy vật phẩm" + c�u dặn của script) -> ��ặt
// m�n của h�nh trang (mọi loại, cả m�n kh�a bảo hi��m) -> X�c nhận. S1 hỏi lại 1 lần �� khung hỏi của game (k�� t�n m�n sẽ hủy) v� hủy r��i kh�ng
// lấy lại ��ược; m�y chủ may-chu/do.js act huy (nhật k� quản tr�� "huy"). Xong: c�u client Msg2Player "Thao t�c hủy vật phẩm th�nh c�ng" + Talk
// "Thao t�c th�nh c�ng, ki��m tra lại!"
function huyVatPham() {
  if (!hero || !GW) return;
  const ten = (o) => { const x = ItemDB.item(o.k) || {}, d = (o.d || []).length; return `${o.n > 1 ? o.n + " " : ""}${String(x.n || o.k).trim()}${d ? ` (${d} dòng)` : ""}`; };
  GW.giaoDo({ tieuDe: "Hủy vật phẩm", loi: "Đại hiệp hãy cẩn trọng trong việc hủy vật phẩm, vật phẩm đã hủy không thể lấy lại được!" }).then((ds) => {
    if (!ds || !ds.length || !hero) return;
    // khung hỏi ~50 chữ / d�ng, ngắt cả giữa từ -> 3 d�ng ngắn: t�n mọi m�n nếu vừa 1 d�ng, kh�ng th� ��� ~36 chữ + "v� N m�n kh�c"
    const mon = ds.map((u) => (hero.bag || []).find((o) => o.u === u)).filter(Boolean), tat = mon.map(ten);
    // m�n + s�� lượng ���ng như khung hỏi hi��n (m�y chủ từ ch��i nếu ch��ng ��� ����i trong l�c khung hỏi ��ang m�� ��� kh�ng hủy nhiều hơn s�� ��� ����ng �)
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
// L�� quan ��� M�� Pass Rương (anh 29/10 lần 3 ��� client script\vng_feature\resetbox.lua ResetBox; m�y chủ may-chu/do.js act xoaMk): qu�n mật m�
// rương th� ����ng k� x�a, ���ng ng�y thứ 7 sau ng�y ����ng k� quay lại x�c nhận; qu� ng�y ��� th� ����ng k� b�� hủy. Lời / lựa chọn như script client,
// hi��n �� khung Describe c� ch�n dung như c�c lời kh�c của L�� quan. id: "MoPassRuong" (menu) | "MoPassRuong:dangKy" | ":xacNhan" | ":huy" |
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
// khung nhập chữ của client -> m�y chủ ki��m m� (may-chu/ma-qua.js) -> t�i m��i + khung b�o qu� như qu� của quản tr��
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
// ---------- Vượt Ải (anh 28/10 ��� may-chu/vuot-ai.js, assets/data/vuot-ai.json ��� cong-cu/dung-vuot-ai.mjs) ----------
// Nhiếp Th� Trần ��� Thử luy��n s�t thủ ��� Tham gia khi�u chiến: n��p S�t Thủ Giản + ng�n lượng (lần thứ 1���4 trong ng�y: 1 / 2 / 4 / 8 giản) -> b�i
// ải (bản ���� ������������� của client). 28 ���m qu�i lần lượt: m�y chủ ��ếm từng con (do.js loại 4), hạ hết ���m th� m�y chủ thư��ng + chuy��n ���m,
// tr�nh duy��t thấy hero.va.dang.dot ����i th� sinh ���m m��i (vaTick). 30 ph�t; xong / hết giờ / tử vong -> về Ba L��ng. C�u b�o theo k��ch bản client.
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
// sinh phần c�n thiếu của ���m D.dot (s�� con của nh�m ��� s�� m�y chủ ��� nhận): ����i h�nh lineup<n> của client / ��i��m c�� ����nh. Ti��u boss mang t�n +
// h�� người chơi �� lần ��ầu, sau ��� t�n dự ph�ng + h�� ngẫu nhi�n (func_npc_getname / getseries ��� qu�i thường c�ng ���m theo h�� ���); ���m cu��i m��i
// con 1 t�n (func_npc_get_eachname). M�u �� hero.va.mau[bậc] (cau-hinh.json vuotAi.mau ��� ải client l�m cho ����i 8 người). Qu�i ��ứng ����i h�nh,
// ch�� lao v�o khi người chơi t��i gần va.nhin ��i��m / b�� ���nh, k�o theo con ��ứng trong va.keo quanh n� (World.keoNhom ��� anh 28/10)
function sinhDot(w, D) {
  const V = P.vuotAi, B = V && V.cap.find((c) => c.cap === D.cap), d = B && B.dot[D.dot - 1]; if (!d) return 0;
  const k = ((hero.va && hero.va.mau) || {})[D.cap] ?? 1, du = (i) => V.tenDu[i % V.tenDu.length];
  // m�u ��ặt sẵn (cau-hinh.json vuotAi.mauDat ��� anh 28/10: sơ cấp qu�i 60���100 ngh�n, boss 1���2 tri��u; cao cấp gấp ���i): qu�i t��ng dần theo ���m,
  // ti��u boss t��ng dần theo ���m, Nhiếp Th� Trần mức cao, 8 s�t thủ ���m cu��i mức thấp. Kh�ng khai th� m�u client �� hero.va.mau[bậc] như cũ
  const MD = ((hero.va && hero.va.mauDat) || {})[D.cap], soDot = B.dot.length;
  const mauDat = (g) => {
    if (!MD) return 0;
    const giua = (r, t) => Math.round(r[0] + (r[1] - r[0]) * Math.min(1, Math.max(0, t)));
    if (!g.boss) return giua(MD.quai, (D.dot - 1) / Math.max(1, soDot - 3));
    if (g.tenMoiNguoi) return MD.boss[0];
    if (g.tenNguoi) return giua(MD.boss, (D.dot - 4) / Math.max(1, soDot - 5));
    return MD.boss[1];
  };
  let tb = B.dot.slice(0, D.dot - 1).reduce((a, x) => a + x.ds.filter((g) => g.tenNguoi).length, 0), n = 0; // ti��u boss thứ mấy trong ải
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
// 1 con qu�i ải (bản 1 người sinhDot + t�� ����i vadoi.js): o = { id, lv, he, ten, boss, hp (m�u ��ặt sẵn | 0), at }. Tầm nh�n / k�o nh�m theo
// hero.va (anh 28/10), boss t�n cam (Trợ Thủ ưu ti�n). Nh�m qu�i bảng client kh�ng c� s�t thương thường (client ���nh bằng v� c�ng qu�i ��� chưa
// c�; trư��c ���y m��i ���n ch�� 1 m�u): lấy s�t thương của ti��u boss c�ng ải, c�ng cấp (anh 28/10)
function vaQuai(w, B, o) {
  const m = w.spawnMob(false, 0, { id: o.id, lvl: o.lv, series: o.he, ...(o.at ? { at: o.at } : {}) });
  if (!m) return null;
  const V = hero.va || {};
  m.va = 1; if (o.ten) m.name = o.ten;
  if (V.nhin > 0) m.vision = V.nhin; // 0: tầm nh�n VisionRadius của client (rules.js mobStats ��� qu�i ải 375, boss 900 ��i��m; anh 31/10)
  m.keo = V.keo || 0;
  if (o.boss) { m.vaBoss = 1; m.dacBiet = true; }
  const nhomTB = B.dot.flatMap((x) => x.ds).find((x) => x.tieuBoss), tbId = nhomTB ? nhomTB.tieuBoss[0][0] : null;
  if (!m.dmg[0] && !m.dmg[1] && tbId != null) m.dmg = mobStats(w.P.mons[tbId] || {}, tbId, o.lv, false, 75, w.P.mobstats, o.he).dmg.slice();
  if (o.hp) { m.hpMax = o.hp; m.hp = o.hp; }
  return m;
}
// trong ải (m��i khung h�nh): d�ng giữa tr�n (���m / c�n bao nhi�u con / c�n bao l�u), sinh ���m khi m�y chủ chuy��n ���m, m��i ph�t c�u b�o của
// timer_board.lua; xong -> 10 gi�y sau về Ba L��ng; hết giờ / m�y chủ ��� bỏ ải -> hỏi m�y chủ "ra". Anh 28/10: v�o ải chờ chuẩn b�� (m�y chủ ��ặt
// dang.bd = l�c ra qu�i ��� cau-hinh.json vuotAi.chuanBi) r��i m��i ra qu�i; hết m��i ���m ngh�� VA_NGHI gi�y r��i m��i ra ���m sau
const VA_NGHI = 5;
// b�i c� bản qu�i chung (anh 02/11 ��� cau-hinh.json quaiChung.bai, m�y chủ gửi trong luat; anh 03/11: b�i ch�nh m��i d�y cấp c� 2 bản, qu�i ri�ng +
// qu�i chung): �� bản chung World kh�ng tự sinh qu�i, QuaiChung lo (src/game/quaichung.js). phần thưởng theo công sát thương
const laQc = (z) => !!z && (((luat().quaiChung || {}).bai) || []).includes(z.id);
function vaTick() {
  const w = world; if (!w || !laAi(w.zone) || zoneLoad || !P.vuotAi) return;
  if(w.player.hp<=0)return;
  if (hero.va && hero.va.dang && hero.va.dang.phong) return vaTickDoi(w, hero.va.dang);
  const V = hero.va, D = V && V.dang, B = D && P.vuotAi.cap.find((c) => c.cap === D.cap), bay = performance.now();
  const S = w._va || (w._va = { dot: 0, sinh: 0, ra: -1e9, phut: -1, ket: 0 });
  if (S.vaObj !== V) { S.vaObj = V; S.lech = V ? V.gio - Date.now() : 0; } // giờ m�y chủ ��� giờ m�y (l�c nhận)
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
  if (now < D.bd) return P.hud.setThuyen(`${ten}  ·  Chuẩn bị — quái xuất hiện sau ${giayMs((D.bd - now) / 1000)}`); // chưa t�nh 30 ph�t
  if (con <= 0) { P.hud.setThuyen("Hết giờ — khiêu chiến thất bại"); return hoiRa(); }
  if (S.dot !== D.dot) { // ���m m��i (m�y chủ ��� chuy��n): lần ��ầu / v�o lại giữa chừng ra ngay, hết ���m th� ngh�� VA_NGHI gi�y
    if (S.dot && !S.choDen) S.choDen = bay + VA_NGHI * 1000;
    if (S.choDen && bay < S.choDen) return P.hud.setThuyen(`${ten}  ·  Đã hạ đợt ${S.dot} — đợt ${D.dot} xuất hiện sau ${Math.ceil((S.choDen - bay) / 1000)} giây  ·  ${giayMs(con)}`);
    S.choDen = 0;
    for (const m of w.mobs) if (m.va && m.alive) { m.alive = false; if (w.player.target === m) w.player.target = null; } // qu�i ���m cũ c�n s��ng (c�ng cụ thử nhảy ���m)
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
// Vượt Ải t�� ����i (anh 31/10 ��� vadoi.js, may-chu/vuot-ai.js ph�ng): qu�i theo m�y chủ (VaDoi.tick ��� sinh / m�u / mục ti�u / v�� tr�), d�ng giữa
// tr�n như bản 1 người + s�� người c�n trong ải; xong -> 10 gi�y sau về Ba L��ng; hết giờ / ph�ng mất -> hỏi m�y chủ "ra"
function vaTickDoi(w, D) {
  const S = w._va || (w._va = { ra: -1e9, phut: -1, ket: 0, dot: 0 }), bay = performance.now();
  const hoiRa = () => { if (bay - S.ra > 5000 && !pulsing) { S.ra = bay; vuotAi({ viec: "ra" }); } };
  VaDoi.tick();
  const p = VaDoi.p && VaDoi.p.id === D.phong && VaDoi.p.bai === w.zone.id ? VaDoi.p : null;
  if (!p) {
    if (D.ket || VaDoi.het) { P.hud.setThuyen("Thách thức thời gian — kết thúc"); return hoiRa(); } // het: m�y chủ b�o ph�ng kh�ng c�n (tắt m�y chủ / ��� b�� ��ưa ra)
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
  if (now < p.bd) return P.hud.setThuyen(`${ten}  ·  Chuẩn bị — quái xuất hiện sau ${giayMs((p.bd - now) / 1000)}`); // chưa t�nh 30 ph�t
  if (now < p.sinh) return P.hud.setThuyen(`${ten}  ·  Đã hạ đợt ${p.dot - 1} — đợt ${p.dot} xuất hiện sau ${Math.ceil((p.sinh - now) / 1000)} giây  ·  ${giayMs(con)}`);
  if (S.dot !== p.dot) { S.dot = p.dot; P.hud.msg(`Xuất hiện ${song} con quái!`); }
  const phut = Math.floor((p.han - con) / 60);
  if (phut > S.phut) { if (S.phut >= 0) P.hud.msg(`Nhiệm vụ 'Thách thức Thời gian' — bắt đầu rồi ${phut} phút, bây giờ ${p.dot}, còn dư ${song} con quái.`); S.phut = phut; }
  P.hud.setThuyen(`${ten}  ·  Đợt ${p.dot}/${p.tong}  ·  còn ${song} con  ·  ${giayMs(con)}`);
}
// Máy chủ trả: say { text, opts: [[nh�n, vi��c, tham s��]] } (khung Say của client) | talk [c�u] (khung Talk, xong quay lại hỏi chuy��n) | giao
// { tieuDe, loi } (khung Giao vật phẩm ��� ��ặt m�n r��i X�c nhận) | thuong { text, ds } (khung chọn phần thư��ng); tin = c�u b�o khung tin
let daTauRequest=0;
function daTau(b,quiet=false) {
  const actor=hero;if (!actor) return;const serial=++daTauRequest;
  Net.daTau(actor.slot | 0, b).then(j=>{if(hero===actor&&serial===daTauRequest)xuLyDaTau(j,actor,quiet);}).catch((e) => { if (hero===actor&&e.ma !== "het-phien") P.hud.msg(e.message); });
}
// phản h��i D� Tẩu (NPC hoặc c�ng cụ thử) -> khung client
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
// mặc / th�o / ��ặt / b�n / b�� lọc tự b�n: hỏi m�y chủ (cửa s�� Đ�� d�ng, trang Trang b�� ��� src/game/windows.js). Trả true nếu ��ược.
function doItem(b) {
  if (!hero) return Promise.resolve(false);
  if (b.act === "xep" && b.kho === "tui") return xepTui(b);
  return Net.doItem(hero.slot | 0, b).then((j) => { applyServer(j); if (j.msg) P.hud.msg(j.msg); P.audio.ui("click"); return true; })
    .catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); return false; });
}
// Sắp xếp h�nh trang (anh 06/11 ��� m�y chủ may-chu/do.js act xep d��n ch��ng thu��c: ch��ng b�� d��n mất m� u). Thu��c ��� u��ng m� chưa b�o (pending.uong
// theo u) gửi k�m, m�y chủ trừ trư��c khi d��n; chờ nh��p ��ang bay xong r��i giữ nh��p + kh�ng cho u��ng (xepBay) t��i l�c c� trả lời -> kh�ng lượt u��ng
// n�o nhắc t��i m� ch��ng ��� d��n mất (mất b�nh / u��ng kh�ng trừ). L��i: trả lượt u��ng về pending như nh��p mất mạng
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
// d�ng m�n Kỳ Tr�n C�c (chu��t phải trong t�i ��� m�y chủ may-chu/do.js dungVat, anh 27/10): s�ch / ��i��m -> lưu nh�n vật trư��c (m�y chủ ki��m
// ��i��m kỹ n��ng tr�n bản m��i nhất); Đại Th�nh B� K�p: m�y chủ trả chon -> chọn chi�u �� khung Say như script client (CreateTaskSay); l�� bao H��i
// Thi�n: trả hoiSo -> khung nhập s�� (AskClientForNumber "Xin mời nhập s�� cần r�t")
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
  if (!hero || !b) return; // m�n kh�ng c�n trong t�i (thử 06/11: gọi v��i m�n ��� d�ng hết -> l��i ��ọc b.k)
  const usingHero = hero;
  const D = (ItemDB.item(b.k) || {}).dung;
  if (D && D.loai === "thanHanh") return thanHanhMo(b);
  if (D && /^(sach|sach120|daiThanh|matTich|tayTuy)$/.test(D.loai)) await Net.flush().catch(() => {});
  if (hero !== usingHero) return;
  const j = await Net.doItem(usingHero.slot | 0, { act: "dung", u: b.u, k: b.k, ...them }).catch((e) => { if (hero === usingHero && e.ma !== "het-phien") P.hud.msg(e.message); return null; });
  if (!j || hero !== usingHero) return;
  applyServer(j);
  if (j.soNhapLetter && NPCD) NPCD.choose("msgsel", "InfoText", j.soNhapLetter, [["Đã đọc thư", null]]);
  // Bảo rương ���� xanh (anh 04/11): t�n m�n m�� ra t� m�u ���� xanh như c�u nhặt ����
  if (j.moRuong) P.hud.msg([[`Mở ${((ItemDB.item(b.k) || {}).n || "rương").trim()}: nhận được `], [j.moRuong.n, mauMon({ d: j.moRuong.d })], [` (${j.moRuong.d} dùng)${j.moRuong.cho ? " — hành trang không đủ chỗ đặt món này, món chờ nhận: dọn túi là tự vào" : ""}`]]);
  else if (j.msg) P.hud.msg(j.msg);
  P.audio.ui("click");
  // T��ng Kim trận thật (��ặc tả ��ợt 2 ��� m�y chủ do.js dungVat): Chiến c�� / L��nh B�i -> buff m�nh + người c�ng phe ��ứng gần; C�n Kh�n Tạo H�a Đan -> h��i theo nh��p
  if (j.tkDoi) TongKim.dungDoi(j.tkDoi);
  if (j.tkHoi) TongKim.dungHoi(j.tkHoi);
  // Tử Mẫu L��nh (script client ib\zimudai.lua): khung Say "T�i tử mẫu c� thời hạn sử dụng l� ���" -> Nạp 1 tuần / Hủy bỏ
  if (j.vdBao && !them.chon && NPCD) ViemDe.moBao(j.vdBao, b); // Vi�m Đế B� Bảo: hỏi d�ng ch�a n�o (item\yandimibao.lua)
  if (j.tuMau !== undefined && !them.chon && NPCD) {
    const d = j.tuMau > Date.now() ? new Date(j.tuMau + 7 * 3600e3) : null, p = (n) => String(n).padStart(2, "0");
    NPCD.choose("msgsel", "InfoText", richText(`Tài tử mẫu có thời hạn sử dụng là: <color=yellow>${d ? `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ngày ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : j.tuMau ? "Đã hết hạn" : "Chưa khởi động"}<color>`, hero.name),
      [["Nạp 1 tuần", () => dungVat(b, { chon: 1 })], ["Hủy bỏ", null]]);
  }
  if (j.menu && NPCD) NPCD.choose("msgsel", "InfoText", richText(j.menu.tieuDe, hero.name), [...j.menu.muc.map(([id, t]) => [t, () => dungVat(b, { chon: id })]), ["Rời khỏi", null]]); // Thần Hành Phù
  if (j.di) thanHanhChon(b, j.di, 0);
  if (j.chon && NPCD) NPCD.choose("msgsel", "InfoText", richText("Chọn kỹ năng cần nâng cấp:", hero.name), [...j.chon.map(([id, n, lv]) => [`Nâng cấp ${n} (đang cấp ${lv})`, () => dungVat(b, { chon: id })]), ["Kết thúc đối thoại", null]]);
  // Ph� qu� cẩm hạp (anh 03/11 ��� may-chu/phu-quy.js): m�y chủ ��� ki��m ��iều ki��n -> khung nhập s�� như g_AskClientNumberEx(10, 99, "Nhập s�� 10-99")
  // Ph�o Hoa / Hoa h��ng (anh 03/11): vẽ hi��u ứng quanh m�nh + gửi người c�ng b�i (k�nh tức thời "chieu" ��� vocong.js chieuAo nhận ra m� vật phẩm)
  if (j.hieuUng && world) { const p = world.player; world.hieuUng(j.hieuUng, p); if (world.onChieu) world.onChieu(j.hieuUng, 1, p.x, p.y, [p.x, p.y]); }
  if (j.hoiPq) GW.chonSo({ tieuDe: "Nhập số 10-99", ten: ((ItemDB.item(b.k) || {}).n || "").trim(), toiThieu: 10, toiDa: 99, san: 10, thongTin: () => `Đợt này còn ${j.hoiPq.con} lần chọn` }).then((n) => n && dungVat(b, { so: n }));
  if (j.hoiSo) { const th = ItemDB.item(((ItemDB.item(b.k) || {}).dung || {}).thuoc) || {}; GW.chonSo({ tieuDe: "Rút thuốc", ten: th.n || "", toiDa: j.hoiSo, san: j.hoiSo, thongTin: () => `Trong bao còn ${j.con} viên` }).then((n) => n && dungVat(b, { n })); }
}
// Đ��ng nhập nhận thư��ng (khung loginprize ��� windows.js; m�y chủ may-chu/do.js thuongDN): b = {} xem | { nhan: ng�y, chon? }. Qu� 42 ng�y
// m�y chủ trả hoi -> khung Say của client v��i c�u + lựa chọn của script client (eventprizelang.lua). Trả { tt: { n, da } } | null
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
// h�ng bi��u tượng trạng th�i g�c tr�i tr�n (client ���������������表.ini ��� assets/ui/trang-thai.json, m� = v� c�ng g�y trạng th�i): b�a ��ang c�
// (c�n bao l�u) + v�ng s�ng ��ang bật (client hi��n trạng th�i chi�u con của v�ng s�ng: Lưu Thủy -> 206; Bế Nguy��t Phất Trần -> mục c�ng t�n
// 718, k�m c�c v�ng gh�p) ��� v�ng s�ng kh�ng hết giờ n�n kh�ng ghi thời gian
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
  for (const id of world.vongHan ? world.vongHan.keys() : []) them(iconVong(id), null); // v�ng vừa ����i / xoay (Nga My) c�n t�c dụng ��� World.vongCapNhat
  // v�ng s�ng của ����ng ����i ��ứng gần (World.vongDoi ��� anh 29/10): t�n k�m người bật
  for (const [id, , ten] of world.vongDoiDs || []) { const k = iconVong(id), e = k && T[k]; if (e && !co.has(k)) { co.add(k); L.push({ img: e[2], t: null, n: `${e[0]} (${ten})`, d: e[1], xau: e[3] }); } }
  // b�a kh�ng c� trong danh s�ch trạng th�i của client (anh 01/11 "c�c buff kh�c của C�n L�n kh�ng hi��n": Nhất Kh� Tam Thanh, Thi�n Thanh Đ��a Trọc ���
  // client ghi ki��u b�� ����ng n�n ���������������表.ini kh�ng c�, game m�nh d�ng như b�a c� thời hạn): h�nh của ch�nh chi�u ���
  // v�ng s�ng t�n thủ (anh 02/11 ��� cau-hinh.json tanThu): h�nh trạng th�i "h��i sinh m��nh n��i lực" của client (987)
  const TT = luat().tanThu;
  if (TT && (hero.lvl || 1) < TT.capDuoi && !world.laQt && !world.khongVongTanThu() && T[987]) L.push({ img: T[987][2], t: null, n: "Vùng sóng tân thủ", d: `Dưới cấp ${TT.capDuoi}: hồi ${TT.hoiSinhLuc} sinh lực, ${TT.hoiNoiLuc} nội lực mỗi giây; tốc độ chạy +${TT.tocChay}%`, xau: 0 });
  // t��ng �ch t�� ����i (anh 03/11 "cần th�m icon tr�n thanh trạng th�i ���� xem ��ược hi��u ứng c��ng th�m của t�� ����i theo t�nh trạng thực tế" ��� World.tangIchDoi):
  // h�nh n�t Đ��i ngũ của client (���伍������.spr khung ��ầu, thu 24 ��i��m ��� assets/ui/trang-thai/to-doi.png)
  const TD = world.tangIchDoi(), TI = luat().tangIchDoi;
  if (TD.toc || TD.hoi) L.push({ img: "trang-thai/to-doi.png", t: null, n: "Tướng ích tụ đội", xau: 0,
    d: `${TD.n} người trong đội đứng cùng bãi quái chung: tốc độ di chuyển +${TD.toc}%, tốc độ đánh +${TD.toc}%\n` + (TD.hoi ? `Hồi sinh lực, nội lực +${TD.hoi} mỗi giây\n` : "")
      + `Kinh nghiệm +${TD.kn}%\nChỉ có ở bản quái chung` }); // World.tangIchDoi: bản ri�ng kh�ng c� t��ng �ch (anh 06/11)
  for (const b of world.player.buffs.values()) {
    const con = Math.max(0, b.until - world.time), s = P.skillDb[b.id], ic = P.skillIcon[b.id];
    if (T[b.id]) them(b.id, con);
    else if (s && ic && !co.has("s:" + b.id)) { co.add("s:" + b.id); L.push({ img: "../web/icon/" + ic, t: con, n: s.n.trim(), d: (s.desc || "").trim(), xau: 0 }); }
  }
  // trạng th�i từ vật phẩm Kỳ Tr�n C�c (m�y chủ ��ếm ��� ch�� tr�i l�c ��ang chơi): Ti�n Thảo L�� = trạng th�i 440 của client; may mắn (Thi�n Sơn
  // Bảo L�� / Quế Hoa Tửu ��� danh s�ch trạng th�i client kh�ng c�) d�ng h�nh m�n
  const qua = (performance.now() - buffLuc) / 1000;
  for (const [k, s] of Object.entries(hero.buff || {})) {
    const B = ItemDB.buffDef(k) || {}, con = Math.max(0, s - qua);
    if (B.trangThai && T[B.trangThai]) them(B.trangThai, con);
    else if (B.ic && !co.has("b:" + k)) { co.add("b:" + k); L.push({ img: "../web/icon/" + B.ic, t: con, n: B.n, d: B.d + (B.tk && !TongKim.laTo() ? " (chỉ có tác dụng trong chiến trường Tống Kim)" : ""), xau: 0 }); }
  }
  // T��ng Kim: Chiến c�� / L��nh B�i của m�nh / người c�ng phe (tongkim.js giữ ��� hết l�c theo giờ m�y)
  if (TongKim.laTo()) for (const [k, het] of TongKim.buffs) {
    const B = ItemDB.buffDef(k) || {}, con = Math.max(0, (het - Date.now()) / 1000);
    if (con > 0 && B.ic && !co.has("b:" + k)) { co.add("b:" + k); L.push({ img: "../web/icon/" + B.ic, t: con, n: B.n || k, d: B.d || "", xau: 0 }); }
  }
  // trạng th�i xấu do qu�i c� v� c�ng (bản mẫu ��� vocong.js heroCham / heroChoang / heroDoc): h�nh trạng th�i của client (H�n B��ng Chi N��,
  // L�i K�ch Thuật, B�ch M��c Chi N��), s�� gi�y c�n lại
  if (world.quaiVC) {
    const p = world.player, xau = (k, n, d, con) => { const e = T[k]; if (e && con > 0) L.push({ img: e[2], t: con, n, d, xau: 1 }); };
    xau(1563, "Làm chậm", "Tốc độ di chuyển và xuất chiêu giảm 50 %", (p.slowUntil || 0) - world.time);
    xau(349, "Choáng", "Không thể di chuyển, xuất chiêu", (p.stunUntil || 0) - world.time);
    xau(1562, "Trúng độc", "Mất sinh lực theo thời gian", p.poison ? p.poison.until - world.time : 0);
  }
  P.hud.setStates(L);
  doiHud();
}
// bảng ����i ngũ g�c tr�i (anh 29/10 ��� hud.setDoi): mọi người trong ����i theo thứ tự m�y chủ (����i trư��ng trư��c); c�ng bản ����: thanh sinh lực /
// n��i lực (của m�nh: s�� ��ang c�; người kh�c: nh��p gần nhất ��� ai, kh�ng th� tv của t�� ����i); kh�c bản ���� / rời mạng: chữ x�m
function doiHud() {
  if (!doiTt || !world) return P.hud.setDoi([]);
  const p = world.player, pc = (v) => Math.max(0, Math.min(100, Math.round(v)));
  P.hud.setDoi(doiTt.tv.map((x) => {
    const toi = x.ten === hero.name, e = !toi && world.others.get(x.ten), cung = toi || (!!x.on && x.zone === world.zone.id && !x.c === !world.chung); // kh�c bản (ri�ng / qu�i chung): xa
    const hp = toi ? (p.hp * 100) / p.hpMax : e ? e.hp : x.hp ?? 100, mp = toi ? (p.mp * 100) / p.mpMax : e ? e.mp : x.mp ?? 100;
    const bai = ((P.maps.zones.find((z) => z.id === x.zone) || {}).n || "bãi") + (x.c ? " (quái chung)" : ""), fac = x.fac == null ? "Vô Môn Phái" : (P.factions.find((f) => f.id === x.fac) || {}).n || "";
    const tip = `<color=Yellow>${x.ten}<color>${x.ten === doiTt.truong ? " (đội trưởng)" : ""}\nCấp ${x.lvl || "?"} — ${fac}\n${x.on ? bai : "Rời mạng"}${cung ? `\nSinh lực ${pc(hp)}% — Nội lực ${pc(mp)}%` : ""}`;
    return { ten: x.ten, truong: x.ten === doiTt.truong, toi, xa: !cung, hp: pc(hp), mp: pc(mp), tip };
  }), doiTt.toiDa);
}
// chạy t��i tọa ���� client X/Y của b�i ��ang ��ứng (� tọa ���� bản ���� nhỏ, bảng nhi��m vụ)
function diToaDo(X, Y) {
  if (!world) return;
  const [x, y] = P.hud.mmMap.fromClient(X, Y);
  if (world.map.walkable(x, y) || (world.map.grid && world.map.nearestCell(x, y, 30) >= 0)) { world.clickGround(x, y); P.hud.msg(`Tìm đường tới ${X}/${Y}`); } else P.hud.msg(`Không tới được ${X}/${Y}`);
}
// ---------- bảng nhi��m vụ g�c tr�i (anh 28/10 ��� hud.js setNhiemVu) ----------
// Nh�m Ch�nh tuyến / Phụ tuyến: game chưa c� c��t truy��n -> chưa hi��n; Hằng ng�y: D� Tẩu (m�y chủ gửi hero.dtc ��� may-chu/da-tau.js chiTiet),
// Boss S�t thủ (hero.satThu). Đoạn xanh l� bấm ��ược: t�n NPC -> ��i t��i n�i chuy��n (��ang �� th�nh), tọa ���� boss -> chạy t��i (��ang �� b�i ���)
const XANH = [55, 231, 63], XAM = [201, 191, 165], CAM = [255, 166, 59], DO_ = [255, 96, 96];
const tenBaiNv = (id) => (P.maps.zones.find((z) => z.id === id) || {}).n || "bài " + id;
let nvAt = 0;
function nhiemVuHud() {
  if (!hero || !world || performance.now() - nvAt < 400) return;
  nvAt = performance.now();
  const ngay = nhiemVuDs();
  P.hud.setNhiemVu([{ ten: "Sơ nhập", muc: ngay.filter(n=>n.k==="sonhap") }, ...(ngay.some(n=>n.k!=="sonhap") ? [{ ten: "Hằng ngày", muc: ngay.filter(n=>n.k!=="sonhap") }] : [])]);
  if (GW && GW.taskVe) GW.taskVe(); // khung Nhi��m vụ ��ang m��: vẽ lại khi ����i
}
// nhi��m vụ hằng ng�y Đ�� NHẬN ��� bảng g�c tr�i (hud.setNhiemVu: ten, phu, dong) v� khung Nhi��m vụ (windows.js _task ��� anh 03/11 "nhi��m vụ tr�n mobile ch�� hi��n
// th�� như n�y kh� xấu ��� n��i dung th� hơi ch�n"; lượt 18: "nhi��m vụ ch�� hi��n th�� khi em nhận nv th�i, chứ k phải em qu��ng hết v�o, v� c�i n�y gi��ng hoạt ����ng
// hằng ng�y hơn" ��� bản trư��c c� cả d�ng "Gặp ��� nhận nhi��m vụ", "��� xong h�m nay"): [{ k ("dt" | "st" | "va" | "mc"), ten, phu, dong: [[[chữ, m�u?, kh�a
// bấm?]���]���], icon (kh�a m�n l�m h�nh), hom: [��� xong h�m nay, t��i ��a], td: [c�, cần] (tiến ���� nhi��m vụ ��ang l�m) | null, trang: "lam" ��ang l�m | "tra" về
// trả / chọn thư��ng }]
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
  // D� Tẩu: ��ang l�m (bư��c 1) / xong chờ chọn thư��ng (bư��c 2) ��� chưa nhận, ��� thư��ng chờ nhận tiếp: kh�ng hi��n (hoạt ����ng hằng ng�y ��� anh 03/11 lượt 18)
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
    if (TuLam.dang && TuLam.loai === "dt") dong.push([[`Trợ Thủ: ${TuLam.dang}`, CAM]]); // tự l�m nhi��m vụ ng�y (tulam.js ��� anh 03/11)
    const du = D.buoc === 1 && D.tienDo && D.tienDo[0] >= D.tienDo[1];
    ngay.push({ k: "dt", ten: "Dã Tẩu", phu: D.thu ? `nhiệm vụ thứ ${D.thu}` : "", dong, icon: "ms:206", hom: [D.xongNgay | 0, D.gioiHan || 40], td: D.buoc === 1 && D.tienDo ? D.tienDo : null,
      trang: D.buoc === 1 && !du ? "lam" : "tra" });
  }
  // Boss S�t thủ: ��ang nhận boss
  const S = hero.satThu, b = S && S.nv && P.satThu ? P.satThu.boss[S.nv] : null, toiDa = (S && S.toiDa) || 8;
  if (b) {
    const dong = [[["Hạ "], [b.ten, CAM], [` ở ${tenBaiNv(b.bai)}${laQc({ id: b.bai }) ? " (quái chung)" : ""} `], [`(${b.X}/${b.Y})`, XANH, `toa:${b.bai}:${b.X}:${b.Y}`]],
      [[`Hôm nay ${S.dem | 0}/${toiDa}`, XAM]]];
    if (TuLam.dang && TuLam.loai === "st") dong.push([[`Trợ Thủ: ${TuLam.dang}`, CAM]]);
    ngay.push({ k: "st", ten: "Boss Sát thủ", phu: `cấp ${b.cap}`, dong, icon: "ms:399", hom: [S.dem | 0, toiDa], td: null, trang: "lam" });
  }
  // Vượt Ải (hero.va ��� may-chu/vuot-ai.js tomTat): ��ang trong ải -> ���m / giờ (t�� ����i: theo ph�ng ��� VaDoi.p, m�y chủ gửi qua k�nh tức thời; hero.va ch�� ����i
  // theo nh��p c� nh�n vật)
  const V = hero.va, VP = V && V.dang && V.dang.phong && VaDoi.p && VaDoi.p.id === V.dang.phong ? VaDoi.p : null;
  const VD = VP ? { ...V.dang, bd: VP.bd, dot: VP.dot, tong: VP.tong, han: VP.han, ket: VP.ket } : V && V.dang;
  if (VD && !VD.ket && laAi(world.zone)) {
    const vt = (Date.now() + (VP ? VaDoi.lech : (world._va && world._va.lech) || 0) - VD.bd) / 1000; // gi�y từ l�c ra qu�i (�m: ��ang chuẩn b��)
    const dong = [vt < 0 ? [["Chuẩn bị", CAM], [` — quái xuất hiện sau ${giayMs(-vt)}`]] : [[`Đợt ${VD.dot}/${VD.tong}`, CAM], [` — còn ${giayMs(VD.han - vt)}`]], [[`Hôm nay ${V.luot}/${V.toiDa}`, XAM]]];
    // (Vi�m Đế Bảo T�ng: kh��i ri�ng ngay dư��i)
    ngay.push({ k: "va", ten: "Vượt Ải", phu: VD.cap === 2 ? "cao cấp" : "sơ cấp", dong, icon: "ms:400:90", hom: [V.luot | 0, V.toiDa | 0], td: VD.tong ? [Math.max(0, VD.dot - 1), VD.tong] : null, trang: "lam" });
  }
  if (nvSv && !nvSv.daNhan) {
    const du = nvSv.dem >= nvSv.can;
    ngay.push({ k: "nvd", ten: nvSv.ten, phu: "", dong: [[["Tiến độ: "], [`${nvSv.dem}/${nvSv.can}`, du ? XANH : null], ...(du ? [["  — đủ quái, nhận thưởng ở Nhiệm vụ"]] : [])]], icon: "ms:206", hom: [nvSv.dem, nvSv.can], td: [nvSv.dem, nvSv.can], trang: du ? "tra" : "lam" });
  }
  ViemDe.nhiemVu(ngay, CAM, XAM, XANH);
  // V� L�m Minh Chủ (hero.mc ��� may-chu/minh-chu.js tomTat; l�c v�o game l� h.mc nguy�n): ch�� c�c nhi��m vụ ��ang nhận (s�t qu�i, giao thư, thu thập)
  const M = hero.mc, gk = M && M.giet, th = M && M.thu, hi = M && M.hai;
  if (gk || th || hi) {
    const hom = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), xg = (M.ngay === hom && M.xong) || {}, sg = ["Hắc Bạch Sứ Giả", XANH, "npc:mc"], dong = [];
    const co = hi ? (hero.bag || []).reduce((t, o) => t + (o.k === hi.mon ? o.n || 1 : 0), 0) : 0;
    if (gk) dong.push([["Sát quái: "], [gk.ten, CAM], [` — ${gk.tenBai} `], [`${gk.n}/${gk.can}`, gk.n >= gk.can ? XANH : null], ...(gk.n >= gk.can ? [["  — về gặp "], sg] : [])]);
    if (th) dong.push(th.da ? [["Giao thư: đã trao — về gặp "], sg] : [["Giao thư: "], [th.ai, CAM], [` (${th.noi})`]]);
    if (hi) {
      dong.push([["Thu thập: "], [hi.ten, XANH, `cay:${hi.loai}:${hi.bai}`], [` ngoài ${hi.tenBai} `], [`${co}/${hi.can}`, co >= hi.can ? XANH : null], ...(co >= hi.can ? [["  — về gặp "], sg] : [])]);
      if (co < hi.can) dong.push([[`hạ 2 ${(QuaiCanh.s && QuaiCanh.s.ten) || "quái"} canh giữ rồi mới hồi`, XAM]]); // qu�i canh c�y (quaicanh.js)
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
  // V� L�m Minh Chủ: Hắc Bạch Sứ Giả (Bi��n Kinh / Ba L��ng) -> ��i t��i n�i chuy��n; t�n c�y -> ��i t��i c�y gần nhất c�ng loại (��ang �� th�nh c� c�y)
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
  if (loai === "vd") return ViemDe.bamRoi(); // Vi�m Đế Bảo T�ng: "Rời bảo tàng" (khung hỏi của game ��� ViemDe.bamRoi)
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
// Vứt m�n ��ang cầm tr�n tay (lấy từ t�i) xu��ng ��ất cạnh nh�n vật (anh mu��n 25/10): nhặt lại ��ược trong ~133 gi�y như vật rơi. M�n qu� (từ
// 4 dòng) hỏi lại ��� c�u client G_STR_FORBIT_THROWITEM. M�n ��ang mặc phải th�o v�o t�i trư��c. hoiLuon: n�t Vứt của ��i��n thoại (dienthoai.js
// _lam ��� anh 31/10 lần 3) ��� lu�n hỏi, Hủy bỏ th� m�n về ch�� cũ. -> Promise<��� vứt?>
function throwHeld(hoiLuon) {
  const H = GW.hand; if (!H || !world) return Promise.resolve(false);
  if (H.from !== "bag" && H.from !== "giao") { P.hud.msg("Tháo món này vào túi trước rồi mới vứt ra đất được"); return Promise.resolve(false); } // giao: m�n từ lư��i khung Giao (vẫn �� t�i)
  // kh�a bảo hi��m (anh 05/11 ��� thư��ng th��ng cấp / online): kh�ng vứt ��ược như engine ServerThrowAwayItem (m�y chủ cũng chặn ��� do.js CAU_KBH)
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
  const quy = n >= 4 && hero.auto && hero.auto.baoVe; // Trợ Thủ ��� Kh�c ��� Bảo v�� trang b�� tắt: vứt lu�n
  if (!quy && !hoiLuon) { vut(); return Promise.resolve(true); }
  // khung hỏi 2 n�t của game (提示.ini ��� windows.js hoi); c�u ��ầu l� chữ client G_STR_FORBIT_THROWITEM
  const S = P.win.strings, cam = (S.G_STR_FORBIT_THROWITEM || "Nhằm bảo vệ tài sản cho bạn! Vật phẩm quý không được tùy ý vứt ra ngoài!").trim();
  return GW.hoi(quy ? `${cam}<enter>Vẫn vứt <color=yellow>${x.n} (${n} dùng)<color> ra đất?` : `Vứt <color=yellow>${x.n}<color> ra đất?<enter>Ai cùng bản đồ cũng nhặt được, khoảng 2 phút thì mất.`, "Vứt ra đất", "Hủy bỏ")
    .then((ok) => { if (ok) vut(); else if (hoiLuon && GW.hand === H) GW.drop(); return ok; });
}
// s�� b�nh m��i ch��ng / m��i lần mua, gi� b�n lại cho NPC: m�y chủ gửi l�c ����ng nhập (cau-hinh.json ��� may-chu/api.js SV.luat)
function luat() { return { chong: 60, mua: 60, banLai: 0.5, giaBan: 20, thieuCap: 0, ...((Net.me && Net.me.sv && Net.me.sv.luat) || {}) }; }
// trừ b�nh �� t�i trong m�y (m: m� m�n -> s�� b�nh); ch��ng hết b�nh th� bỏ
function bagMinus(m) {
  if (!m.size || !hero.bag) return;
  for (const [u, n] of m) { const it = hero.bag.find((b) => b.u === u); if (it && it.n != null) it.n -= n; }
  hero.bag = hero.bag.filter((b) => b.n == null || b.n > 0);
}

// ---------- thu��c (25/10): u��ng �� m�y (World.drink h��i sinh lực / n��i lực), b�o m�y chủ trừ b�nh k�m nh��p ----------
// it = ch��ng thu��c trong t�i. Trả true nếu ��� u��ng.
let drinkWarnAt=-Infinity;
function drink(it) {
  const x = it && ItemDB.item(it.k);
  if (!world || !x || !x.thuoc || !(it.n > 0) || xepBay) return false; // ��ang sắp xếp h�nh trang (xepTui): chờ m�y chủ trả t�i m��i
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
// 9 � ���� của thanh dư��i (ph�m 1���9 như client ShortcutUseItem): hero.nhanh[i] = { k: thu��c } ��� lưu theo nh�n vật (tr�nh duy��t gửi, như
// ��i��m tiềm n��ng). �� ch�� nh�� LOẠI thu��c: u��ng ch��ng �t b�nh nhất của loại ��� trong t�i (d�ng hết ch��ng lẻ trư��c). Cầm thu��c tr�n tay
// (bấm thu��c trong t�i) r��i bấm � ���� ��ặt; mua loại m��i th� tự v�o � tr��ng ��ầu ti�n (hết � tr��ng: � c� thu��c c�ng loại sinh lực / n��i lực
// ��� hết b�nh). Tự u��ng: theo 3 d�ng "SL / NL < x % u��ng <loại thu��c>" của Trợ Thủ (hero.auto.thuoc ��� src/game/auto.js; anh 29/10: trư��c l�
// "d�ng � n"), u��ng khi t�c dụng thu��c c�ng loại ��� hết (u��ng ch��ng l�n th� mất phần ��ang h��i), kh�ng u��ng khi ��ang ng��i / dưỡng sức. G�c
// � hi��n ngưỡng của d�ng tự u��ng ���ng loại thu��c trong �. Th�� Đ��a Ph� (anh 29/10 "cho th�� ����a ph� c� th�� ��ặt v�o � thao t�c nhanh"): �
// { k: ph� } ��� bấm / ph�m = d�ng như chu��t phải trong t�i (về th�nh), tự u��ng kh�ng d�ng.
// V� c�ng (anh 25/10): � c�n chứa chi�u ��� hero.nhanh[i] = { s: m� chi�u }: k�o chi�u từ bảng V� c�ng (F5) v�o �; bấm / ph�m = d�ng
// (b�a lợi: l�n m�nh, v�ng s�ng: bật / tắt �� � tay phải, chi�u ���nh: bấm ph�m ��� theo con trỏ chu��t, bấm � ��� con ��ang nhắm hoặc gần nhất). Gắn / gỡ t�y �: k�o � sang � kh�c
// = ����i ch��, k�o ra ngo�i thanh hoặc chu��t phải = gỡ khỏi � (� tr��ng: chu��t phải m�� Trợ Thủ).
const quick = () => (hero.nhanh = Array.isArray(hero.nhanh) && hero.nhanh.length === 9 ? hero.nhanh : Array(9).fill(null));
const potTotal = () => (hero.bag || []).reduce((t, b) => t + (isPotion(b) ? b.n || 0 : 0), 0); // t��ng b�nh thu��c (mang ��� luat().mang)
const potCount = (k) => (hero.bag || []).reduce((t, b) => t + (b.k === k ? b.n || 0 : 0), 0);
const potHp = (k, hp) => { const x = ItemDB.item(k); return !!(x && x.thuoc && (hp ? x.hp : x.mp && !x.hp)); }; // thuốc sinh lực / chỉ nội lực
const laPhu = (k) => !!(ItemDB.item(k) || {}).phu; // Th�� Đ��a Ph�
const chongIt = (k) => (hero.bag || []).filter((b) => b.k === k && b.n > 0).sort((a, b) => a.n - b.n)[0]; // ch��ng �t b�nh nhất của loại k
const thuocHoi = (k, hp) => { const x = ItemDB.item(k); return !!(x && x.thuoc && (hp ? x.hp : x.mp)); }; // thu��c c� h��i sinh lực / n��i lực (k�� cả thu��c h��i cả hai)
const caHai = (k) => { const x = ItemDB.item(k); return x && x.hp && x.mp ? 1 : 0; }; // thu��c h��i cả sinh lực lẫn n��i lực (Ngũ Hoa, H��i Thi�n���)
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
// vừa mua thu��c k: loại chưa c� � th� ��ặt v�o � tr��ng ��ầu ti�n; hết � tr��ng th� � c� thu��c c�ng loại (sinh lực / n��i lực) ��� hết b�nh
function quickAdd(k) {
  if (!isPotion({ k })) return; // ch�� thu��c tự v�o � d�ng nhanh (ngựa / ���� mua �� M� phu, Tạp h�a th� kh�ng ��� 27/10)
  const L = quick(); if (L.some((q) => q && q.k === k)) return;
  let i = L.indexOf(null);
  if (i < 0) i = L.findIndex((q) => q && q.k && isPotion({ k: q.k }) && !potCount(q.k) && potHp(q.k, true) === potHp(k, true));
  if (i < 0) return;
  L[i] = { k }; save();
  P.hud.msg(`Đặt ${ItemDB.item(k).n} vào ô ${i + 1} (phím ${i + 1})`);
}
// d�ng chi�u �� � d�ng nhanh: b�a lợi l�n m�nh, v�ng s�ng bật / tắt (� tay phải), chi�u ���nh / b�a hại theo CON TR�� CHU��T (anh 26/10 ��� bản
// ��ầu chạy t��i con ��ang nhắm / gần nhất): qu�i dư��i chu��t th� ���nh con ���, kh�ng th� ra ngay v�o khoảng kh�ng ch�� trỏ (World.castAt).
// Bấm � bằng chu��t (con trỏ ��ang tr�n thanh dư��i) / chu��t chưa từng r� l�n cảnh th� như cũ
function quickSkill(id, byKey) {
  if (!world || !P.vc) return false;
  const s = P.skillDb[id], k = kindOf(s, P.skillDb), p = world.player, O = (hero.oChieu = hero.oChieu || {});
  if (!s) return false;
  if (!((hero.skills || {})[id] > 0)) { P.hud.msg(`Chưa học ${s.n}`); return false; }
  if (k === "aura") { const on = O.phai !== id; setSkill("right", on ? id : 0); P.hud.msg(`${s.n}: ${on ? "bật" : "tắt"}`); return true; }
  if (k === "buff") return world.castSelf(id);
  if (byKey && mouseC) { const x = mouseC[0] / zoom + cam.x, y = mouseC[1] / zoom + cam.y; return world.castAt(id, world.mobAt(x, y), x, y); }
  const c = world.skCan(id); if (!c.ok) { P.hud.msg(c.why); return false; }
  // ��i��n thoại: con gần trong tầm (mucGan) ��� kh�ng c� th� chi�u ���nh ra thẳng trư��c mặt, b�a hại b�o; kh�ng chạy ��i t�m con �� xa (handUse)
  if (DT && DT.on) {
    const R = world.skRange(id, world.skLv(id)), g = mucGan(R);
    if (g) return world.castAt(id, g, g.x, g.y);
    if (k === "curse") { P.hud.msg("Không có mục tiêu gần"); return false; }
    const [x, y] = truocMat(R); return world.castAt(id, null, x, y);
  }
  const m = p.target && p.target.alive ? p.target : world.nearestMob();
  if (!m) { P.hud.msg("Không có mục tiêu gần"); return false; }
  if (k === "move") return world.castAt(id, m, m.x, m.y); // di h�nh: t��i con ��ang nhắm / gần nhất
  world.clickMob(m); p.once = id;
  return true;
}
// ��i��n thoại, � kỹ n��ng ��ang kh�a (dienthoai.js datOKhoa ��� anh 31/10 lần 2): chạm � T / P = ra chi�u tay ��� v�o con ��ang nhắm / gần nhất như chạm
// � d�ng nhanh c� chi�u (tay tr�i tr��ng: ���nh thường; tay phải b�a lợi: l�n m�nh, v�ng s�ng: b�o ��ang bật ��� World.useLeft / useRight)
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
// ��i��n thoại ��� chạm � chi�u (kh�ng k�o): con ��ang nhắm hoặc con gần m�nh nhất trong tầm chi�u + MUC_GAN (anh 31/10 lần 3: "bấm kĩ n��ng th� n� tự
// chạy ��i ���u ấy, n� tự kiếm mục ti�u �?" ��� trư��c d�ng nearestMob của tự đánhh: t�m quanh ch�� Trợ Thủ ��ang t��i, ưu ti�n boss thế gi��i �� xa ->
// nh�n vật chạy ��i xa); null: kh�ng con n�o ��ủ gần
const MUC_GAN = 150, DON_THUONG_R = 80;
function mucGan(R) {
  const p = world.player, xa = (m) => ldist(p.x, p.y, m.x, m.y) - (m.radius || 0);
  if (p.target && p.target.alive && world.mobs.includes(p.target) && xa(p.target) <= R + MUC_GAN) return p.target;
  let best = null, bd = R + MUC_GAN;
  for (const m of world.mobs) { if (!m.alive) continue; const d = xa(m); if (d < bd) { bd = d; best = m; } }
  return best;
}
// ch�� trư��c mặt nh�n vật c�ch R (hư��ng ��ang nh�n ��� src/dir.js: 0 xu��ng, 2 tr�i, 4 l�n, 6 phải; trục dọc bản ���� = nửa trục m�n h�nh như World)
function truocMat(R) { const p = world.player, a = ((p.dir | 0) * Math.PI) / 4; return [p.x - Math.sin(a) * R, p.y + (Math.cos(a) * R) / 2]; }
// k�o thả (chi�u từ bảng V� c�ng, � d�ng nhanh): bấm giữ + k�o qu� 6 ��i��m m��i t�nh l� k�o; thả l�n � 1���9 = ��ặt / ����i ch��, l�n � T P (chi�u)
// = chọn chi�u tay ���, ch�� kh�c = gỡ (khi k�o từ � d�ng nhanh)
let drag = null, dragEnd = 0;
function dragBegin(e, pay) {
  if (e.button !== 0 || !pay.ic) return;
  drag = { ...pay, x: e.clientX, y: e.clientY, moved: false };
}
function quickDown(i, e) {
  const q = quick()[i]; if (!q || (GW && GW.holding)) return;
  // ��i��n thoại: � kỹ n��ng kh�a (dienthoai.js datOKhoa ��� ch�� dòng) th� kh�ng k�o ����i ch�� / gỡ (k�o � c� chi�u ���nh / b�a hại / di h�nh = ngắm chi�u ���
  // dienthoai.js _ngam); m�� kh�a: k�o ����i ch�� / gỡ như m�y t�nh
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
// bấm �: ��ang cầm thu��c / Th�� Đ��a Ph� -> ��ặt v�o � (loại ��� �� � kh�c th� dời sang); tay tr��ng -> d�ng (vừa k�o xong th� bỏ qua lần bấm)
function quickClick(i, e) {
  if (performance.now() - dragEnd < 300) return;
  const it = GW && GW.holding;
  // ��i��n thoại (dienthoai.js datOKhoa ��� anh 31/10 lần 2 "����i trạng th�i gắn skill v� d�ng skill / vật phẩm, nếu kh�ng sẽ b�� r��i thao t�c"): � kỹ
  // n��ng kh�a = ch�� d�ng (� tr��ng: nhắc c�ch gắn), m�� kh�a = chạm � m�� bảng chọn chi�u / thu��c
  if (DT && DT.on && !it) {
    if (!DT.oKhoa) return quickPick(i, e && e.target && e.target.closest(".jx-slot"));
    return quick()[i] ? quickUse(i) : P.hud.msg(`Ô ${i + 1} trống — chạm nút khóa cạnh ô (mở khóa) rồi chạm ô để gắn chiêu / thuốc`);
  }
  if (!it && !quick()[i]) return quickPick(i, e && e.target && e.target.closest(".jx-slot")); // � tr��ng: bảng chọn chi�u / thu��c
  if (!it) return quickUse(i);
  if (!isPotion(it) && !laPhu(it.k)) return P.hud.msg("Ô phím tắt chỉ đặt được thuốc và Thổ Địa Phù");
  const L = quick(), was = L.findIndex((q) => q && q.k === it.k);
  if (was >= 0) L[was] = null;
  L[i] = { k: it.k };
  GW.drop(); save();
}
// chu��t phải �: gỡ khỏi � (anh 25/10: chu��t phải trư��c l� u��ng, kh�ng gỡ ��ược); � tr��ng: m�� Trợ Thủ. Đi��n thoại (chạm giữ): bảng chọn chi�u /
// thu��c cho �, c� "Gỡ khỏi �" (anh 30/10 ��� trư��c chạm giữ � tr��ng m�� bảng c�i ��ặt Trợ Thủ) ��� ch�� l�c m�� kh�a � kỹ n��ng (dienthoai.js datOKhoa)
function quickMenu(i, e) {
  if (DT && DT.on) return DT.oKhoa ? DT.nhacKhoa() : quickPick(i, e && e.target && e.target.closest(".jx-slot"));
  const L = quick(), q = L[i];
  if (q) { L[i] = null; save(); quickHud(); P.audio.ui("click"); P.hud.msg(`Gỡ ${q.s ? (P.skillDb[q.s] || {}).n : (ItemDB.item(q.k) || {}).n} khỏi ô ${i + 1}`); return GW && GW._hideTip(); }
  if (TT) TT.open(0);
}
// ngưỡng tự u��ng của � i (d�ng Trợ Thủ ��ang bật u��ng ���ng loại thu��c trong �)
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
// l��p h��i chi�u tr�n � T / P v� � d�ng nhanh c� v� c�ng (World p.cd = l�c hết h��i, p.cdLen = ���� d�i h��i chi�u)
function cooldownHud() {
  const p = world.player, O = hero.oChieu || {}, now = world.time;
  const cd = (id) => { const end = id && p.cd[id], len = id && p.cdLen && p.cdLen[id]; return end > now && len ? { k: Math.min(1, (end - now) / len), s: end - now } : null; };
  P.hud.setCooldowns({ left: cd(O.trai), right: cd(O.phai), slots: quick().map((q) => (q && q.s ? cd(q.s) : null)) });
}
function autoDrink() {
  const p = world.player;
  if (p.hp <= 0 || p.sit || world.resting) return;
  // Trợ Thủ thẻ PK (anh 06/11 ��� trong trận T��ng Kim, ��ang tự đánhh): u��ng theo mức "SL < / NL <" của thẻ PK thay mức từng d�ng thẻ Thu��c (d�ng tắt cũng
  // u��ng), loại thu��c vẫn theo d�ng thẻ Thu��c
  const K = world.auto && world.pk ? world.pk() : null;
  for (const r of hero.auto.thuoc) {
    if (!r.on && !K) continue;
    // thẻ PK: mức SL / NL của thẻ; ��ang lui về doanh (World.pkLuiDang) th� u��ng t��i mức ra trận lại = max(K.ra, K.vePct + 1) như World.pkLuiTick (so�t
    // 06/11 ��� kh�ng th� ��ứng �� doanh m�i)
    const [v, max, e] = r.loai === "hp" ? [p.hp, p.hpMax, p.potHp] : [p.mp, p.mpMax, p.potMp], pct = K ? (r.loai === "hp" ? (world.pkLuiDang ? Math.max(K.sl, K.ra, K.vePct + 1) : K.sl) : K.nl) : r.pct;
    if (v * 100 < max * pct && !(e && e.n > 0)) {
      const c = r.k && chongIt(r.k);
      if (c && drink(c)) return;
      // chọn "bất kỳ" / hết loại ��� chọn: u��ng thu��c kh�c trong t�i c� h��i loại ��� ��� cả thu��c h��i cả hai (anh 03/11 "bất k� loại thu��c sinh / n��i n�o cũng
      // t�c dụng v��i c�c loại h��i cả 2 như h��i thi�n hay ngũ hoa"; bản trư��c d�ng n��i lực bỏ qua thu��c h��i cả hai): thu��c m��t loại trư��c, r��i thu��c h��i cả
      // hai (��ắt ��� Vượt Ải / Kỳ Tr�n C�c), m��i nh�m ch��ng �t b�nh nhất trư��c
      const hp = r.loai === "hp", st = (hero.bag || []).filter((b) => b.n > 0 && thuocHoi(b.k, hp)).sort((a, b) => caHai(a.k) - caHai(b.k) || a.n - b.n)[0];
      if (st && drink(st)) return;
    }
  }
}

// ---------- Trợ Thủ: treo m�y (hero.auto.treo ��� src/game/auto.js) ----------
// Đang tự đánhh �� b�i train: SL dư��i ngưỡng "về th�nh" -> rời b�i về th�nh dưỡng sức; t�i c�n ��� n � tr��ng / thu��c sinh lực / n��i lực c�n
// ��� n b�nh / trang b�� sắp hỏng (���� bền ��� n %) -> về th�nh (anh 28/10 lần 4: bản trư��c ch�� khi bật "Treo ��" ��� anh tư��ng chưa c�; nay ch�� cần
// ��ang tự đánhh). �� th�nh cất tiền v�o rương, giữ lại treo.cat.giu lượng (anh 28/10 lần 4). �� th�nh (cả khi trọng thương về): ��i t��i NPC c� cửa h�ng thu��c (Dược
// ��iếm) -> m�y chủ b�n ���� trong t�i theo mức Tự b�n + sửa ���� + mua thu��c ��ủ s�� (act "thanh" ��� may-chu/do.js) -> c�n m�n mức Tự b�n giữ lại
// (��ủ dòng) th� chạy t��i Rương chứa ���� cất v�o (treo.catDo ��� act "catDo", anh 31/10) -> ng��i dưỡng sức -> quay lại b�i treo m�y (onRested). Về th�nh v� t�i /
// thu��c m� ra th�nh vẫn kh�ng ��ỡ (mức Tự b�n kh�ng b�n ��ược g�, hết tiền) th� kh�ng về v� l� do ��� nữa t��i khi t�i / thu��c kh� l�n.
let thanh = null;                     // { buoc: "di" | "mua" | "ruong" | "cat" | "nghi", t0 / t1: l�c bắt ��ầu ��i (ms), why, truoc: t�i / thu��c l�c t��i }
const treoNghi = { tui: false, thuoc: false, nl: false, phu: false, sua: false };
// trang b�� ��ang mặc c� ���� bền c�n ��� pct % ���� bền t��i ��a (�t nhất 1 ��i��m) ��� Trợ Thủ về th�nh sửa (anh 26/10 "sửa ����")
const doSap = (pct) => Object.values(hero.equip || {}).some((it) => { const mx = benMax(it.k); return mx > 0 && benCua(it) <= Math.max(1, Math.floor((mx * pct) / 100)); });
// Kim T� trong t�i (Kỳ Tr�n C�c ��� sửa ���� tại ch��, may-chu/do.js dungVat kimTe)
const kimTeTui = () => (hero.bag || []).find((b) => ((ItemDB.item(b.k) || {}).dung || {}).loai === "kimTe");
let kimTeLuc = -1e9;
const hpPotions = () => (hero.bag || []).reduce((t, b) => t + (potHp(b.k, true) ? b.n || 0 : 0), 0);
const mpPotions = () => (hero.bag || []).reduce((t, b) => { const x = ItemDB.item(b.k); return t + (x && x.thuoc && x.mp ? b.n || 0 : 0); }, 0); // thu��c c� h��i n��i lực
const freeCells = () => oTrong(hero.bag, (b) => (ItemDB.item(b.k) || {}).c || [1, 1]);
// h�nh trang c�n ch�� cho 1 m�n to (Trợ Thủ ��� Về th�nh ��� anh 08/11 "��ếm � t��ng, �� ���y em ����i th�nh nếu k ��ủ 6 � th� l� 1 m�n 6 �, k ��ủ 8 � th� l� m�n 8 �"): 6 � = 2 �� 3, 8 � = 2 �� 4
const conChoMon = (T) => coCho(hero.bag, (b) => (ItemDB.item(b.k) || {}).c || [1, 1], 2, T.oMon === 8 ? 4 : 3);
// Về th�nh ch�� bằng Th�� Đ��a Ph� (anh 26/10): hết ph� th� b�o 1 lần v� �� lại b�i (treoNghi.phu) t��i khi trong t�i c� ph�. tz: m� th�nh mu��n về (tự l�m
// nhi��m vụ ��� tulam.js: S�t thủ về Ba L��ng huy��n); kh�ng c� th� th�nh Trợ Thủ về (shopTown). -> ��� d�ng ph� ��i?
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
// Th�� Đ��a Ph� (anh 26/10): d�ng để bãi luyện công -> về th�nh (th�nh Trợ Thủ về ��� shopTown: Ba L��ng huy��n / Bi��n Kinh, anh 03/11; opt.thanh: th�nh
// kh�c ��� tự l�m nhi��m vụ), nh�� ch�� d�ng: Xa phu "Tr�� lại ����a ��i��m cũ" ��ưa về ���ng ch�� ��� (client ReturnFromPortal). Máy chủ trừ 1 tấm (act "phu")
function dungPhu(b, opt = {}) {
  if (!world || !b || zoneLoad || travelBusy) return Promise.resolve(false);
  if (camPhu()) { P.hud.canh("Không thể sử dụng Thổ Địa Phù ở đây"); return Promise.resolve(false); } // thuyền / bờ Bắc Phong L��ng Đ�� (client G_ItemList_0)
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
// ---------- Xa phu (anh 26/10: bỏ ��i bản ���� bằng chọn tr�n bản ���� nhỏ, ch�� ��i bằng Xa phu) ----------
// H�m của client script\global\station.lua: "Những nơi ��� ��i qua" (WayPointFun) ��� client: 3 nơi luyện công vừa ��i qua; bản ���� game kh�ng
// n��i nhau n�n l� mọi b�i luyện công ��ủ cấp, b�i cao trư��c; mi��n ph� như script (PrePay ��� tắt). "Những th�nh th�� ��� ��i qua" (StationFun) ���
// client: th�nh c� ��ường xe từ th�nh n�y (settings\stationprice.txt: Ba L��ng ch�� n��i Tương Dương, Giang T�n Th�n, Nam Nhạc trấn); game (anh
// 02/11 ��� Bi��n Kinh dựng nguy�n): mọi th�n / th�nh ��� c� bản ����, trừ ch�� ��ang ��ứng, mi��n ph� như Những nơi ��� ��i qua; chưa c� th� c�u "chưa ��i
// ���u cả" của client. "Tr�� lại ����a ��i��m cũ" (TownPortalFun) ��� ch�� ��� d�ng Th�� Đ��a Ph�, mi��n ph� như script
const XE_KHONG = "Xin lỗi! Ta chỉ có thể đưa ngươi đến những nơi đã đi qua nhưng ngươi chưa đi đâu cả! ";
// Boss S�t thủ ��ang nhận (hero.satThu ��� may-chu/sat-thu.js tomTat): { b (assets/data/sat-thu.json), z (b�i) } | null
const satNv = () => { const S = hero && hero.satThu, b = S && S.nv && P.satThu ? P.satThu.boss[S.nv] : null, z = b && P.maps.zones.find((x) => x.id === b.bai); return z ? { b, z } : null; };
// Xa phu "Đưa ta ��ến bản ���� nhi��m vụ s�t thủ" (anh 03/11 "khi nhận nv s�t thủ xong, �� xa phu th�m 1 n�t l� ��ưa ta ��ến bản ���� l�m nv s�t thủ"):
// bản qu�i chung của b�i c� boss (boss ch�� ra �� bản chung ��� may-chu/quai-chung.js satBai), ��ứng �� ch�� v�o b�i như ��i Xa phu thường
function xeSat({ b, z }) {
  if (zoneLoad || travelBusy) return;
  const c = laQc(z);
  P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}${c ? " (bản quái chung)" : ""}`);
  hero.farmZone = z.id; hero.farmChung = c ? 1 : 0;
  if(!Net.server)return travelAction({kind:'farm',z:z.id,c:c?1:0}).then(()=>P.hud.msg(`Sát thủ ${b.ten} ở (${b.X}/${b.Y})`)).catch(fail);
  gotoZone(z, c ? { chung: true } : {}).then(() => P.hud.msg(`Sát thủ ${b.ten} ở (${b.X}/${b.Y}) — bấm tọa độ ở bảng nhiệm vụ bên trái để tự chạy tới`)).catch(fail);
}
// Đi��m b�o danh T��ng Kim (client NewWorld(325, x, y) ��� item\battles\rescript.lua, song_transport.lua): phe V�ng (T��ng) 1541, 3178; phe T�m (Kim) 1570, 3085 -> tọa ���� bản ���� web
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
  // b�i c� 2 bản (anh 03/11 ��� luat().quaiChung.bai): qu�i ri�ng như mọi b�i / qu�i chung c�ng người kh�c, th�m % kinh nghi��m + ng�n lượng
  if (/^BanBai:\d+$/.test(id)) {
    const z = P.maps.zones.find((x) => x.id === +id.split(":")[1]);
    if (!z || !moBai(z)) return { text: XE_KHONG, opts: [] };
    // khung lời client ngắt d�ng giữa chữ (bản ��ầu "người chơi kh� / c") -> tự xu��ng d�ng, m��i d�ng ��� ~50 k� tự
    return { text: `${z.n} có hai bản, ngươi muốn vào bản nào?<enter><color=yellow>Quái riêng<color>: quái của riêng ngươi, như các bãi khác.<enter><color=yellow>Quái chung<color>: đánh chung bầy quái với người khác,<enter>chia EXP theo sát thương, đồ rơi dành cho người góp sát thương nhiều nhất.`,
      opts: [["Quái riêng", () => xeToi(z, null, false)], ["Quái chung", () => xeToi(z, null, true)], ["Không đi đâu cả ", null]] };
  }
  // "Khu vực luyện công" (anh 29/10 ��� game th�m, client kh�ng c�): � = 1 m��c cấp (b�i c�ng cấp v�o, như bản ���� chia 1���10, 10���20 ���), chọn �
  // th� ra c�c b�i của m��c ���. Ch�� b�i ��ủ cấp v�o; bờ Bắc Phong L��ng Đ�� ch�� t��i bằng thuyền n�n kh�ng c�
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
    const zs = P.maps.zones.filter((z) => TOWN_KINDS.has(z.kind) && !z.tkBd && (!world || z.id !== world.zone.id)); // tkBd: Đi��m b�o danh T��ng Kim chọn phe ri�ng (TkBaoDanh)
    if (!zs.length) return { text: XE_KHONG, opts: [] };
    return { text: "Xin lựa chọn: ", opts: [...zs.map((z) => [z.n, () => xeThanh(z)]), ["Không đi đâu cả ", null]] };
  }
  if (id === "GotoClearSkillMap") { tayTuy({ viec: "xaPhu" }); return { close: true }; } // ��ảo Tẩy Tủy (may-chu/tay-tuy.js)
  if (id === "TownPortalFun") {
    const d = hero.diemCu, z = d && P.maps.zones.find((x) => x.id === d.z);
    if (!z) return { text: "Ngươi chưa dùng Thổ Địa Phù — không có địa điểm cũ để trở lại.", opts: [] };
    xeToi(z, [d.x, d.y], !!d.c); // c: d�ng ph� �� bản qu�i chung
    return { close: true };
  }
  return null;
}
// H�m script do game l�m (anh 27/10): Thẩm Cửu Ba L��ng (script client 巴������_路人10���人对话.lua buy_addibox / box_help ��� client b�n 1 rương
// m�� r��ng 20 tiền ����ng; bản m�nh 3 rương 50 / 100 / 200 Xu ��� luat().ruong) v� Tiền trang (NPC th�m ��� assets/data/npc-them.json: ����i ng�n
// lượng mang theo lấy Xu, luat().tienTrang.luongMotXu m��i Xu). Trả { text, opts } như xaPhuFn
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
  if (id === "HuyVatPham") { huyVatPham(); return { close: true }; } // L�� quan: hủy vật phẩm (anh 05/11)
  if (/^MoPassRuong(:|$)/.test(id)) return moPassRuong(id); // L�� quan: x�a mật m� rương (anh 29/10 lần 3)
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
  // Chủ Chợ Trời (NPC game th�m ��� assets/data/npc-them.json, anh 02/11 chợ trời): bảng Chợ Trời + c�ch b�y b�n
  if (id === "choTroi") {
    const thue = (L.choTroi || {}).thue ?? 20, cap = (L.choTroi || {}).cap ?? 80;
    // c�ch b�y b�n: từng trang ngắn trong khung lời NPC (anh 02/11 ��� bản ��ầu d��n cả ��oạn v�o khung b�o n�n tr�n chữ); kh�ng viết hoa chữ c� dấu (ph�ng
    // khung lời của client thiếu chữ hoa c� dấu ��� "RAO B�N" hi��n "RAO BeN")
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
// l�n xe t��i b�i z (at = ch�� ��ứng: "Tr�� lại ����a ��i��m cũ"; chung = bản qu�i chung). Đ��i vi�n m� ����i trư��ng ��ang �� b�i z: v�o c�ng bản v��i ����i
// trư��ng (anh 03/11 ��� bản kh�c th� kh�ng thấy nhau, kh�ng theo sau / chia kinh nghi��m ��ược)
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
  P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}`); // c�u client (SelStation)
  if (tr != null && laQc(z)) P.hud.msg(`Đồi trưởng ${doiTt.truong} đang ở ${z.n} bản ${tr ? "quái chung" : "quái riêng"} — vào cùng bản`);
  if (at) delete hero.diemCu;
  hero.farmZone = z.id; hero.farmChung = c ? 1 : 0;
  gotoZone(z, { ...(at ? { at } : {}), ...(c ? { chung: true } : {}) }).catch(fail);
}
// mục b�i z �� Xa phu: b�i c� bản qu�i chung -> hỏi bản (BanBai), trừ khi ����i trư��ng ��ang �� b�i ��� (v�o c�ng bản ��� xeToi)
const xeChon = (z) => (laQc(z) && banTruong(z) == null ? "BanBai:" + z.id : () => xeToi(z));
// m�nh l� ����i vi�n, ����i trư��ng ��ang �� b�i z -> bản của ����i trư��ng (true: qu�i chung); kh�ng th� null
function banTruong(z) {
  if (!doiTt || doiTt.truong === hero.name) return null;
  const L = doiTt.tv.find((x) => x.ten === doiTt.truong);
  return L && L.on && L.zone === z.id ? !!L.c && laQc(z) : null;
}
// l�n xe t��i th�n / th�nh z ("Những th�nh th�� ��� ��i qua"): ��ứng �� ��i��m h��i sinh của client như v�o th�nh (loadZone); kh�ng ����i b�i luyện công
function xeThanh(z) {
  if (zoneLoad || travelBusy) return;
  if(!Net.server)return travelAction(dichTh({kind:'town',z:z.id})).catch(fail);
  P.hud.msg(`Ngồi yên chưa? Chúng ta đi ${z.n}`);
  gotoZone(z).catch(fail);
}
// Trợ Thủ ��i Xa phu: �� th�nh th� chạy t��i Xa phu gần nhất r��i l�n xe (qu� 30 gi�y chưa t��i ��� kẹt ��� th� l�n xe lu�n; Bi��n Kinh c� 4 Xa phu ��
// 2 trạm xe); c�n �� b�i (��ang d�ng Th�� Đ��a Ph�) th� chờ. Về ���ng b�i ��� d�ng ph�: "Tr�� lại ����a ��i��m cũ"
let diXe = null; // { z: m� b�i, t0, c: bản qu�i chung, thanh: z l� th�n / th�nh (Những th�nh th�� ��� ��i qua), sat: t��i bản ���� nhi��m vụ s�t thủ ��� anh 03/11 }
const xaPhuNpc = (w) => { const p=w.player;return w.npcs.filter(n=>Object.values(P.npcDlg?.scripts[n.script]?.nodes||{}).some(node=>node.opts?.some(option=>['WayPointFun','StationFun','TownPortalFun'].includes(option[1])))).sort((a,b)=>ldist(a.x,a.y,p.x,p.y)-ldist(b.x,b.y,p.x,p.y))[0]||null; };
function xeTick() {
  const w = world, p = w.player, d = diXe;
  if (!TOWN_KINDS.has(w.zone.kind) || zoneLoad || travelBusy || p.hp <= 0) return;
  if (!d.t0) d.t0 = performance.now();
  const n = xaPhuNpc(w);
  w.resting = false; if (p.sit) w.sit(false);
  // tự đánhh ch�� chạy (như giữ chu��t ��� World.holdMove): kh�ng lao v�o ���nh m��c nh�n �� Ba L��ng tr�n ��ường t��i Xa phu
  w.holdMove = true; p.target = null;
  if(!n){diXe=null;w.holdMove=false;P.hud.msg('Không tìm thấy Xa phu ở bản đồ này');return;}
  if(ldist(p.x,p.y,n.x,n.y)>70){if(performance.now()-d.t0>=30000){diXe=null;w.holdMove=false;P.hud.msg('Chưa đến được Xa phu — hãy chọn đường đi khác');return;}if(!p.goal)w.walkTo(n.x,n.y);return;}
  diXe = null; w.holdMove = false;
  // tự l�m nhi��m vụ ng�y (tulam.js) / Boss Ho�ng Kim (bossTick): sang th�n / th�nh kh�c, t��i bản ���� nhi��m vụ s�t thủ (bản qu�i chung)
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
    if (T.boss && w.bossGan(false)) return; // anh 31/10: ��ang ���nh boss thế gi��i (��ứng gần n�) ��� kh�ng tự về th�nh, vẫn tự u��ng thu��c
    if (A.veThanh.on && p.hp * 100 < p.hpMax * A.veThanh.pct) return veThanh("sinh lực thấp");
    // kieu (thẻ Nhặt ���� ��� anh 08/11): Nhặt r�c / Train lọc ���� lu�n về khi ��ầy t�i; Train lọc ���� "cắm map l� ch�nh" ��� ch�� về khi ��ầy t�i, hết thu��c sinh lực, sinh lực thấp
    const conCho = conChoMon(T), kieu = A.nhat.kieu, camMap = kieu === "train", pots = hpPotions(), mpots = mpPotions();
    if (treoNghi.tui && conCho) treoNghi.tui = false;
    if (treoNghi.thuoc && pots > T.thuoc) treoNghi.thuoc = false;
    if (treoNghi.nl && mpots > T.nl) treoNghi.nl = false;
    if (treoNghi.sua && !doSap(T.sua.pct)) treoNghi.sua = false;
    // Kim T� trong t�i (anh 31/10 "c� kim t� trong t�i th� kh�ng cần t��i thợ r�n sửa"): sửa tại ch��, kh�ng về th�nh (m��i 10 gi�y thử 1 lần)
    if (T.sua.on && doSap(T.sua.pct)) { const kt = kimTeTui(); if (kt) { if (performance.now() - kimTeLuc > 10000) { kimTeLuc = performance.now(); dungVat(kt); } return; } }
    if (!camMap && T.sua.on && !treoNghi.sua && doSap(T.sua.pct)) return veThanh("trang bị sắp hỏng");
    if ((T.tuiOn || kieu !== "tu") && !treoNghi.tui && !conCho) return veThanh("hành trang sắp đầy");
    if (T.thuocOn && !treoNghi.thuoc && pots <= T.thuoc && T.mua.some((m) => m.on)) return veThanh("sắp hết thuốc");
    if (!camMap && T.nlOn && !treoNghi.nl && mpots <= T.nl && T.mua.some((m) => m.on)) return veThanh("sắp hết thuốc nội lực");
    return;
  }
  if (!thanh || !TOWN_KINDS.has(w.zone.kind)) return;
  // su��t l�c l�m vi��c �� th�nh (chạy t��i NPC, chờ m�y chủ b�n / mua, cất ����, dưỡng sức) tự đánhh ch�� chạy, kh�ng nhắm qu�i (World.holdMove) ���
  // anh 31/10 khuya "về th�nh n� chạy thẳng ra m��c nh�n Ba L��ng huy��n": bản trư��c t��i NPC l� thả ra n�n l�c chờ m�y chủ / ng��i ngh�� n� lao v�o
  // ���nh m��c nh�n, thiếu m�u th� ���nh m�i kh�ng ng��i ngh�� ��ược, kh�ng bao giờ quay lại b�i. Xong vi��c: onRested (��i Xa phu: xeTick giữ tiếp)
  w.holdMove = true;
  if (p.target) { p.target = null; p.path = null; }
  // anh 08/11 ("nhiều khi ph� về th�nh xong l� n� kh�ng tiếp tục nữa"): bư��c dưỡng sức m� cờ ngh�� b�� tắt -> bật lại (kh�ng th� onRested kh�ng chạy, Trợ Thủ ��ứng
  // m�i); vi��c �� th�nh qu� 3 ph�t (kẹt �� bư��c n�o ���) -> bỏ d��, ��i tiếp như xong vi��c
  if (thanh.buoc === "nghi" && !w.resting) w.resting = true;
  if (performance.now() - thanh.t0 > 180000) { thanh = null; w.holdMove = false; w.resting = false; if (!(bossSauThanh() || TuLam.sauThanh())) veBai(w, true); return; }
  // chạy t��i NPC / Rương chứa ����; qu� 30 gi�y chưa t��i th� vẫn l�m vi��c �� ��� -> c�n ��ang ��i: true
  const chayToi = (n, t0) => {
    w.resting = false; if (p.sit) w.sit(false);
    if (n && ldist(p.x, p.y, n.x, n.y) > 80 && performance.now() - t0 < 30000) { if (!p.goal) w.walkTo(n.x, n.y); return true; }
    return false;
  };
  if (thanh.buoc === "di") {
    if (chayToi(shopNpc(w), thanh.t0)) return;
    thanh.buoc = "mua";
    thanh.truoc = { tui: freeCells(), thuoc: hpPotions(), nl: mpPotions() };
    const giu = A.nhat.kieu === "rac" ? giuRac(A.nhat) : null; // Nhặt r�c (anh 08/11): m�y chủ b�n mọi trang b�� trừ c�c m�n n�y
    const owner=hero,prep=thanh;
    doItem({ act: "thanh", ban: T.ban || !!giu, ...(giu ? { giu } : {}), sua: T.sua.thanh, mua: T.mua.filter((m) => m.on).map((m) => [m.k, m.n]), ...(T.cat.on ? { cat: T.cat.giu } : {}) }).then(() => {
      if(hero!==owner||world!==w||thanh!==prep)return;
      for (const m of T.mua) if (m.on && potCount(m.k)) quickAdd(m.k); // thu��c vừa mua v�o � ph�m tắt
      if (!thanh) return;
      // anh 31/10: b�n xong c�n m�n mức Tự b�n giữ lại (��ủ dòng) -> chạy t��i Rương chứa ���� cất v�o (act catDo); th�nh kh�ng c� rương th� th�i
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
// dưỡng sức xong �� th�nh (World.onRested), tự l�m nhi��m vụ ng�y xong vi��c (tulam.js), boss chết (bossTick): ��ang tự đánhh th� ��i Xa phu về b�i treo
// m�y (kh�ng bật: b�i vừa ���nh); ���nh tay th� b�o ���� tự ��i. treo: Trợ Thủ ��ang l�m vi��c �� th�nh ��� b�i chưa m�� / kh�ng c� ph� th� tắt tự đánhh, �� lại
function veBai(w = world, treo = true, dau = "Đã hồi phục") {
  // Trợ Thủ xong vi��c m� �� lại th�nh (b�i chưa m�� / kh�ng c� ph�): tắt tự đánhh ��� ���� bật th� n� lao v�o ���nh m��c nh�n �� th�nh
  const oLai = () => { w.holdMove = false; if (treo && world === w && w.auto) toggleAuto(); };
  const T = hero.auto.treo, theoT = T.on && T.bai != null, back = P.maps.zones.find((z) => z.id === (theoT ? T.bai : hero.farmZone));
  const bc = !!back && laQc(back) && (theoT ? !!T.chung : !!hero.farmChung), tenB = back ? back.n + (bc ? " (quái chung)" : "") : ""; // bc: về bản qu�i chung
  if (back && !moBai(back)) { P.hud.msg(`${dau} — ${chuaMo(back)}`); oLai(); }
  // anh 31/10 khuya ("l�n map m� kh�ng mang theo th�� ����a ph�"): bật mua Th�� Đ��a Ph� m� trong t�i vẫn kh�ng c� (t�i ��ầy / thiếu tiền) th� ��
  // lại th�nh ��� ra b�i r��i kh�ng tự về th�nh ��ược
  else if (back && world.auto && T.phu && T.phu.on && !phuTrongTui()) { P.hud.canh(`Trợ Thủ: không mua được Thổ Địa Phù (túi đầy hoặc thiếu tiền) — ở lại ${world.zone.n}, chưa ra ${tenB}`); oLai(); }
  else if (back && world.auto) { P.hud.msg(`${dau} — đi Xa phu về ${tenB}`); diXe = { z: back.id, t0: 0, c: bc }; }
  else { P.hud.msg(`${dau}${back ? ` — nói chuyện với Xa phu để về ${tenB}` : ""}`); oLai(); }
}
// b�i ���nh qu�i của tự l�m nhi��m vụ (tulam.js ��� D� Tẩu kinh nghi��m / Sơn H� X� Tắc): b�i treo m�y, kh�ng bật th� b�i vừa ���nh, chưa c� th� b�i v�o ��ược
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
// vi��c �� th�nh xong: ra th�nh m� kh�ng ��ỡ ��ược -> th�i về v� l� do ���; ng��i dưỡng sức (��ầy sinh lực sẵn th� onRested chạy ngay)
function nghiThanh(T) {
  const t = thanh.truoc || {};
  if (!conChoMon(T) && freeCells() <= t.tui) treoNghi.tui = true;
  if (hpPotions() <= T.thuoc && hpPotions() <= t.thuoc) treoNghi.thuoc = true;
  if (mpPotions() <= T.nl && mpPotions() <= t.nl) treoNghi.nl = true;
  if (T.sua.on && doSap(T.sua.pct)) treoNghi.sua = true; // kh�ng ��ủ tiền sửa
  thanh.buoc = "nghi"; world.resting = true;
}
// m�n mức Tự b�n giữ lại (như may-chu/do.js giuTuBan): kh�ng xếp ch��ng (kh�ng c� n), kh�ng phải m�n Kỳ Tr�n C�c / c� hạn / m�n D� Tẩu của sạp H��
// th��ng, ��ủ hero.locDo d�ng
const giuLai = (b) => b.n == null && !b.het && !b.dt && !(ItemDB.item(b.k) || {}).ktc && (b.d || []).length >= (hero.locDo | 0);
// Nhặt r�c (Trợ Thủ thẻ Nhặt ���� ��� anh 08/11): m� c�c m�n trong t�i giữ lại ��� ���ng d�ng ��� t�ch �� Lọc d�ng; chưa t�ch d�ng n�o th� ���� xanh ��ủ s�� d�ng t��i thi��u
const giuRac = (N) => { const L = N.loc, co = L && L.on && Object.values(L.ds || {}).some((v) => v.on); return (hero.bag || []).filter((b) => { const d = b.d || []; return b.n == null && (co ? d.length > 0 && hopLoc(L, d) : d.length >= N.dong); }).map((b) => b.u); };
// Rương chứa ���� của th�nh (vật bản ���� ��� assets/data/vat-ban-do.json, viec "ruong")
const ruongNpc = (w) => w.npcs.find((n) => n.viec === "ruong") || null;
// NPC c� cửa h�ng (script NPC c� Sale(n) m� game c� h�ng của cửa h�ng n) trong danh s�ch NPC; th�nh / th�n c� NPC ���. Th�nh Trợ Thủ về: treo.thanh (anh
// 03/11 "ch�� về th�nh cho chọn nơi lưu rương (ba l��ng - bi��n kinh)"), kh�ng c� th� Ba L��ng (START_ZONE) như trư��c
const banThuoc = (n) => { const s = n.script && P.npcDlg.scripts && P.npcDlg.scripts[n.script]; return !!s && Object.values(s.nodes || {}).some((nd) => (nd.acts || []).some((a) => a[0] === "Sale" && (ItemDB.shops[a[1]] || []).length)); };
// NPC b�n thu��c (Dược ��iếm ��� Ba L��ng Ng� thần y, Bi��n Kinh Chủ dược ��iếm): Trợ Thủ chạy t��i ��� l�m vi��c �� th�nh; kh�ng c� th� NPC cửa h�ng ��ầu ti�n
const banThuocThat = (n) => { const s = n.script && P.npcDlg.scripts && P.npcDlg.scripts[n.script]; return !!s && Object.values(s.nodes || {}).some((nd) => (nd.acts || []).some((a) => a[0] === "Sale" && (ItemDB.shops[a[1]] || []).some((k) => (ItemDB.item(typeof k === "string" ? k : k.k) || {}).thuoc))); };
const shopNpc = (w) => w.npcs.find(banThuocThat) || w.npcs.find(banThuoc) || null;
let shopTownDs;
function shopTown() {
  const ds = (shopTownDs = shopTownDs || P.maps.zones.filter((z) => TOWN_KINDS.has(z.kind) && zoneNpcs(z).some(banThuoc))), muon = hero && hero.auto && hero.auto.treo ? hero.auto.treo.thanh : 0;
  return ds.find((z) => z.id === muon) || ds.find((z) => z.id === START_ZONE) || ds[0] || townZone() || null;
}
// Trợ Thủ ��� Ti��n �ch ��� Nhi��m vụ ng�y: m�� kh�a tự l�m D� Tẩu ("dt") / tự s��n Boss S�t thủ ("st") h�m nay ��� hỏi lại �� khung của game r��i m�y chủ trừ Xu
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
// ---------- Boss Ho�ng Kim (Trợ Thủ thẻ Đ�nh qu�i ��� Boss Ho�ng Kim ��� anh 03/11 "���nh qu�i chia ra th�m 1 tab d�ng ���� ���nh boss ho�ng kim, ��ang ���nh
// hết m�u xong n� về mua r��i l�n lại b�i, rất l� bất ti��n") ----------
// bossTheo: m� boss (BossTG.b.u) ��ang ���nh l�c tự đánhh (��ứng gần boss c�n s��ng) ��� trọng thương / về th�nh, dưỡng sức xong: boss.quay -> ��i lại t��i boss
// thay v� về b�i treo m�y (bossSauThanh). boss.tuDi: boss m��i xuất hi��n, ��ang tự đánhh để bãi luyện công, ��ủ cấp -> Th�� Đ��a Ph� về th�nh (vi��c �� th�nh như
// thường) r��i ��i t��i boss. bossDi: ��ang ��i t��i boss { u, den (l�c t��i b�i của boss), xe (��� gọi Xa phu sang th�nh của boss) }; bossVe: Trợ Thủ ��� ��ưa ��i
// ���nh boss -> boss chết / hết giờ (boss.veBai): vi��c �� th�nh r��i về b�i treo m�y (onRested -> veBai)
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
  if (!b) { // boss chết / hết giờ: Trợ Thủ ��� ��ưa ��i -> vi��c �� th�nh r��i về b�i treo m�y
    bossTheo = 0; bossDi = null;
    if (bossVe && B.veBai && TOWN_KINDS.has(w.zone.kind) && !thanh && !diXe && !zoneLoad) { bossVe = 0; P.hud.msg("Trợ Thủ: boss thế giới đã hết — bán / mua rồi về bãi treo máy"); thanh = { buoc: "di", t0: performance.now(), why: "boss thế giới đã hết" }; }
    else if (bossVe && !TOWN_KINDS.has(w.zone.kind)) bossVe = 0;
    return;
  }
  // boss m��i xuất hi��n (m��i boss 1 lần): tự ��i từ b�i luyện công
  if (B.tuDi && bossDaDi !== b.u && (hero.lvl || 1) >= B.cap && FARM_KINDS.has(w.zone.kind) && !w.zone.chiThuyen && !thanh && !diXe && !zoneLoad && !camPhu()) {
    bossDaDi = b.u;
    if (veThanh(`boss thế giới ${b.ten} xuất hiện`)) bossVe = b.u;
    return;
  }
  if (!bossDi || thanh || diXe || zoneLoad || p.hp <= 0) return;
  if (bossDi.u !== b.u) { bossDi = null; return; }
  // t��i gần: tự đánhh nhắm boss (World.nearestMob ��� cả khi tạm dừng �� th�nh). Hoạt ����ng (anh 04/11 lượt 25): tự đánhh ch�� trong phạm vi quanh m�nh
  // (World.hdR) -> ��i t��i c�ch boss 3/4 phạm vi m��i th�i; boss ��� thấy (BTG_GAN) th� ��i thẳng t��i n� (boss ��u��i người kh�c ra xa ch�� xuất hi��n)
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
// n�t "Bắt ��ầu treo m�y": bật tự đánhh, t��i b�i treo m�y
function treoStart() {
  const T = hero.auto.treo, z = P.maps.zones.find((x) => x.id === T.bai), tc = !!z && laQc(z) && !!T.chung; // tc: treo �� bản qu�i chung (anh 03/11)
  if (z && !moBai(z)) return P.hud.msg("Trợ Thủ: " + chuaMo(z));
  if (!world.auto) toggleAuto();
  if (!z || (z.id === world.zone.id && tc === !!world.chung)) return P.hud.msg("Trợ Thủ: treo máy ở " + world.zone.n + (world.chung ? " (quái chung)" : ""));
  const ten = z.n + (tc ? " (quái chung)" : "");
  hero.farmZone = z.id; hero.farmChung = tc ? 1 : 0;
  // ��i bằng Xa phu (anh 26/10): �� th�nh th� t��i Xa phu; �� b�i kh�c (cả bản kia của b�i ��ang ��ứng) th� Th�� Đ��a Ph� về th�nh trư��c
  // �� th�nh (anh 31/10 khuya "l�n map m� kh�ng mang theo th�� ����a ph�, kh�ng tự chạy b�n ����"): l�m vi��c �� th�nh trư��c như l�c tự về ��� b�n ����,
  // sửa, mua thu��c + Th�� Đ��a Ph�, cất tiền / ���� ��� dưỡng sức xong m��i ��i Xa phu (onRested)
  if (TOWN_KINDS.has(world.zone.kind)) { thanh = { buoc: "di", t0: performance.now(), why: "chuẩn bị treo máy" }; return P.hud.msg(`Trợ Thủ: bán / mua ở ${world.zone.n} rồi đi Xa phu tới ${ten}`); }
  const b = phuTrongTui();
  if (!b) return P.hud.msg("Trợ Thủ: hết Thổ Địa Phù — không về thành đi bãi được (Tạp hóa Ba Lăng bán)");
  thanh = { buoc: "di", t0: performance.now(), why: "đổi bãi treo máy" }; // về th�nh cũng b�n / mua lại ph� như tr�n r��i m��i ��i Xa phu
  dungPhu(b).then((ok) => { if (!ok) thanh = null; else P.hud.msg(`Trợ Thủ: về thành bán / mua rồi đi Xa phu tới ${ten}`); });
}

// c�ng cụ thử ����i cấp / kinh nghi��m / tiền / t�i / ���� mặc �� m�y -> ghi l�n m�y chủ (ch�� t�i khoản quản tr�� nhận; t�i khoản kh�c th�
// m�y chủ trả lại s�� cũ �� lần nh��p sau)
function devSave() {
  save();
  if (!hero || !Net.me || !Net.me.admin) return;
  Net.devSync(hero.slot | 0, { lvl: hero.lvl, exp: hero.exp, gold: hero.gold, bag: hero.bag, equip: hero.equip }).then(applyServer)
    .catch((e) => { if (e.ma !== "het-phien") P.hud.msg("Công cụ thử: " + e.message); });
}
// lưu ����nh kỳ (kinh nghi��m giữa 2 lần l�n cấp); ẩn / ���ng trang th� gửi ngay, ���ng trang th� b�o rời game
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
// L�n / xu��ng ngựa (n�t bật / tắt của client): ch�� khi ��ang mặc ngựa. C�ch lần ����i trư��c �t nhất 3 gi�y (World.doiNgua ��� anh 28/10): chưa ��ủ
// th� b�o c�u client MSG_CANT_SWITCH_HORSE, chữ ��ỏ �� � tin dư��i khung chat như client
function toggleHorse(on) {
  if (!(hero.looks && hero.looks.horse)) { P.hud.setToggle("Horse", false); return P.hud.msg("Chưa có ngựa — mặc ngựa ở trang Trang bị"); }
  // như client: ��ang ng��i th� kh�ng l�n ngựa ��ược (stringtable_core MSG_CANT_SWITCH_HORSE_WHEN_SIT)
  if (on && world.player.sit) { P.hud.setToggle("Horse", false); return P.hud.canh("Bạn ngồi xuống rồi, không thể lên ngựa."); }
  if (!world.doiNgua(on)) { P.hud.setToggle("Horse", world.riding()); return P.hud.canh("Bạn quá mệt rồi không thể tiếp tục lên hoặc xuống ngựa."); }
  save();
  P.hud.msg(on ? "Lên ngựa" : "Xuống ngựa");
}
// Trợ Thủ ��i lại trong th�nh (t��i NPC b�n / mua / sửa, t��i Rương chứa ����, t��i Xa phu ��� anh 28/10: "auto sửa ���� �� thợ r�n xong n� xu��ng ngựa chạy b��"): c� ngựa m�
// ��ang ��i b�� (vừa xu��ng ngựa ng��i dưỡng sức) th� tự l�n ngựa khi bắt ��ầu chạy (��ủ 3 gi�y từ lần l�n / xu��ng trư��c ��� World.doiNgua)
function nguaThanh() {
  const w = world, p = w.player;
  if (!w.auto || !(diXe || bossDi || TuLam.toiT || (thanh && (thanh.buoc === "di" || thanh.buoc === "ruong"))) || !TOWN_KINDS.has(w.zone.kind) || p.hp <= 0 || p.sit || w.resting) return;
  if (!w.riding() && hero.looks && hero.looks.horse && p.path && p.path.length) w.doiNgua(true);
}
// ---------- Trợ Thủ tự d�ng (thẻ Thu��c ��� anh 28/10 lần 4 "tự d�ng ti�n thảo l��, b�ch quả l��, thi�n sơn bảo l��" + "tự m�� l�� bao h��i thi�n t�i tạo ��ơn") ----------
// Đang tự đánhh: trạng th�i của m�n hết (hero.buff ��� m�y chủ ��ếm) m� trong t�i c�n th� d�ng 1 b�nh; hết H��i Thi�n T�i Tạo Đơn m� c� H��i thi�n
// t�i tạo l�� bao th� r�t dung.leBao.n vi�n (m�y chủ do.js dungVat leBao ��� mang t��i ��a 60 b�nh thu��c). M��i lần 1 m�n; m�y chủ kh�ng cho (��� c�
// hi��u quả, ��ủ 60 b�nh���) th� m�n ��� 5 ph�t sau m��i thử lại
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
  // m�n ��� chọn �� Trợ Thủ thẻ Thu��c (A.ds ��� l��, ho�n; anh 31/10 lần 3 thanh x�� xu��ng): hết hi��u quả th� d�ng 1 m�n
  for (const r of A.ds || []) {
    const D = r.on && (ItemDB.item(r.k) || {}).dung; if (!D || D.loai !== "trangThai" || conBuff(D.buff)) continue;
    if (laVatTk(r.k) && !TongKim.laTo()) continue; // ho�n T��ng Kim: ch�� d�ng trong chiến trường (ngo�i trận m�y chủ kh�ng cho ��� khỏi chờ 5 ph�t)
    const it = (hero.bag || []).find((x) => x.k === r.k && x.n > 0);
    if (it && thu(r.k, () => dungVat(it), () => conBuff(D.buff))) return;
  }
  const lb = A.leBao.on && !potCount(HTD) && (hero.bag || []).find((x) => x.k === LE_BAO_HTD);
  if (lb) thu(LE_BAO_HTD, () => dungVat(lb, { n: A.leBao.n }).then(() => { if (potCount(HTD)) quickAdd(HTD); }), () => potCount(HTD) > 0);
}

// ---------- T�� ����i (anh 28/10 lần 4 ��� may-chu/to-doi.js; khung Lập nh�m: windows.js _team; Trợ Thủ thẻ Đ�nh qu�i: hero.auto.doi) ----------
// Máy chủ gửi k�m m��i nh��p: { truong, tv: [{ ten, lvl, fac, zone, on }], moi: [{ id, tu, het }], bao: [c�u] } | null. Được mời: Trợ Thủ "Tự v�o ����i"
// (kh�ng bật "Lu�n l�m ����i trư��ng") l�c ��ang tự đánhh th� v�o lu�n, kh�ng th� như client (anh 06/11): d�ng "<t�n> mời bạn gia nhập nh�m của họ  Đ��ng �
// Cự tuy��t  Xem nhẹ" �� � tin h�� th��ng + bi��u tượng t�� ����i nhấp nh�y �� g�c phải dư��i (��ang �� ����i ��� 2 người: ch�� bi��u tượng ��� cả lời mời của Trợ Thủ
// tự mời, anh 06/11 chiều) ��� hud.js moiDoi; bấm bi��u tượng: c�c d�ng lời mời hi��n ngay b�n tr�i bi��u tượng, bấm chữ trả lời lu�n (kh�ng khung hỏi).
// Đi��n thoại: c�u mời �� d�ng tin tr�n cảnh (chưa c� ����i), n�t bi��u tượng -> bảng d�ng + 3 n�t (dienthoai.js). Trợ Thủ "Tự mời" (��ang tự đánhh):
// m��i 3 gi�y mời 1 người chơi c�ng b�i trong DOI_GAN chưa c� trong ����i (m��i người 60 gi�y 1 lần) ��� m�nh chưa c� ����i th� th�nh ����i trư��ng.
const DOI_GAN = 600;
let doiTt = null, doiLuc = 0;
const moiDaHoi = new Set(), moiLuc = new Map(), moiTuVao = new Set();
function doiApply(d) {
  doiTt = d && d.tv ? d : null;
  if (world) world.coDoi = !!(doiTt && doiTt.mo && doiTt.truong === hero.name); // cờ ����i trư��ng tr�n ��ầu m�nh (����i c�n nhận người)
  if (world) world.doiTen = doiTt ? new Set(doiTt.tv.map((x) => x.ten).filter((n) => n !== hero.name)) : null; // v�ng s�ng của ����ng ����i (World.vongDoi)
  for (const t of (d && d.bao) || []) P.hud.msg(t); // c�u client MSG_TEAM_* (may-chu/to-doi.js)
  const cho = [];
  for (const m of (d && d.moi) || []) {
    if (!hero) break;
    if (!moiDaHoi.has(m.id)) {
      moiDaHoi.add(m.id);
      const D = hero.auto.doi;
      // Trợ Thủ "Tự v�o ����i" ch�� l�c ��ang tự đánhh (anh 31/10 lần 3: "người kh�c pt c�i l� v�o lu�n m� kh�ng c� th�ng b�o hay h��p thoại hay icon ��� l�m
      // theo client, ���� người chơi bấm v�o hoặc c� h��i thoại ���� họ chọn"); tự chơi: lu�n hỏi
      if (D.tuVao && !D.truong && world && world.auto && !(world.pk && world.pk()) && (!doiTt || doiTt.tv.length < 2)) { moiTuVao.add(m.id); doiLam({ viec: "nhan", id: m.id }); continue; } // thẻ PK (trận T��ng Kim): kh�ng tự v�o ����i (anh 06/11)
      if (document.body.classList.contains("dt") && !(doiTt && doiTt.tv.length > 1)) P.hud.msg(`${m.tu} mời bạn gia nhập nhóm của họ`); // ��i��n thoại: kh�ng c� � tin h�� th��ng; ��ang �� ����i: ch�� bi��u tượng
    }
    if (!moiTuVao.has(m.id)) cho.push(m);
  }
  if (hero) P.hud.moiDoi(cho, !!(doiTt && doiTt.tv.length > 1));
  if (GW && GW.teamFill) GW.teamFill(doiTt);
}
// trả lời lời mời (hud.js moiChon ��� chữ bấm trong dòng): v "nhan" Đ��ng � | "tuChoi" Cự tuy��t (người mời nghe c�u client); m null: ch�� tiếng bấm
// (bấm bi��u tượng, Xem nhẹ ��� bỏ �� m�y n�y, kh�ng gửi). Anh 06/11 chiều "l�m ��ơn giản chứ ��ừng m�� hẳn 1 pop up ��� nếu anh mu��n ����i pt th� anh sẽ bấm
// v�o v� ����ng �, c�n kh�ng th� th�i": bỏ khung hỏi Say (moiHoi cũ) ��� ��ang �� ����i ��� 2 người m� Đ��ng � th� rời ����i ��ang ��, v�o ����i m��i lu�n (m�y chủ ki��m
// hết ��iều ki��n ����i m��i trư��c, kh�ng ��ủ th� giữ ����i cũ ��� to-doi.js nhan). Lời mời ��� trả lời / hết hạn -> kh�ng gửi lại
function moiTraLoi(m, v) { P.audio.ui("click"); if (m && v) moiGui(m, v); }
function moiGui(m, v) { if (!P.hud.moiCon(m.id)) { if (v !== "an") P.hud.msg("Lời mời đã hết hạn"); return; } P.hud.boMoi(m.id); if (v !== "an") doiLam({ viec: v, id: m.id }); }
// im: Trợ Thủ tự mời ��� kh�ng b�o l��i (người ��� ��� c� ����i���)
function doiLam(b, im) {
  if (!hero) return Promise.resolve(null);
  return Net.doi(hero.slot | 0, b).then((j) => { doiApply(j.doi); if (j.msg && !im) P.hud.msg(j.msg); return j; })
    .catch((e) => { if (e.ma !== "het-phien" && !im) P.hud.msg(e.message); return null; });
}
// ---------- giao d��ch (anh 30/10 "l�m cơ chế giao d��ch, tham khảo client" ��� may-chu/giao-dich.js, khung ���家���交���.ini: windows.js _giaoDich) ----------
// g = { mo, xin: [{ id, tu }], p: phi�n, bao: [c�u] } | null (m��i nh��p + m��i lần bấm). mo -> n�t Đ�ng m�� giao d��ch thanh dư��i + cờ nguy�n bảo tr�n
// ��ầu m�nh (World.gdCo: 1 m�� / 2 ��ang giao d��ch); lời xin của người kh�c: khung hỏi 2 n�t, c�u client G_SysMsgCentre_3; phi�n -> khung giao d��ch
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
// menu người chơi (client Mouse_Menu ��� Ctrl + chu��t phải v�o người chơi; ��i��n thoại: chạm giữ người chơi): t�n + cấp, Giao d��ch (G_UIGAME_2), T�� ����i
// (G_UIGAME_4 ��� mời v�o nh�m), Xem trang b�� (anh 03/11 ��� xemTrangBi). Người kia phải ��ang m�� giao d��ch (m�y chủ ki��m tra, b�o c�u nếu chưa)
function menuNguoi(o, cx, cy) {
  document.querySelector(".jx-menu")?.remove();
  const m = document.createElement("div");
  m.className = "jx-menu jx-nguoi";
  const sap = sapCuaTen(o.name); // ��ang b�y b�n �� b�i n�y: Xem sạp (chợ trời)
  m.innerHTML = `<div class="dau">${esc(o.name)}${o.lvl ? ` — cấp ${o.lvl}` : ""}</div>${sap ? `<div data-v="sap">Xem sạp</div>` : ""}<div data-v="gd">Giao dịch${o.gd === 1 ? "" : o.gd === 2 ? " <small>(đang giao dịch)</small>" : " <small>(chưa mở giao dịch)</small>"}</div><div data-v="doi">Tổ đội</div><div data-v="xem">Xem trang bị</div>`;
  m.onclick = (e) => {
    const d = e.target.closest("[data-v]"); if (!d) return;
    m.remove(); P.audio.ui("click");
    if (o.tkb) return menuBot(o, d.dataset.v); // bot T��ng Kim (anh 06/11): xem như người chơi kh�c
    if (d.dataset.v === "sap") GW.cho.xemSap(sap.k);
    else if (d.dataset.v === "xem") xemTrangBi(o.name);
    else if (d.dataset.v === "gd") gdLam({ viec: "xin", ten: o.name }); else doiLam({ viec: "moi", ten: o.name });
  };
  popup(m, { left: cx, top: cy, bottom: cy }, "down");
}
// menu người chơi tr�n bot T��ng Kim (anh 06/11 "cho xem th�ng tin của bot nữa, như xem người chơi kh�c"): Xem trang b�� = khung Trang b�� ch�� xem (soiDo)
// từ nh�n vật bot dựng �� m�y m�nh (tkbot.js heroBot ��� mọi m�y c�ng 1 con); Giao d��ch / T�� ����i trả lời như người chơi chưa m�� giao d��ch / cự tuy��t mời
// (c�u client ��� bot kh�ng ���nh dấu l� bot, anh 05/11 C4)
function menuBot(o, v) {
  const H = o.H || {};
  if (v === "xem") return GW && GW.soiDo({ name: o.name, lvl: o.lvl | 0 || H.lvl || 1, sex: H.sex === "f" ? "f" : "m", series: H.series | 0, fac: H.fac ?? null, start: H.start || {}, attr: H.attr || {},
    equip: Object.fromEntries(Object.entries(H.equip || {}).filter(([, it]) => it && it.k).map(([s, it]) => [s, { ...it }])) });
  if (v === "gd") return P.hud.msg(`${o.name} chưa mở giao dịch.`);
  if (v === "doi") { P.hud.msg(`Đã gửi lời mời tới ${o.name}`); setTimeout(() => P.hud.msg(`${o.name} cự tuyệt lời mời của nhóm Bạn!`), 1500 + Math.random() * 2500); }
}
// xem trang b�� người chơi �� gần (anh 03/11 "th�m t�nh n��ng xem trang b�� người �� gần" ��� may-chu/api.js xemDo: c�ng b�i + c�ng bản): khung Trang b��
// ch�� xem như Soi ���� của quản tr�� (windows.js soiDo ��� trỏ / chạm � ���� xem chi tiết t�nh theo ch�nh người ���)
function xemTrangBi(ten) {
  if (!hero || !GW) return;
  Net.xemDo(hero.slot | 0, ten).then((j) => GW.soiDo(j.nv)).catch((e) => { if (e.ma !== "het-phien") P.hud.msg(e.message); });
}
// ---------- chợ trời (anh 02/11 ��� may-chu/cho-troi.js, src/game/chotroi.js: sạp Rao b�n ki��u client + bảng Chợ Trời) ----------
// Sạp ��ang m�� �� b�i (nh��p gửi khi ����i ��� choV): chủ sạp ng��i ���ng ch�� sạp (��� SAP_GAN) -> bảng hi��u tr�n ��ầu chủ (World.bangHieu); chủ vắng (��i luy��n
// c�ng, tho�t game, ��ứng dậy ��i ch�� kh�c) -> NPC tr�ng sạp �� ch�� ���, bảng hi��u tr�n ��ầu NPC ��� kh�ng bao giờ 2 người gi��ng nhau. H�nh NPC: 1 trong 3
// h�nh b�n h�ng của client (anh: "1-2-3 random, kh�ng nhất thiết gi��ng nhau" ��� m�y chủ b��c s.hinh l�c m�� sạp, mọi m�y c�ng 1 h�nh)
const SAP_HINH = ["passerby063_3", "passerby072_2", "passerby074_4"]; // thảm h�ng � b�n h�ng � ng��i chiếu
// c�u b�o người b�n (l�c vắng mặt, m�y chủ giữ trong nh�n vật ��� nh��p ��ầu ti�n sau khi v�o game c� th�� t��i trư��c khi khung chat dựng xong): chờ khung chat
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
// n�t Rao b�n (� ���nh dấu của H�nh trang): m�� sạp �� ch�� ��ang ��ứng r��i ng��i xu��ng / ���ng sạp. Như client: ��ang cưỡi ngựa kh�ng b�y b�n ��ược
function moSap(on) {
  const w = world; if (!w || !hero) return Promise.resolve(null);
  if (on && w.riding()) { P.hud.msg("Trong lúc cỡi ngựa hoặc đang giao dịch với tổ đội không thể sắp đặt!"); return Promise.resolve(null); }
  const p = w.player;
  return choLam({ viec: "mo", on: on ? 1 : 0, bai: w.zone.id, x: Math.round(p.x), y: Math.round(p.y) }).then((j) => {
    if (j && on && world === w) { p.path = null; p.goal = null; w.sit(true); }
    if (j) { choV.v = 0; sapLuc = 0; } // danh s�ch sạp của b�i: hỏi lại �� nh��p kế tiếp
    return j;
  });
}
// danh s�ch sạp vừa nhận
function sapNhan(w, ds) { w.sapDs = ds || []; sapTick(true); }
// sạp ��ang m�� của người t�n ten �� b�i ��ang ��ứng | null
const sapCuaTen = (ten) => (world && world.sapDs && world.sapDs.find((s) => s.ten === ten)) || null;
// Rương Thần B� (anh 03/11 ��� may-chu/ruong-tb.js): m�y chủ gửi rương ��ang c� [[m�, b�i, x, y]] (k�nh tức thời "rtb" + nh��p); rương của b�i ��ang
// ��ứng th�nh NPC "Rương Thần B�" (h�nh RUONG_HINH ��� Bảo rương ���ng nắp của client, spr\obj\box\box002.spr) như NPC tr�ng sạp: bấm (��i��n thoại: n�t
// "M�� rương" ��� dienthoai.js) -> ��i t��i -> moRuongTb; ����i b�i th� loadZone dựng lại (ruongDat)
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
// chủ sạp ��ang ng��i ���ng ch�� sạp: bảng hi��u tr�n ��ầu chủ, kh�ng c� NPC tr�ng sạp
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
  if (!w || !w.auto || !D.tuMoi || t - doiLuc < 3000 || (w.pk && w.pk())) return; // thẻ PK (trận T��ng Kim): kh�ng tự mời (anh 06/11)
  doiLuc = t;
  if (doiTt && (doiTt.truong !== hero.name || doiTt.tv.length >= (doiTt.toiDa || 8))) return; // ����i vi�n kh�ng mời ��ược; ����i ��ủ người theo sức th��ng so�i
  // th�n / th�nh (anh 02/11 "kh�ng tự mời pt người trong th�nh / th�n"): m�nh ��ứng trong khu an to�n (bản ���� chưa c� khu an to�n: cả th�n / th�nh)
  // th� kh�ng tự mời; �� ngo�i c��ng (vd ���nh boss thế gi��i) ch�� mời người cũng ��ứng ngo�i. Mời bằng tay (menu người chơi) vẫn ��ược
  const thanh = TOWN_KINDS.has(w.zone.kind);
  if (thanh && (!w.map.anBits || w.player.an)) return;
  const p = w.player, trong = new Set((doiTt ? doiTt.tv : []).map((x) => x.ten)), xa = (e) => ldist(p.x, p.y, e.x, e.y);
  const o = [...w.others.values()].filter((e) => !trong.has(e.name) && xa(e) <= DOI_GAN && t - (moiLuc.get(e.name) ?? -1e9) > 60000 && !(thanh && w.map.an(e.x, e.y))).sort((a, b) => xa(a) - xa(b))[0];
  if (!o) return;
  moiLuc.set(o.name, t);
  doiLam({ viec: "moi", ten: o.name, tu: 1 }, true); // tu: Trợ Thủ tự mời ��� t��i cả người ��� c� ����i, m�y họ ch�� hi��n bi��u tượng (anh 06/11 chiều: "vẫn sẽ hiện chứ không phải chặn")
}
// Trợ Thủ theo sau / ���nh c�ng mục ti�u (��ang tự đánhh): người ��ang theo (doi.theo.ten, "" = ����i trư��ng) c�ng b�i -> { theo: 1, x, y }; ����i
// trư��ng ��ang ���nh -> + tx, ty (ch�� con ����i trư��ng ��ang nhắm ��� m��c nh��p của người ���) + uid (m� con ��� �� b�i qu�i chung / Vượt Ải ��� anh 02/11:
// World ���nh ���ng con ���); b�i qu�i ri�ng: World ���nh con gần ch�� ��� nhất
function theoCua(w) {
  const D = hero && hero.auto && hero.auto.doi;
  if (!D || !w.auto || !(D.theo.on || D.cungMuc) || (w.pk && w.pk())) return null; // thẻ PK: kh�ng theo ����i (anh 06/11)
  const truong = doiTt && doiTt.truong !== hero.name ? doiTt.truong : null;
  const o = D.theo.on ? w.others.get(D.theo.ten || truong || "") : null, L = D.cungMuc && truong ? w.others.get(truong) : null;
  if (!o && !L) return null;
  const b = L && L.buf[L.buf.length - 1], muc = !!b && b.fight && b.tx != null;
  return { ...(o ? { theo: 1, x: o.x, y: o.y } : { x: L.x, y: L.y }), ...(L ? { cung: 1 } : {}), ...(muc ? { tx: b.tx, ty: b.ty, ...(b.uid ? { uid: b.uid } : {}) } : {}) };
}
// ���� s�ng (thanh trượt T�y chọn): 50 = g��c
function applyBright() { cv.style.filter = P.settings.bright === 50 ? "" : `brightness(${(0.5 + P.settings.bright / 100).toFixed(2)})`; }
// c�ng cụ thử (src/game/devtool.js) ��� m�y chạy m�y chủ (localhost) hoặc t�i khoản quản tr�� ����ng nhập �� m�y n�o cũng ��ược (anh mu��n 26/10:
// v�o bằng m�y kh�c qua Internet vẫn thử ��ược). Ghi cấp / tiền / ���� l�n m�y chủ: m�y chủ ch�� nhận từ t�i khoản quản tr�� (/api/quan-tri/nv)
const devOn = () => DEV_ON || !!(Net.me && Net.me.admin);
const dev = new DevTool({
  P, world: () => world, hero: () => hero, save: devSave, gotoZone, zones: mainZones, snapCam, msg: (t) => P.hud.msg(t),
  applyLooks: () => world && world.applyLooks(),
  // ����i ph�i thử v� c�ng: danh s�ch chi�u ��ang hi��n + l�m m��i / m�� bảng V� c�ng (cửa s�� dựng khi v�o game)
  skillList: () => (GW ? GW._skillList(hero) : []), refreshWin: () => GW && GW.refresh(true), openSkills: () => GW && (P.win.get("skills").show(), GW.refresh(true)),
  // ủy th�c (thẻ Ủy th�c): b = { gio, bai, boCap } -> m�y chủ c�y thay ngay (bảng t��ng kết như l�c v�o lại game); { xem: 1 } = trạng th�i
  uyThac: (b) => Net.devUyThac(hero.slot | 0, b).then((j) => { applyServer(j); if (j.uyThac) baoUyThac(j.uyThac); else if (!b.xem) P.hud.msg("Không ủy thác được (bãi không còn / chưa đủ cấp / hết giờ trong ngày)"); return j.trangThai; }),
  farmZones: () => P.maps.zones.filter((z) => FARM_KINDS.has(z.kind) && !z.chiThuyen),
  // thẻ Phong L��ng Đ�� / D� Tẩu (anh 27/10): hd "pld" | "dt" -> m�y chủ (t�i khoản quản tr��) r��i xử l� như h��i thoại NPC; trả trạng th�i (dev)
  hoatDong: (hd, b) => Net.devHoatDong(hero.slot | 0, { hd, ...b }).then((j) => (hd === "dt" ? xuLyDaTau(j) : hd === "st" ? xuLySatThu(j) : hd === "va" ? xuLyVa(j) : hd === "vd" ? (ViemDe.xuLy(j), j)
    : hd === "onl" || hd === "pd" ? (applyServer(j), (j.tin || []).forEach((t) => P.hud.msg(t.replace(/<color=?\w*>/g, ""))), j) : xuLyPld(j)).dev),
  pldLich: () => pldLich, laThuyen: () => !!world && laThuyen(world.zone), vaSong: () => (world && laAi(world.zone) ? world.mobs.filter((m) => m.va && m.alive).length : null),
  // thẻ Boss TG (boss thế gi��i m�u chung ��� anh 31/10): gọi / hủy (t�i khoản quản tr��), ch�� m�nh ��ứng (b�i + tọa ���� bản ���� nhỏ), danh s�ch boss
  bossTg: (b) => Net.call("POST", "boss-tg", b).then((j) => { if (j && "b" in j) BossTG.capNhat(j.b); return j; }),
  viTri: () => { const p = world.player, c = P.hud.mmMap && P.hud.mmMap.toClient ? P.hud.mmMap.toClient(p.x, p.y) : [0, 0]; return { bai: world.zone.id, x: Math.round(p.x), y: Math.round(p.y), X: c[0], Y: c[1] }; },
  bossDs: () => (P.bossTg && P.bossTg.ds ? P.bossTg.ds.map((b) => [b.tpl, b.ten]) : []), bossTt: () => BossTG.b,
  // S��n Nh�m B�o Ph� (anh 03/11 ��� may-chu/san-nhim.js): m�� / hủy ��ợt (t�i khoản quản tr��); nhimQuanh(n) = n ch�� ��i ��ược quanh m�nh [[b�i, x, y]]
  sanNhim: (b) => Net.call("POST", "san-nhim", b).then((j) => { if (j && "s" in j) SanNhim.capNhat(j.s); return j; }), nhimTt: () => SanNhim.s,
  // Phong Hỏa Li�n Th�nh (anh 04/11 ��� may-chu/phong-hoa.js): m�� / kết th�c / hủy trận (t�i khoản quản tr��); l��ch trận
  // T��ng Kim b�i thử (anh 05/11): m�� ph�ng �� b�i ��ang ��ứng ��� doanh T��ng / Kim c�ch ch�� m�nh 700 ��i��m sang tr�i / phải (� ��i ��ược gần nhất)
  tongKim: (b) => Net.tongKimQt(b), tkTt: () => TongKim.tomTat(),
  tkVao: () => tongKimNpc({ viec: "mo" }, { name: "Mộ binh quan" }), // trận thật: h��i thoại M�� binh quan �� bất kỳ ���u (thử b�o danh / v�o lại)
  tkMo: (o) => {
    const w = world; if (!w) return Promise.reject(new Error("Chưa vào game"));
    const trai = TongKim.chonDoanh(w); // 2 b�n ch�� m�nh ��ứng, trong bản ����, c�ch nhau ��ủ xa (tongkim.js)
    if (!trai) return Promise.reject(new Error("Bãi này không đủ chỗ đặt 2 doanh trại — sang bãi rộng hơn"));
    return Net.tongKimQt({ viec: "mo", bai: w.zone.id, trai, ...o });
  },
  phongHoa: (b) => Net.phongHoaQt(b).then((j) => { if (j && j.s) PhongHoa.lich = j.s; return j; }), phTt: () => (PhongHoa.p && PhongHoa.p.u ? PhongHoa.p : PhongHoa.lich), phVao: () => phVao(),
  nhimQuanh: (n) => { const p = world.player, L = []; for (let i = 0; i < n; i++) { const c = world.spotNear(p.x, p.y, 160, 380); if (c) L.push([world.zone.id, Math.round(c[0]), Math.round(c[1])]); } return L; },
});
// bảng quản tr�� (src/game/quantri.js ��� anh 28/10): t�i khoản quản tr��, ph�m F10 ��� người chơi, kh�a / ���, gửi qu�, th�ng b�o, nhật k�
const qt = new QuanTri({
  me: () => Net.me, msg: (t) => P.hud.msg(t),
  hoi: (html, ok, huy) => (GW ? GW.hoi(html, ok, huy) : Promise.resolve(false)),
  factions: () => P.factions || [],
  facName: (fac, series) => (fac == null ? `Vô Môn Phái (${["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"][series | 0]})` : (P.factions.find((x) => x.id === fac) || {}).n || String(fac)),
  soiDo: (nv) => GW && GW.soiDo(nv),
  // nhật k�: trỏ t�n m�n -> � xem m�n (quantri.js monChu) như m�n trong t�i của nh�n vật kh�ng mặc g� ��� kh�ng hi��n � so v��i ���� quản tr�� ��ang mặc
  tipMon: (it, e) => GW && hero && GW._showTip(it, e, undefined, undefined, undefined, { ...hero, equip: {}, ten: "nhật ký", o: -1 }), anTip: () => GW && GW._hideTip(),
});
// ---------- ph�m tắt: bảng của client (ui\autoexec.lua -> hud.json hotkeys; src/game/hotkeys.js) ----------
// Game th�m (client kh�ng c�): Space tự đánhh, Ctrl+M tắt tiếng; m�y dev: ` c�ng cụ thử (client gắn ` cho Chiến b�o ��� game chưa c�).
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
// F1 / Esc ��� Gi�p ��ỡ (anh 29/10 "bấm v�o kh� r��i, thiết kế lại cho th�n thi��n"): khung H�� TRỢ của client (windows.js openGiupDo, n��i dung
// src/game/giupdo.js) ��� bản trư��c in 4 d�ng ph�m tắt v�o khung chat
function showHelp() { if (GW) GW.openGiupDo(); }
// tin cập nhật (assets/data/tin-cap-nhat.json ��� Esc ��� Tin cập nhật, anh 29/10): id tin m��i nhất ��� xem lưu theo nh�n vật (hero.auto.tinXem ��� save)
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
    if (n === "map") return P.hud._mmButton("SwitchBtn"); // client: bản ���� l��n ��� game c� bản ���� nhỏ ph�ng ��2
    if (n === "FullScreen") return toggleFullscreen();
    if (OPEN_BTN[n]) return GW.toggle(OPEN_BTN[n]);
    todoMsg(key, `${key}: ${OPEN_VI[n] || n} — chưa có`);
  },
  toggle(n, key) {
    if (SWITCH_BTN[n]) return $(`#jxhud [data-k="${SWITCH_BTN[n]}"]`).click(); // như bấm n�t thanh dư��i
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
  skill() {}, // ShortcutSkill (Q W E���): anh bỏ 25/10 ��� chi�u ��ặt v�o thanh d�ng nhanh 1���9
  useItem: (i) => quickUse(i, false, true),
  phrase(i) { const t = (P.hud.M.phrases || [])[i]; if (t) P.hud.chat(P.hud.channel, hero.name, t, true); },
  // s�� kh�a: ��i 1 ��oạn theo hư��ng (client MoveTo: 8 hư��ng, 0 = xu��ng, theo chiều kim ����ng h�� như src/dir.js)
  move(d) { const p = world.player, a = (d * Math.PI) / 4, R = 160; world.clickGround(p.x - Math.sin(a) * R, p.y + (Math.cos(a) * R) / 2); },
  turn(s) { const p = world.player; if (p.act === "stand" || p.act === "sit") p.dir = (p.dir + s + 8) % 8; },
  zoom(s) { const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + s)); setSceneZoom(ZOOMS[i]); },
  exit: () => leaveGame(),
  // client chụp cả m�n h�nh; game lưu cảnh (canvas) ��� giao di��n l� l��p trang web ri�ng, kh�ng nằm trong ảnh
  screenshot() {
    const d = new Date(), z = (n) => String(n).padStart(2, "0"), name = `VLIdle_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`;
    cv.toBlob((b) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); P.hud.msg("Chụp cảnh: " + name); });
  },
  todo: (t) => todoMsg(t, t),
};
function toggleAuto() { world.auto = !world.auto; if (world.auto) { world.neo = [world.player.x, world.player.y]; world.tamDung = false; } P.hud.setAuto(world.auto); P.hud.msg("Tự đánh: " + (world.auto ? "Bật" : "Tắt")); P.audio.ui("click"); }
// tắt / bật tiếng ��� nh�� �� m�y (P.settings.muted ��� anh 30/10 lần 2 "nh�� kĩ c�i ��ặt game như tắt tiếng, lần sau v�o phải giữ nguy�n"; bản trư��c
// v�o lại l� c� tiếng)
function toggleSound() { const m = !P.audio.muted; P.audio.setMuted(m); P.settings.muted = m; saveSettings(); P.hud.msg("Âm thanh: " + (m ? "Tắt" : "Bật")); }
addEventListener("keydown", (e) => {
  if (LOADING.on) { e.preventDefault(); return; } // ��ang chuy��n bản ����: chặn ph�m (m�n chờ ��� chặn chu��t)
  if (!world || !keys || document.activeElement.matches("input, select, .jx-display *")) return;
  const plain = !e.ctrlKey && !e.altKey && !e.shiftKey;
  if (e.code === "Space" && plain) { e.preventDefault(); return toggleAuto(); }
  if (e.code === "KeyM" && e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); return toggleSound(); }
  if (e.code === "Backquote" && plain && devOn()) { e.preventDefault(); return dev.toggle(); }
  if (e.code === "F10" && plain && Net.me && Net.me.admin) { e.preventDefault(); return qt.toggle(); } // bảng quản tr�� (F9 = PK như client)
  if (e.code === "KeyK" && plain && TT) { e.preventDefault(); return TT.toggle(); } // Trợ Thủ (game th�m ��� ph�m K client ���� tr��ng)
  if (e.code === "Escape" && plain && GW) { e.preventDefault(); return GW.esc(); } // client Open([[system]]): ���ng cửa s�� tr�n c�ng, kh�ng c�n th� bảng h�� th��ng
  if (e.code === "PrintScreen") return; // Windows chỉ gửi keyup cho PrintScreen
  keys.handle(e);
});
addEventListener("keyup", (e) => { if (world && e.code === "PrintScreen" && document.activeElement.tagName !== "INPUT") keyAct.screenshot(); });

// ---------- khung nh�n ----------
let vw = 0, vh = 0, dpr = 1, sceneLeft = 0, sceneTop = 0;
// t�� l�� vẽ rs (anh 06/11 T��ng Kim "20 bot, 40 bot fps vẫn tụt" ��� m�y Intel UHD 770: game ch�� t��n ~10 ms / khung m� m��i khung 30���60 ms, tr�nh duy��t ch�� cho
// 23 lần / gi�y -> card ���� họa t� kh�ng k��p ~1,7 tri��u ��i��m ảnh ��ầy nh� trại, bot, hi��u ứng): �� trận T��ng Kim, FPS < RS_THAP su��t 2 gi�y m� logic + vẽ
// chưa t��i nửa thời gian khung th� canvas vẽ nhỏ lại từng nấc RS_NAC (t��i RS_MIN ��� CSS ph�ng ra ��ủ m�n, hơi mờ); ra khỏi trận về 1 (rsTick trong fpsTick)
// Anh 06/11 lần 2 ("dao ����ng 20���80, kh�ng ��n ����nh, hay b�� nh�y ��en m�n h�nh"): ����i cỡ canvas x�a trắng n� ngay sau khung vừa vẽ -> 1 khung ��en; n�ng lại
// n�t khi FPS l�n r��i tụt lại -> l�n xu��ng li�n tục. Nay: ����i cỡ ��ầu khung kế, ngay trư��c l�c vẽ (rsCho); trong trận ch�� HẠ n�t (FPS < RS_THAP su��t
// 3 gi�y), kh�ng tự n�ng lại giữa trận ��� ra khỏi trận m��i về 1
// Anh 06/11 lần 3 ("vẫn b�� giảm v� h�nh ảnh b�� mờ nữa"): hạ n�t kh�ng cứu ��ược FPS (game ch�� t��n ~9 ms / khung, tr�nh duy��t vẫn ch�� cho 18 lần / gi�y ��� chậm
// ngo�i game) m� lại mờ -> TẮT (RS_MIN = 1: kh�ng bao giờ hạ); giữ m� ���� bật lại nếu cần
const RS_NAC = 0.15, RS_MIN = 1, RS_THAP = 30;
let rs = 1, rsXau = 0, rsCho = null;
function resize() {
  dpr = Math.min(dprToiDa(), window.devicePixelRatio || 1); vw = innerWidth; vh = innerHeight;   // M5: đồ họa thấp -> DPR 1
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
  const tk = !!(world && TongKim.laTo()), han = khungNenNay() || (DT && DT.on && DT.khung && DT.khung <= RS_THAP); // game tự h�m khung (cửa s�� nền / ��i��n thoại): kh�ng t�nh
  let moi = rs;
  if (!tk) { moi = 1; rsXau = 0; }
  else if (!han && f < RS_THAP && jsMs < 500 / f) { if (++rsXau >= 6) { rsXau = 0; moi = Math.max(RS_MIN, Math.round((rs - RS_NAC) * 100) / 100); } }
  else rsXau = 0;
  if (moi !== rs) rsCho = moi; // ����i ��ầu khung kế (loop ��� ngay trư��c l�c vẽ, kh�ng l�� khung ��en)
}
addEventListener("resize", resize); resize();
// khung nh�n theo px bản ����: ph�ng cảnh (ph�m + / -) th� khung nhỏ lại. Kh�a theo nh�n vật như client, t�nh từ v�� tr� ��� l�m tr�n
// v� l�m tr�n t��i ��i��m ảnh (người / qu�i / � nền cũng vẽ �� ��i��m tr�n) ��� trư��c l� camera ��u��i dần (10 % m��i khung): dừng lại th� bản
// ���� c�n tr�i ~1 s v� nh�ch từng ��i��m thưa dần (anh thấy kh� ch��u 23/10)
function camTarget() {
  const p = world.player, m = world.map, W = vw / zoom, H = vh / zoom, px = Math.round(p.x), py = Math.round(p.y);
  const cx = m.w <= W ? (m.w - W) / 2 : Math.max(0, Math.min(m.w - W, px - W / 2));
  const cy = m.h <= H ? (m.h - H) / 2 : Math.max(0, Math.min(m.h - H, py - H * (DT ? DT.neoY() : 0.55))); // ��i��n thoại dọc: giữa phần cảnh c�n thấy
  return [Math.round(cx), Math.round(cy)];
}
function snapCam() { [cam.x, cam.y] = camTarget(); }

// chu��t tr�n cảnh theo bảng client: LButton Mouse_Action (��i / ���nh), RButton + Shift+L/R Mouse_Force (���nh qu�i dư��i chu��t ��� v� c�ng
// tay phải / tr�i l�m �� M3); Ctrl + chu��t phải Mouse_Menu = menu người chơi (giao d��ch, t�� ����i ��� anh 30/10); Ctrl + chu��t tr�i / Alt + chu��t (mật
// ���m, ����ng h�nh, bi��u cảm) -> b�o chưa c�
const scenePoint = (e) => [e.clientX - sceneLeft, e.clientY - sceneTop];
const mouseAt = (e) => { const [x, y] = scenePoint(e); return [x / zoom + cam.x, y / zoom + cam.y]; };
cv.addEventListener("pointerdown", (e) => { mouseC = scenePoint(e); mouseAct(e); });
// ��i��n thoại: chạm v�o người chơi kh�c ��� giữ CHAM_GIU m� kh�ng x� d��ch = menu người chơi; nhả s��m = chạm thường (chạy t��i ch�� ���), k�o ��i = giữ chạy
// theo ng�n như chạm ��ất
const CHAM_GIU = 450;
let chamNguoi = null;
function mouseAct(e) {
  if (!world || (e.button !== 0 && e.button !== 2)) return;
  const name = (e.ctrlKey ? "Ctrl+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey ? "Shift+" : "") + (e.button ? "RButton" : "LButton");
  const cmd = (keys && keys.cmdOf(name)) || (e.button ? "" : "Mouse_Action()");
  // ��ang cầm m�n tr�n tay, bấm ra ngo�i cửa s�� = vứt xu��ng ��ất (��i��n thoại dọc / ��ang giao d��ch: m�n về ch�� cũ ��� chạm nhầm cảnh kh�ng mất m�n)
  if (GW && GW.holding && e.button === 0) return (DT && DT.on) || GW.gdMo ? GW.drop() : throwHeld();
  // ��i��n thoại dọc: chạm NPC = chạm ��ất ��� n�i chuy��n bằng n�t N�i chuy��n (dienthoai.js ��� anh 30/10 "bỏ chạm l� ����i thoại tr�n mobile, d�� loạn");
  // chạm vật tr�n ��ất cũng = chạm ��ất ��� nhặt bằng n�t Nhặt (anh 30/10 "��ang bấm v�o l� n� nhặt, nhặt nhầm"). Ch�� v��i ng�n tay: chu��t (m�y t�nh
  // k�o cửa s�� hẹp ��� giao di��n ��i��n thoại) bấm NPC / vật như giao di��n m�y t�nh
  const chamDt = DT && DT.on && e.pointerType === "touch";
  const [x, y] = mouseAt(e), n = chamDt ? null : world.npcAt(x, y), m = n ? null : world.mobAt(x, y), d = n || m || chamDt ? null : world.dropAt(x, y);
  // chạm giữ người chơi / bot T��ng Kim -> menu người chơi (anh 06/11: bot xem ��ược như người); bot phe kia l� "qu�i" (m): chạm nhanh vẫn ���nh (chamNguoiXong)
  const tay = DT && DT.on && e.pointerType === "touch" && e.button === 0 && !d && /^Mouse_Action/.test(cmd);
  const o = tay ? (!m ? world.otherAt(x, y) || world.botAt(x, y) : m.tkb && !m.tkq ? m : null) : null; // qu�n NPC T��ng Kim (tkq): chạm = ���nh như qu�i
  if (o) {
    if (chamNguoi) clearTimeout(chamNguoi.t);
    // bot phe kia (qu�i ��� m): ���nh ngay l�c chạm như chạm qu�i (so�t 06/11: trư��c chờ nhả tay m��i ���nh, chậm 1 nh��p l�c PK); giữ vẫn ra menu, k�o = chạy theo ng�n
    // (x�t o chứ kh�ng ch�� m: botAt bắt cả phần tr�n người / tr�n ngựa cao hơn � qu�i mobAt ��� so�t lần 2 06/11)
    const danh = !!(o.tkb && o.alive && world.mobs.includes(o)); if (danh) world.clickMob(o);
    const c = (chamNguoi = { id: e.pointerId, o, cx: e.clientX, cy: e.clientY, x, y, danh });
    c.t = setTimeout(() => { if (chamNguoi !== c) return; chamNguoi = null; if (navigator.vibrate) navigator.vibrate(12); menuNguoi(o, c.cx, c.cy); }, CHAM_GIU);
    return;
  }
  // chợ trời: bấm người ��ang ng��i b�y b�n (bảng hi��u tr�n ��ầu ��� sapTick) = xem sạp như client (con trỏ �����������)
  const sapO = /^Mouse_Action/.test(cmd) && !n && !m && !d && !chamDt && world.bangHieu && world.bangHieu.size ? world.otherAt(x, y) : null, sapK = sapO && world.bangHieu.has(sapO.name) && sapCuaTen(sapO.name);
  if (sapK) return GW.cho.xemSap(sapK.k);
  if (/^Mouse_Action/.test(cmd)) { if (n) world.clickNpc(n); else if (m) world.clickMob(m); else if (d) world.clickDrop(d); else { world.clickGround(x, y); world.clickFx = { x, y, at: world.time }; holdStart(e); } }
  else if (/^Mouse_Force1/.test(cmd)) { if (!world.useRight(m, x, y) && m) world.clickMob(m); } // chi�u tay phải (b�a: l�n m�nh; ���nh: qu�i dư��i chu��t / ��i��m)
  else if (/^Mouse_Force0/.test(cmd)) world.useLeft(m, x, y); // Shift + chu��t tr�i: chi�u tay tr�i v�o qu�i dư��i chu��t / khoảng kh�ng ch�� trỏ
  else if (/^Mouse_Force/.test(cmd)) { if (m) world.clickMob(m); }
  else if (/^Mouse_Menu/.test(cmd)) { const k = world.otherAt(x, y) || world.botAt(x, y); if (k) menuNguoi(k, e.clientX, e.clientY); } // + bot Tống Kim (anh 06/11)
  else if (cmd) todoMsg(name, `${name}: ${{ Mouse_Say: "mật đàm", Mouse_PartnerAction: "đồng hành", Mouse_Emote_Menu: "biểu cảm" }[cmd.replace(/\(.*$/, "")] || cmd} — chưa có`);
}
// chạm người chơi: nhả trư��c CHAM_GIU = chạm ��ất ch�� ���; k�o ng�n ��i = giữ chạy theo ng�n
function chamNguoiXong(e, keo) {
  const c = chamNguoi; if (!c || e.pointerId !== c.id) return false;
  if (keo && Math.hypot(e.clientX - c.cx, e.clientY - c.cy) <= 10) return true;
  clearTimeout(c.t); chamNguoi = null;
  if (e.type === "pointercancel") return true;
  if (c.danh && !keo) return true; // ��� ���nh l�c chạm (bot ��� chết trư��c l�c nhả tay th� th�i, kh�ng chạy t��i ch�� chạm ��� so�t lần 2 06/11)
  if (c.o.tkb && c.o.alive && world.mobs.includes(c.o) && !keo) { world.clickMob(c.o); return true; } // bot phe kia: chạm nhanh = ���nh như qu�i
  world.clickGround(c.x, c.y); world.clickFx = { x: c.x, y: c.y, at: world.time };
  if (keo) holdStart({ button: 0, pointerId: c.id, clientX: e.clientX, clientY: e.clientY });
  return true;
}
cv.addEventListener("contextmenu", (e) => e.preventDefault());
// GIỮ chu��t tr�i tr�n ��ất (anh 26/10, duy��t 27/10): nh�n vật cứ chạy theo con trỏ, kh�ng phải bấm từng lần; con trỏ ��ứng y�n �� m�p m�n
// h�nh th� cảnh tr�i theo người n�n vẫn chạy tiếp hư��ng ���. M��i HOLD_T gi�y ��ặt lại ��i��m ��ến theo ch�� con trỏ. Đang tự đánhh: l�c giữ ch��
// chạy, kh�ng nhắm qu�i / nhặt ���� / d�ng b�a (World.holdMove); thả chu��t l� ��ứng lại ���nh tiếp quanh ch�� m��i (neo tự đánhh dời theo).
// Đang giữ vẫn bấm ��ược chu��t phải (anh 26/10 ��� vd giữ chạy r��i bấm Đoạn H��n Th�ch): tr�nh duy��t kh�ng b�o pointerdown cho n�t bấm th�m
// khi n�t kh�c ��ang giữ m� b�o pointermove c� button 2 -> mouseAct như bấm thường; trong l�c chi�u ��� chạy t��i / ra ���n / lư��t th� tạm
// kh�ng ��ặt lại ��i��m ��ến (bản ��ầu 0,15 gi�y sau ��� ��� mất mục ti�u), xong chi�u lại chạy theo con trỏ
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
  if (!hold || now - hold.at < HOLD_T * 1000 || hold.thang) return; // thang: cần ��ang chạy thẳng (joyMove)
  hold.at = now; world.holdMove = true; // (����i b�i giữa l�c giữ: World m��i)
  const p = world.player; if (p.hp <= 0 || p.dash || p.sit || (p.once && p.target && p.target.alive) || p.cast || p.queueSelf) return;
  const x = hold.cx / zoom + cam.x, y = hold.cy / zoom + cam.y;
  if (ldist(p.x, p.y, x, y) < HOLD_MIN) return; // con trỏ ngay tr�n người: ��ứng
  if (p.goal && ldist(p.goal[0], p.goal[1], x, y) < 6 && p.path && p.path.length) return;
  world.clickGround(x, y);
}
// cần ��iều khi��n của giao di��n ��i��n thoại dọc (dienthoai.js ��� anh 29/10 "joystick ���� di chuy��n bằng c�ch k�o"): giữ cần như giữ chu��t tr�i tr�n ��ất,
// ch�� ��ến c�ch nh�n vật JOY_R ��i��m m�n h�nh theo hư��ng cần (d = [x, y] d�i 1; dienthoai.js gọi m��i khung l�c ��ang giữ); null = nhả như nhả chu��t,
// ��ứng lại ngay (kh�ng chạy n��t t��i ch�� ��ến cu��i)
// Mượt (anh 31/10 "ch��nh thao t�c cho mượt"): m��i khung, ��oạn thẳng JOY_DI trư��c mặt theo hư��ng cần ��i ��ược th� chạy thẳng t��i ��� (kh�ng t�m ��ường
// theo � ��� khỏi gấp kh�c, ����i hư��ng tức th�); vư��ng th� thử l��ch �30� / �60� (trượt dọc tường); b� cả th� holdTick t�m ��ường như cũ.
// Anh 01/11 ("joystick k�o ��i rất khựng, di chuy��n v� linh hoạt rất k�m"): �� b�i nhiều c�y / ��� ��oạn 150 thẳng hay vư��ng -> rơi xu��ng t�m ��ường
// theo � m��i 0,15 gi�y (giật, ��ường v�ng). Nay thử th�m g�c l��ch �15� ��� �90� v� ��oạn ngắn hơn (JOY_DOAN) trư��c khi t�m ��ường
const JOY_R = 120, JOY_DI = 150, JOY_DOAN = [1, 0.6, 0.3], JOY_GOC = [0, 0.26, -0.26, 0.52, -0.52, 0.79, -0.79, 1.05, -1.05, 1.31, -1.31, 1.57, -1.57];
function joyMove(d) {
  if (!world) return;
  if (!d) { if (hold && hold.id === "joy") { holdEnd(); const p = world.player; p.goal = null; p.path = null; } return; }
  if (!hold || hold.id !== "joy") { holdEnd(); hold = { id: "joy", at: 0 }; world.holdMove = true; }
  const p = world.player, M = world.map;
  hold.cx = (p.x - cam.x) * zoom + d[0] * JOY_R; hold.cy = (p.y - cam.y) * zoom + d[1] * JOY_R; hold.thang = false;
  // cần ��ược ưu ti�n hơn chi�u (anh 31/10 lần 2 "��ang k�o chi�u m� k�o thanh di chuy��n th� nh�n vật ưu ti�n di chuy��n"): bỏ ���n ��ang chờ ��� chi�u
  // nhắm 1 con (once: chạy t��i con ��� r��i ra), chi�u v�o khoảng kh�ng chờ vung xong (queueAt); ��ang vung / ra chi�u d�� th� xong m��i chạy
  p.once = null; p.queueAt = null;
  // anh 04/11 lượt 25 ("���nh boss, k�o joystick n� k ��i, phải bấm v� ��� ra ch�� kh�c th� nh�n vật m��i di chuy��n"): bỏ mục ti�u / ���� / NPC ��ang t��i cả
  // l�c ��ang vung / ra chi�u d�� (như chạm ��ất ��� World.clickGround; chi�u d�� vẫn ra v�o con ��� nhắm ��� p.cast.target). Trư��c ch�� bỏ khi ��i thẳng ��ược, m�
  // ��ang ra chi�u th� tho�t s��m -> tự đánhh ra chi�u kế liền v�o boss (p.target c�n), cần kh�ng bao giờ chạy
  if (p.hp > 0) { p.talkTo = null; p.target = null; p.loot = null; }
  if (p.hp <= 0 || p.dash || p.sit || p.cast || p.queueSelf) return;
  for (const f of JOY_DOAN) for (const a of JOY_GOC) {
    if (f < 1 && Math.abs(a) > 1.06) continue; // ��oạn ngắn: ch�� l��ch t��i 60� (l��ch 75���90� ch�� khi ��oạn d�i ��� trượt dọc tường)
    const c = Math.cos(a), s = Math.sin(a), ux = d[0] * c - d[1] * s, uy = d[0] * s + d[1] * c, k = (JOY_DI * f) / (Math.hypot(ux, 2 * uy) || 1), x = p.x + ux * k, y = p.y + uy * k;
    if (M.walkable(x, y) && M.clear(p.x, p.y, x, y)) { p.talkTo = null; p.target = null; p.loot = null; p.goal = [x, y]; p.path = [[x, y]]; p.manual = true; hold.thang = true; return; }
  }
}
cv.addEventListener("pointerup", (e) => { if (chamNguoiXong(e)) return; if (hold && e.pointerId === hold.id) holdEnd(); });
cv.addEventListener("pointercancel", (e) => { if (chamNguoiXong(e)) return; if (hold && e.pointerId === hold.id) holdEnd(); });
cv.addEventListener("lostpointercapture", (e) => { if (hold && e.pointerId === hold.id) holdEnd(); });
addEventListener("blur", holdEnd);
// con trỏ: tr�n NPC -> n�i chuy��n (CursorList 2), tr�n qu�i -> tấn c�ng (1), tr�n ���� / tiền nằm ��ất -> nhặt ���� (3 ���������), c�n lại thường (0)
let curMob = null, mouseC = null; // mouseC: ch�� con trỏ tr�n cảnh lần cu��i (tọa ���� m�n h�nh) ��� ph�m � d�ng nhanh ra chi�u theo ���
cv.addEventListener("pointermove", (e) => {
  mouseC = scenePoint(e);
  if (!world) return;
  if (chamNguoi && chamNguoiXong(e, true)) return;
  if (hold && e.pointerId === hold.id) {
    [hold.cx, hold.cy] = mouseC;
    if (e.button === 2 && e.buttons & 2) mouseAct(e); // bấm th�m chu��t phải l�c ��ang giữ chu��t tr�i
    if (!(e.buttons & 1)) holdEnd(); // nhả chu��t tr�i m� chu��t phải c�n giữ: pointerup ch�� t��i khi nhả hết n�t
  }
  const [x, y] = mouseAt(e), nn = world.npcAt(x, y), on = nn ? (nn.obj ? 8 : 2) : world.mobAt(x, y) ? 1 : world.dropAt(x, y) ? 3 : 0; // vật bản ����: con trỏ ���obj
  if (on !== curMob) { curMob = on; cv.style.setProperty("--jxcur", P.hud.cursorCss(on)); }
});

// ---------- v�ng lặp ----------
// Logic chạy theo thời gian THẬT, chia bư��c STEP gi�y ��� kh�ng phụ thu��c t��c ���� vẽ. Trang hi��n: requestAnimationFrame vừa chạy
// logic vừa vẽ. Trang ẩn / thu nhỏ: tr�nh duy��t ngừng requestAnimationFrame -> ����ng h�� dự ph�ng chạy logic (tr�nh duy��t cho
// ~1 lần / gi�y, ẩn l�u > 5 ph�t th� ~1 lần / ph�t), m��i lần b� ��ủ thời gian ��� tr�i, t��i ��a CATCHUP gi�y. Tr�nh duy��t cho trang
// ngủ hẳn (tiết ki��m pin / b�� nh��, m�y ngủ���) qu� vangGiay (90 gi�y ��� m�y chủ kh�ng nhận nh��p): m�y chủ ��� ủy th�c thay khoảng ���
// (may-chu/do.js) n�n kh�ng tua lại nữa ��� bản trư��c tua th�m t��i 120 gi�y, t�nh 2 lần (27/10).
const STEP = 1 / 30, CATCHUP = 120;
let simAt = 0, rafAt = 0;
function simulate(now) {
  if (!simAt) simAt = now;
  const gap = (now - simAt) / 1000, vang = (luat().uyThac || {}).vangGiay || 90;
  let el = (gap > vang ? 0 : Math.min(CATCHUP, gap)) * P.dev.speed; // t��c ���� game: c�ng cụ thử
  simAt = now;
  if(travelBusy||travelQueue?.pending)return;
  // b� qu�ng d�i (tab ngủ, ��i��n thoại tắt m�n h�nh ��� anh 01/11 "nh�n vật tự chết"): tự u��ng thu��c giữa chừng m��i 0,25 gi�y như l�c ��ang chơi ���
  // trư��c ch�� u��ng 1 lần sau khi ��� b� xong cả qu�ng
  let uong = 0;
  while (el > 1e-6) { const d = Math.min(STEP, el); world.update(d); el -= d; if (hudMounted && (uong += d) >= 0.25) { uong = 0; autoDrink(); } }
}
let looping = false, veLuc = 0;
// cửa s�� kh�ng ��ang d�ng (anh 03/11 "treo c� 1 con tụt fps ��� ph�ng to l�n con kh�c cũng tụt" ��� ��o: 1 khung ch�� ~2,5 ms �� 1887 �� 994, 75 qu�i;
// tụt v� nhiều cửa s�� game tr�n 1 m�y c�ng vẽ hết t��c ����, Edge / Windows h�m cửa s�� treo): mất focus th� vẽ t��i ��a khungNen khung / gi�y
// (Trợ Thủ ��� Kh�c, nh�� �� m�y n�y; 0 = như cửa s�� ��ang dòng) ��� trận ��ấu vẫn theo thời gian thật (simulate b�), ch�� b��t vẽ ���� nhường m�y
const KHUNG_NEN = [20, 10, 0];
let khungNen = 20, coFocus = document.hasFocus();
try { const v = localStorage.getItem("vl_khungNen"); if (v != null && KHUNG_NEN.includes(+v)) khungNen = +v; } catch {}
addEventListener("focus", () => { coFocus = true; });
addEventListener("blur", () => { coFocus = false; });
function datKhungNen(v) { if (!KHUNG_NEN.includes(v)) return; khungNen = v; try { localStorage.setItem("vl_khungNen", String(v)); } catch {} }
// gi��i hạn l�c n�y (0 = kh�ng): ��i��n thoại thật (DT kh�ng phải cửa s�� m�y t�nh hẹp) ch�� 1 trang ��� kh�ng h�m theo focus
const khungNenNay = () => (!coFocus && khungNen && !(DT && DT.on && !DT.mt) ? khungNen : 0);
// s�� lần tr�nh duy��t gọi vẽ m��i gi�y, ��ếm trư��c khi gi��i hạn khung (anh 31/10: "bật 144 Hz m� game ch�� 60���61" ��� Trợ Thủ ��� Kh�c hi��n "m�y cho t��i ��a":
// ~60 l� tr�nh duy��t / m�y giữ, kh�ng phải game); trang ẩn l�u r��i hi��n lại th� ��ếm lại từ ��ầu
let rafDem = 0, rafMoc = 0, rafHz = 0;
function loop(now) {
  if (!world) { looping = false; return; }
  rafDem++;
  if (now - rafMoc >= 1000) { if (now - rafMoc < 2000) rafHz = Math.round((rafDem * 1000) / (now - rafMoc)); rafDem = 0; rafMoc = now; }
  // ��i��n thoại: vẽ t��i ��a DT.khung khung / gi�y (anh 30/10 lần 2: "black shark hao pin, n�ng m�y" ��� m�n 90���144 Hz th� tr�nh duy��t gọi vẽ bấy nhi�u
  // lần m��i gi�y; mặc ����nh 60, Trợ Thủ ��� Kh�c chọn 30 / kh�ng gi��i hạn ��� DT.khung 0). Trận ��ấu vẫn theo thời gian thật (simulate b� phần ��� tr�i)
  const kDt = DT && DT.on && DT.khung ? DT.khung : 0, kNen = khungNenNay(), kh = kNen && (!kDt || kNen < kDt) ? kNen : kDt; // + cửa s�� kh�ng d�ng
  if (kh && now - veLuc < 1000 / kh - 3) { requestAnimationFrame(loop); return; }
  veLuc = now;
  rafAt = now;
  holdTick(now);
  const tL = performance.now();
  simulate(now);
  fps.logic += performance.now() - tL; // logic (n�o bot, qu�n, ��ạn���) ��� d�ng FPS (anh 06/11 T��ng Kim "giật 3–9 fps": cần biết chậm �� logic hay vẽ)
  snapCam();
  if (rsCho != null) { rs = rsCho; rsCho = null; resize(); } // t�� l�� vẽ m��i (rsTick): ����i cỡ canvas r��i vẽ ngay trong c�ng khung
  ctx.setTransform(dpr * rs * zoom, 0, 0, dpr * rs * zoom, 0, 0);
  const t0 = performance.now();
  world.draw(ctx, cam, vw / zoom, vh / zoom);
  fpsTick(now, performance.now() - t0);
  hud();
  const p = world.player;
  P.hud.drawMinimap({ player: p, mobs: world.mobs, others: world.others.values(), path: p.path, dong: world.dongMinh, tk: TongKim.laTo() && TongKim.st ? { phe: TongKim.st.phe, pheNguoi: TongKim.pheNguoi } : null }); // T��ng Kim: m�u chấm theo phe (hud.js)
  if (DT) DT.tick();
  requestAnimationFrame(loop);
}
// b�� ��o FPS g�c tr�i tr�n (anh mu��n 23/10): khung h�nh / gi�y, thời gian 1 khung, thời gian vẽ cảnh, s�� qu�i ��ang s��ng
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
  fpsLast = Math.round(f); // ��i��n thoại: d�ng FPS + mạng dư��i thanh nh�n vật (dienthoai.js _mang)
  // + v� sao �t khung (anh 03/11): cửa s�� kh�ng d�ng (khungNen) / tr�nh duy��t ch�� gọi vẽ �t lần (rafHz ��� Edge / Windows h�m, kh�ng phải game)
  rsTick(f, (fps.logic + fps.draw) / fps.n);
  fpsEl.textContent = `FPS ${Math.round(f)} · ${(1000 / f).toFixed(1)} ms · logic ${(fps.logic / fps.n).toFixed(1)} ms · vẽ ${(fps.draw / fps.n).toFixed(1)} ms · quái ${world.mobs.filter((m) => m.alive).length}`
    + (rs < 1 ? ` — nút ${Math.round(rs * 100)}%` : "")
    + (khungNenNay() ? ` · cửa sổ không dùng: tải đa ${khungNen}` : "") + (rafHz && rafHz < 30 ? ` — trình duyệt chỉ cho ${rafHz} lần / giây` : "");
  fpsEl.classList.toggle("low", f < 30);
  fps.n = 0; fps.draw = 0; fps.logic = 0; fps.at = now;
  datFps();
}
// dải tr�n r��ng 1024 nằm giữa m�n h�nh: cửa s�� kh�ng ph�ng to (anh 29/10 ��� r��ng chừng 1100���1600 px) th� ��ầu dải lấn v�o ch�� b�� ��o, chữ
// ��� chữ � logo -> b�� ��o xu��ng ngay dư��i dải, h�ng bi��u tượng trạng th�i + bảng b�n tr�i l�i xu��ng 1 d�ng (hud.datLech). Đủ ch�� th�m 30 px m��i
// trả về ch�� cũ (s�� ����i l�m chữ d�i / ngắn kh�ng l�m b�� ��o nhảy qua lại). Bản trư��c ch�� ����i theo bề ngang < 1100 px (game.css)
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
  if (!hudMounted) return; // v�o game: b�i ��� chạy (world c�) m� thanh giao di��n chưa dựng xong
  if (GW) GW.refresh();
  P.hud.tickInfo(performance.now());
  // n�t Ng��i theo trạng th�i nh�n vật (��i / ���nh / b�� ���nh th� tự ��ứng dậy)
  if (!!P.hud.toggles.Sit !== !!world.player.sit) P.hud.setToggle("Sit", !!world.player.sit);
  const riding = world.riding(); // tự dưỡng sức �� th�nh th� tự xu��ng ngựa (World.updateHero)
  if (!!P.hud.toggles.Horse !== riding) P.hud.setToggle("Horse", riding);
  autoDrink(); quickHud(); if (!TongKim.laTo()) treoTick(); if (!laPh(world.zone) && !TongKim.laTo()) { bossTick(); TuLam.tick(); } nguaThanh(); tuDungTick(); doiTick(); sapTick(); cooldownHud(); trangThaiHud(); nhiemVuHud(); pldTick(); vaTick(); ViemDe.tick(); if (QuaiChung.w && QuaiChung.w === world) QuaiChung.tick();
  world.phTuDanh = laPh(world.zone) && phO(); // Trợ Thủ "ở lại trận": World.nearestMob ��� hoạt ����ng, ch�� ���nh quanh nh�n vật (anh 04/11 lượt 25)
  if (PhongHoa.w && PhongHoa.w === world) { PhongHoa.tick(); phMuaTick(); } PhongHoa.ve(world);
  TongKim.tick(); // T��ng Kim b�i thử: gửi tin, v�� tr� bot (chủ trận), dựng bot, bảng ��i��m
  // khung rương ch�� m�� khi ��ứng cạnh Rương chứa ����: ��i xa (hoặc sang bản ���� kh�c) th� ���ng
  if (GW && GW.storeOpen) { const p0 = world.player; if (!world.npcs.some((n) => n.viec === "ruong" && ldist(p0.x, p0.y, n.x, n.y) <= 220)) GW.W.get("store").hide(); }
  (mocNhan = mocNhan || new MocNhanPanel(P)).update(world, false, !!(GW && GW.W.get("shop").visible)); // bảng m��c nh�n: hi��n khi ��ứng gần (ẩn khi m�� cửa h�ng ��� c�ng g�c tr�i)
  const p = world.player, need = P.chr.exp[hero.lvl - 1] || 1;
  P.hud.update({ lvl: hero.lvl, life: p.hp, lifeMax: p.hpMax, mana: p.mp, manaMax: p.mpMax, stamina: p.st, staminaMax: p.stMax, exp: hero.exp || 0, expMax: need, rank: hangCap ?? "?" });
}

// ---------- lưu ----------
// c�i ��ặt: theo m�y (localStorage); nh�n vật: tr�n m�y chủ (Net.me.nv ��� bản m��i nhất �� m�y, Net.save gửi l�n sau)
const fmtN = (n) => Math.round(n).toLocaleString("vi-VN");
function loadSettings() { try { return { ...SETTINGS_DEF, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return { ...SETTINGS_DEF }; } }
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(P.settings)); } catch {} }
// b�� cục m�n h�nh (anh 29/10 lần 3 ��� Trợ Thủ ��� Kh�c: "k�o thả c�c tab tr�n m�n h�nh ��� chọn lưu, lần sau v�o lại acc ��� lấy b�� cục ���"): k�o
// thả �� hud.js keoBang, lưu theo nh�n vật tr�n m�y chủ (hero.auto.boCuc ��� save). viec: "bat" � "tat" (� ���nh dấu thẻ Kh�c: c�n ch�� k�o chưa
// lưu th� hỏi bằng khung của game) � "luu" � "huy" (về b�� cục ��� lưu) � "macDinh" (��ang k�o: c�c bảng về ch�� mặc ����nh, bấm Lưu m��i giữ; kh�ng
// k�o: về mặc ����nh v� lưu lu�n)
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
// lưu k�m ch�� ��ứng (v�o game lại ��ứng ���ng b�i + ch�� ��� ��� enterGame)
function save() {
  if (!hero) return;
  hero.last = Date.now();
  if (world && !zoneLoad) hero.tuDanh = world.auto ? 1 : 0; // v�o lại để bãi luyện công th� tự đánhh tiếp (vaoGame)
  if (world && world.player && !zoneLoad) hero.viTri = { z: world.zone.id, x: Math.round(world.player.x), y: Math.round(world.player.y), ...(world.chung ? { c: 1 } : {}) }; // c: bản qu�i chung
  Net.save(hero);
}
function loadSlot(i) { const h = Net.me && Net.me.nv[i]; return h && h.v === 1 && h.name ? fixLooks(JSON.parse(JSON.stringify({ ...h, slot: i }))) : null; }
// looks = ki��u d�ng c�c m�n ĐANG MẶC (tr��ng = kh�ng mang ����, xem NONE trong src/char/jx-char.js). Bản trư��c 23/10 tạo nh�n vật
// v��i mũ / �o / vũ kh� #1 (= ���� Thiếu L�m Sa Di) -> ����i về kh�ng mang ����.
function fixLooks(h) {
  // ph�i kh�ng c�n trong g�i v� c�ng (anh ch��t 24/10 bỏ Hoa Sơn / V� H��n / Ti�u Dao) -> về Vô Môn Phái, trả ��i��m kỹ n��ng (saveCleanup b�o);
  // chi�u kh�ng c�n trong ph�i (kỹ n��ng 180) -> bỏ, trả ��i��m (rules.fixPoints t�nh lại ��i��m c�n = (cấp ��� 1) ��� t��ng ��i��m ��� c��ng)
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

// trang ki��m / tr�nh duy��t ��iều khi��n ��ọc trạng th�i khi chạy �� m�y dev
if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) window.VL = { P, get world() { return world; }, get hero() { return hero; }, get cam() { return cam; }, get zoom() { return zoom; }, get npcd() { return NPCD; }, get gw() { return GW; }, get dev() { return dev; }, get dt() { return DT; }, get tt() { return TT; }, get va() { return VaDoi; }, get vdd() { return VdDoi; }, get vde() { return ViemDe; }, get sn() { return SanNhim; }, get net() { return Net; }, get tl() { return TuLam; }, get bt() { return BossTG; }, get bd() { return { bossDi, bossTheo, bossVe, bossDaDi, thanh, diXe }; }, satThu: (b) => satThu(b), tayTuy: (b) => tayTuy(b), doi: (b) => doiLam(b), get ph() { return PhongHoa; }, get tk() { return TongKim; }, phVao: () => phVao(), phongHoaVe: (n) => phongHoaVe(n), phVeThanh: () => phVeThanh(), diBai: (id, at, chung) => gotoZone(P.maps.zones.find((z) => z.id === id), { at, ...(chung ? { chung: true } : {}) }) }; // chung: bản qu�i chung (c�ng cụ thử)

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


