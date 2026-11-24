import {stagingAccess} from '../staging-access.js';
import {duocChuyenNhuong} from '../chuyen-nhuong.js';
// Endpoint /api/nhip, /api/chat  (tách từ index.js)
import { ghiNhip } from "../thongke.js";
import { movementBudget } from '../movement-budget.js';
import {serverRoute} from '../server-geometry.js';
import {movementTerrain} from '../movement-terrain.js';
import {savedMovementPosition,previousMovementAnchor} from '../movement-anchor.js';
import { dropLuck, npcStateView } from "../npc-luck.js";
import {knownDead} from '../revive-state.js';
import {clearNpcLuck} from '../npc-luck.js';
import {staleTkPulse} from '../tongkim-revive.js';
import {characterStateView} from '../character-state-view.js';
import {activityKind,activityZone} from '../activity-exit.js';
import { tradeSnapshot } from "../trade-contract.js";
import {claimRoomRewards} from '../room-rewards.js';
import {committedPresence} from '../committed-presence.js';
import BAI from "../bai-cap.json";
import {capQuaiNguon} from '../map-native-levels.js';
import {capHeQuaiHopLe} from '../native-spawns.js';
import {ownsQcGround} from '../qc-loot-claim.js';
import {isolatePrivateLegacy} from '../private-farm-legacy.js';
import {loaiQuaiMayChu} from '../quai-loai.js';
import { json, loi } from "../util.js";
import { GH, canhBao, killCanThiet } from "../gioihan.js";
import { ghiSoNhip, ghiOnline, biKhoa } from "../solieu.js";
import { thongBaoGanDay } from "../thongbao.js";
import { docCauHinh } from "../cauhinh.js";
import EXP_TABLE from "../exp-table.json";
import DROPS from "../drops.json";
import { mauQuai, quaiDaBiet } from "../mobhp.js";
import {consumeDrinks} from '../drink.js';
import {heSoKinhNghiem,chieuBuff,matKhiChet} from '../vat-dung.js';
import {hoiThemMoiGiay} from '../tui-hoi.js';
import {chot as chotUyThac,ghiMau as ghiMauUyThac,danhDau as danhDauUyThac} from '../uy-thac.js';
import {dangMo} from '../congtac.js';
import {thuongChoNhip,tichLuyOnl,baoMocOnl} from '../thuong-cho.js';
import {soNguoiDoi,tangIchTheoN} from '../tang-ich-doi.js';
import {privateManaEnabled,settlePrivateMana,privateManaSnapshot} from '../private-mana.js';
import {drinkSnapshot} from '../drink-stream.js';
import {advancePrivatePosition,readPrivatePosition} from '../private-position.js';
import { tinhChiso } from "../chiso.js";
import { congLuyen, diemKyNang } from "../luyen.js";
import { congTienDo } from "./nhiemvu.js";
import { themMon, themMonRieng, nhanMon } from "../tui.js";
import { groundDB } from "../dat-ben.js";
import { chanNT } from "../nguyentu.js";
import {activityOwner} from '../activity-schema.js';
import { laHiem, phatRoiHiem } from "../roi-hiem.js";   // M7: thông báo toàn server khi rơi đồ hiếm
import { roiTrangBi, roiTrangBiNguon } from "../trangbi.js";
import { normalDropRewards, eliteDropRewards, dropItemKey } from "../drop-weighted.js";
import { pickTaskItem } from "../task-pickup.js";
import { BA_LANG, laBaLang, heSoExpBaLang } from "../ba-lang.js";
import { roiSuKien } from "../sukien-nam.js";   // cụm 4: nguyên liệu sự kiện tháng rơi từ quái thường
import { bossDangLam } from "../satthu-luat.js";
import VA_DATA from "../vuot-ai.json";
import RUONG from "../ruong.json";
import { ZONE_RIENG, zoneNhanVat, hopLeZone } from "../zone.js";
import { chanViec } from "../gioihan-viec.js";
import CATALOG from "../travel-catalog.json";

// R5: chỉ bãi thành/thôn mới được dùng nhịp báo máu > 0 để hồi sinh (realm không có revive riêng).
const laBaiThanh = (z) => ["thành", "thôn"].includes(CATALOG.zones[Number(z)] && CATALOG.zones[Number(z)].kind);

const BAI_CAP = BAI.bai || {};   // { bãi: [cấp quái nhỏ nhất, lớn nhất] }

export async function nhip(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
  const stagingDenied=stagingAccess(env,nd);if(stagingDenied)return stagingDenied;
  // ---- nhịp (hiện diện + chat) qua Durable Object
    const body = await request.json().catch(() => ({}));
    const slotNhip = Number(body.o ?? 0);
    if (!Number.isInteger(slotNhip) || slotNhip < 0 || slotNhip > 2) return loi(400, "Ô nhân vật không hợp lệ");
    const raw=env.DB.raw;
    const rowNhip = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slotNhip).first();
    if (!rowNhip) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,rowNhip,slotNhip))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
    const heroNhip = JSON.parse(rowNhip.data);
    const deathSourceZone=zoneNhanVat(heroNhip);
    if(!savedMovementPosition(heroNhip))return loi(409,'Hãy vào lại nhân vật để khởi tạo vị trí máy chủ','can-khoi-tao-vi-tri');
    // R5: đang chết thì nhịp không được tự đổi bãi (mọi alias zone) — phải hồi sinh trước.
    {
      const zKhai = Number(body.s?.z ?? body.s?.zone ?? body.zone);
      if (knownDead(heroNhip) && Number.isInteger(zKhai) && zKhai !== deathSourceZone)
        return loi(409, "Nhân vật đang trọng thương — hãy hồi sinh trước khi đổi bãi", "dang-chet");
    }
    const mutation={row:rowNhip,hero:heroNhip,commands:[],persist:false,ctx:c.ctx};
    const zone = Number(body.s?.z ?? body.s?.zone ?? body.zone ?? zoneNhanVat(heroNhip));
    if (!Number.isInteger(zone) || zone < 0 || zone >= 100000 || !hopLeZone(zone)) return loi(400, "Bãi không hợp lệ");
    // Nhịp mang epoch cũ (trước lần chuyển bãi gần nhất) bị từ chối trước khi ghi bất cứ gì.
    if (body.epoch != null && Number(body.epoch) !== Number(heroNhip.srv && heroNhip.srv.travelEpoch || 0)) return loi(409, "Nhịp cũ của lượt chuyển bãi trước — hãy đồng bộ lại vị trí", "travel-stale");
    // VA/VD transfers with a running record now have signed exit/revive paths.
    // Reject an old world's pulse before health, rewards, cursor or presence.
    // Legacy orphan recovery and the remaining public/TK gates stay separate.
    const sourceActivity=activityKind(deathSourceZone);
    if(staleTkPulse(heroNhip,rowNhip.id,body))return json({...await characterStateView(heroNhip,rowNhip),loi:'Nhân vật đã hồi sinh — hãy cập nhật lại chiến trường',ma:'tk-stale'},409);
    // Realm deployments treat VA arenas as private zones; legacy keeps its activity check.

    const privateZone=z=>ZONE_RIENG.has(z)||(env.REALM_ID&&VA_DATA.cap.some(b=>b.bai===z));

    if ((privateZone(zone) || (env.REALM_ID && privateZone(deathSourceZone))) && zone !== deathSourceZone) return loi(403, "Hãy dùng thao tác vào hoặc rời hoạt động.", "sai-bai");
    if(zone!==deathSourceZone&&(activityZone(zone)||sourceActivity))return json({nv:heroNhip,drinks:drinkSnapshot(heroNhip,rowNhip.id),character:{cid:rowNhip.id,ver:rowNhip.ver,epoch:heroNhip.srv?.travelEpoch??0},loi:'Bãi hoạt động đã thay đổi — hãy xác nhận lại vị trí',ma:'activity-zone-changed'},409);
    let position;try{position=advancePrivatePosition(heroNhip,rowNhip.id,body.position,zone);}catch{return loi(409,'Phiên vị trí đã thay đổi — hãy đồng bộ lại','private-position');}
    if(position)mutation.persist=true;
    // bản quái chung do máy chủ ghi ở travel (srv.vt.c / viTri.c), không tin cờ client
    const committedZone = zoneNhanVat(heroNhip);
    const chungBan = zone === committedZone && Number((heroNhip.srv && heroNhip.srv.vt && heroNhip.srv.vt.c) ?? (heroNhip.viTri && heroNhip.viTri.c)) === 1;
    // Rời bãi bằng nhịp (không qua travel) thì bỏ cờ bản quái, không mang sang bãi khác.
    if (zone !== committedZone) { if (heroNhip.viTri) delete heroNhip.viTri.c; if (heroNhip.srv && heroNhip.srv.vt) heroNhip.srv.vt.c = 0; }
    // người đang chơi thật (bảng quản trị): 1 lượt ghi/phút mỗi tài khoản
    // khoá do quản trị đặt: có hiệu lực ngay ở nhịp kế tiếp (kiểm tối đa 1 lần/phút)
    const khoa = await biKhoa(env, nd.id);
    if (khoa) return loi(403, "Tài khoản đang bị khoá" + (khoa.den ? " tới " + khoa.den : " vĩnh viễn") + (khoa.lyDo ? ": " + khoa.lyDo : ""), "bi-khoa");
    await ghiOnline(env, { uid: nd.id, ten: nd.ten, zone, slot: slotNhip, c: chungBan ? 1 : 0 },c.ctx);

    // Quái đã giết (client gửi k: [[zone, mobId, lvl, kind, series, x, y], …]):
    // bản gốc để máy chủ tính EXP/rơi đồ; bản Cloudflare tính tại đây và trả `tui`
    // để client cập nhật (main.js: Object.assign(hero, j.tui)).
    let tui = null;
    let nhipBo = null;
    let onlBao = null;   // tin khi vừa đủ mốc giờ online của ngày (client in dòng tin — thuong-cho.js)
    let utKq = null;   // ủy thác: biên nhận chốt ở nhịp này (client baoUyThac)
    let chisoDmg = null;   // dmg trung bình chiso (gửi kèm nhịp cho phòng khi có đòn quái cảnh)   // số kill/món bị máy chủ bỏ trong nhịp (bãi khác, vượt ngân sách sát thương, nhặt láo)
    let datGui = null;   // món đang nằm trên đất ở bãi này (client vẽ; vào bãi thì gửi cả danh sách)
    let kills = Array.isArray(body.k) ? body.k.slice(0, 200).filter(k=>Array.isArray(k)&&k.length>=7) : [];
    // Không suy ra bãi từ kill: bãi phòng riêng chỉ do API vào phòng cấp.
    // Nhặt đồ trên đất + uống thuốc: client gửi lên, MÁY CHỦ là bên cộng/trừ túi (từ 11/11/2026
    // `PUT /api/nv` không còn nhận thay đổi túi nữa, nên hai đường này phải xử lý ở đây).
    const nhat = Array.isArray(body.nhat) ? body.nhat.slice(0, 60) : [];
    const pickupResult = { nhan: [], mat: [], day: [], vang: [] };
    const uong = Array.isArray(body.uong) ? body.uong.slice(0, 30) : [];
    if (zone !== zoneNhanVat(heroNhip) || body.s != null || kills.length || nhat.length || uong.length || body.bai != null || body.hp != null || body.mp != null || (Array.isArray(body.hit) && body.hit.length) || (Array.isArray(body.mcv) && body.mcv.length) || (Array.isArray(body.luyen) && body.luyen.length)) {
      const slot = Number(body.o) | 0;
      const chetGoc = knownDead(heroNhip);
      const row = rowNhip;
      if (row) {
        const hero = heroNhip;
        const utBat = await dangMo(env, "uy-thac");
        if (utBat) utKq = chotUyThac(hero);   // vắng quá 90 giây khi đang tự đánh ở bãi luyện công: máy chủ đã cày thay (uy-thac.js)
        const groundClaims = [];
        let exp = Math.max(0, Number(hero.exp) || 0);
        let lvl = Math.max(1, Number(hero.lvl) || 1);
        // Tăng ích tổ đội (tang-ich-doi.js): chỉ bản quái chung của bãi luyện công; bản chung do máy chủ ghi ở travel (srv.vt.c / viTri.c), không tin client
        const tangIch = tangIchTheoN(await soNguoiDoi(env, nd.id, zone, chungBan));
        const heSoKn = heSoKinhNghiem(hero) * (1 + tangIch.kn / 100);   // K1: Tiên Thảo Lộ (trạng thái vật phẩm do máy chủ giữ — vat-dung.js)
        const exp0 = exp, lvl0 = lvl;
        // ---- giới hạn nhẹ: số kill theo thời gian từ nhịp có kill trước, kill hệ số cao, cấp quái
        const G = GH.nhip, bay = Date.now();
        const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
        // Managed templates cannot earn both UUID receipts and legacy rewards.
        // The current zone selects the source pool; client kind/claimed zone cannot exempt it.
        const legacyEncounters=isolatePrivateLegacy(hero,env,zone),incoming=kills.length;
        if(legacyEncounters)kills=kills.flatMap(k=>{
          const encounter=legacyEncounters.get(Number(k[1]));if(!encounter)return[];
          const level=encounter.level??capQuaiNguon(zone,Number(k[1]),Number(k[2]),encounter.kind);
          if(!Number.isInteger(level)||level<1||level>200)return[];
          const copy=[...k];copy[3]=encounter.kind;copy[2]=level;return[copy];
        });
        const privateFarmDropped=incoming-kills.length;
        const stBoss = bossDangLam(hero);   // G4: boss của nhiệm vụ Sát thủ (nếu có)
        const giay = srv.nk ? Math.min(G.giayToiDa, Math.max(0, (bay - srv.nk) / 1000)) : G.giayLanDau;
        // Candidate-2 (F1): "killNen" từng là phần cộng cố định MỖI nhịp nên nhịp gửi dồn dập
        // lĩnh thêm 30 kill/nhịp. Nay là thùng token: khởi đầu killNen, nạp killMoiGiay/giây
        // thật kể từ nhịp trước, trần 200; lượng đã nhận trừ vào thùng sau mỗi nhịp.
        const kbNap = Number.isFinite(Number(srv.kb)) ? Math.max(0, Number(srv.kb)) : G.killNen;
        const kbCo = Math.min(200, kbNap + G.killMoiGiay * (srv.nk ? giay : 0));   // nhịp đầu chưa có mốc thời gian thật: chỉ killNen, không coi như đã chờ giayLanDau
        const choPhep = Math.floor(kbCo);
        const dacBietToiDa = Math.floor(G.dacBietNen + G.tiLeDacBiet * choPhep);
        srv.nk = bay;
        const soGoc = kills.length;
        srv.kb = Math.max(0, kbCo - Math.min(kills.length, choPhep));
        if (kills.length > choPhep) {
          canhBao(env, nd.ten, "nhip-kill", `${kills.length} kill > ${choPhep} (cách nhịp trước ${Math.round(giay)} s)`);
          kills = kills.slice(0, choPhep);
        }
        // mẫu tốc độ giết ghi SAU vòng lặp (cần biết tiền rơi trong nhịp)
        let dacBiet = 0;
        let vang = 0;      // tiền rơi trong nhịp này (GH.roi) — ghi kèm so_nhip để đo tuần sau
        const baiNay = zone;   // bãi của nhịp này (body), dùng để xác thực kill
        const need = (l) => EXP_TABLE[Math.min(Math.max(l - 1, 0), EXP_TABLE.length - 1)] || 1e9;
        // Client proposes a destination; same-zone pulses spend the server's
        // carried movement budget. Known terrain requires a feasible route.
        // Public transitions/missing terrain still need the separate authority
        // gate; this check does not prove them. nhipBo.vt corrects prediction.
        let vtKeo = null;
        {
          const D = GH.diChuyen, S = body.s || {}, xMoi = Number(S.x), yMoi = Number(S.y);
          // Legacy characters may have a saved position but no movement clock yet.
          const cu = previousMovementAnchor(hero);
          if (Number.isFinite(xMoi) && Number.isFinite(yMoi)) {
            const profile=movementTerrain(baiNay);
            const movement = movementBudget(cu,xMoi,yMoi,baiNay,Date.now(),D,
              (from,to,budget)=>serverRoute(profile,from,to,budget));
            if (movement.rejected) {
                // SIẾT: không cho "đi bù" quãng đường — giữ nguyên chỗ cũ, đếm vi phạm; tái phạm nhiều thì cảnh báo nặng
                vtKeo = { x: Math.round(Number(cu.x)), y: Math.round(Number(cu.y)) };
                // Search exhaustion/unproven upper bounds and legacy invalid
                // anchors do not prove client cheating. Keep the old position.
                if(movement.geometry?.status!=='unknown'&&movement.geometry?.reason!=='anchor'){
                  srv.vtVi = (Number(srv.vtVi) || 0) + 1;
                  if (srv.vtVi === 5) canhBao(env, nd.ten, "di-chuyen-nang", `${srv.vtVi} lần nhảy quá tốc độ trong phiên`);
                  canhBao(env, nd.ten, "di-chuyen", `đích/đường đi không hợp lệ hoặc vượt ngân sách ${Math.round(movement.available)} — kéo về`);
                }
            }
            const committedMode=srv.vt?.c??hero.viTri?.c;
            srv.vt = {...movement.position,...(committedMode===0||committedMode===1?{c:committedMode}:{})};
          }
          hero.viTri = { ...(hero.viTri || {}), z: baiNay,
            ...(srv.vt && srv.vt.z === baiNay ? { x: srv.vt.x, y: srv.vt.y } : {}) };
        }
        if (!Array.isArray(hero.bag)) hero.bag = [];
        const P = GH.pve, chiso = tinhChiso(hero);
        chisoDmg = chiso.dmg;
        const nativeMana=privateManaEnabled(hero)?settlePrivateMana(hero,rowNhip.id):null;
        const hpMaxNv=nativeMana?.hpMax??Math.max(1,Number(chiso.hpMax)||1);
        let mpMaxNv=nativeMana?.mpMax??Math.max(1,Number(chiso.mpMax)||1);
        // ---- MÁU / NỘI LỰC (11/11/2026): client báo % máu/nội lực mỗi nhịp. Máy chủ giữ mốc tuyệt đối
        // trong hero.srv.mau và CHẶN HỒI ẢO (tối đa GH.hp.hoiToiDa mỗi giây); mất máu nhanh hơn
        // GH.hp.matToiDa mỗi giây cũng bị kẹp. Khi phải sửa, trả `mau` để client đặt lại thanh máu.
        let mauVe = null, phat = null;
        {
          const hpMax = hpMaxNv, mpMax = mpMaxNv;
          const pct = (x) => Math.max(0, Math.min(100, Number(x) || 0));
          const reportHp=body.hp??body.s?.hp,reportMp=body.mp??body.s?.mp;
          if (reportHp != null || reportMp != null) {
            const hpK = nativeMana&&reportHp==null?Math.min(hpMax,Math.max(0,Number(srv.mau?.hp)||0)):Math.round(pct(reportHp)/100*hpMax), mpK = nativeMana?nativeMana.mp:Math.round(pct(reportMp)/100*mpMax);
            const now = Date.now(), truoc = srv.mau;

            const isVaPulse=VA_DATA.cap.some(b=>b.bai===zone);

            if (knownDead(hero)&&(isVaPulse||!env.REALM_ID)) {
              // Only the authorized revive transaction can clear death and
              // revive-expiring states. This also covers legacy missing clocks.
              srv.mau = { hp: 0, mp: Math.max(0,Math.min(mpMax,Number(truoc?.mp)||0)), t: now };
              mauVe = { hp: srv.mau.hp, hpMax, mp: srv.mau.mp, mpMax };
            } else if (env.REALM_ID && laBaiThanh(deathSourceZone) && knownDead(hero)&&hpK > 0) {
              // A town pulse after leaving the arena is the revive signal the client
              // already performs; server accepts it once, clearing death and luck.
              // Bãi phải là bãi máy chủ đã ghi (deathSourceZone), không tin zone client khai (R5).
              // Bãi luyện công/hoạt động khác phải đi qua API revive (R5).

              if (srv.chet) delete srv.chet;

              clearNpcLuck(hero);

              srv.mau = { hp: Math.min(hpMax, hpK), mp: Math.min(mpMax, mpK), t: now };

              mauVe = { hp: srv.mau.hp, hpMax, mp: srv.mau.mp, mpMax };
            } else if (knownDead(hero)) {
              // Chết ngoài bãi thành (realm): nhịp không hồi sinh và cũng không hồi máu.
              srv.mau = { hp: 0, mp: Math.max(0,Math.min(mpMax,Number(truoc?.mp)||0)), t: now };
              mauVe = { hp: srv.mau.hp, hpMax, mp: srv.mau.mp, mpMax };
            } else if (!truoc || !(Number(truoc.t) > 0)) srv.mau = { hp: hpK, mp: mpK, t: now };
            else {
              const dt = Math.min(120, Math.max(0.2, (now - Number(truoc.t)) / 1000));
              const hoi = Math.max(1, Math.round(hpMax * GH.hp.hoiToiDa * dt + hoiThemMoiGiay(hero, { zone, tangIchHoi: tangIch.hoi }) * dt));
              const xuong = Math.max(1, Math.round(hpMax * GH.hp.matToiDa * dt));
              const hoiMp = Math.max(1, Math.round(mpMax * GH.mp.hoiToiDa * dt + hoiThemMoiGiay(hero, { zone, tangIchHoi: tangIch.hoi }) * dt));
              let hpM = hpK, mpM = mpK, sua = false;
              if (hpK > Number(truoc.hp) + hoi) {
                hpM = Math.min(hpMax, Number(truoc.hp) + hoi); sua = true;
                canhBao(env, nd.ten, "hp-ao", `hồi ${Math.round(truoc.hp)} -> ${hpK} trong ${dt.toFixed(1)} s (tối đa +${hoi})`);
              } else if (hpK < Number(truoc.hp) - xuong) {
                hpM = Math.max(0, Number(truoc.hp) - xuong); sua = true;
              }
              if (nativeMana && mpK > Number(truoc.mp || 0) + hoiMp) {
                mpM = Math.min(mpMax, Number(truoc.mp || 0) + hoiMp); sua = true;
                canhBao(env, nd.ten, "mp-ao", `nội lực ${Math.round(Number(truoc.mp) || 0)} -> ${mpK} trong ${dt.toFixed(1)} s (tối đa +${hoiMp})`);
              }
              if (sua) mauVe = { hp: Math.round(hpM), hpMax, mp: Math.round(Math.min(mpMax, mpM)), mpMax };
              srv.mau = { hp: Math.round(hpM), mp: nativeMana?Math.min(mpMax,mpM):Math.round(Math.min(mpMax,mpM)), t: now };
            }
            // Mint one server death identity and apply the penalty once,
            // including the first health observation when no clock exists.
            if (srv.mau.hp <= 0 && !srv.chet) {
              srv.chet = { id: crypto.randomUUID(), luc: now };
              matKhiChet(hero); // Tiên Thảo Lộ thường mất tác dụng khi chết (item/xiancaolu.lua)
              const exempt=ZONE_RIENG.has(deathSourceZone)||VA_DATA.cap.some(entry=>entry.bai===deathSourceZone);
              const mat = exempt?0:Math.round(need(lvl) * GH.chet.matExp);
              exp = Math.max(0, exp - mat);
              phat = { exp: mat };
              canhBao(env, nd.ten, "chet", `máu 0 — phạt ${mat} EXP`);
            }
          }
        }
        // ---- RƠI XUỐNG ĐẤT (11/11/2026): món rơi KHÔNG còn cộng thẳng vào túi — máy chủ ghi vào
        // hero.dat (mã g + toạ độ + hệ/cấp) rồi trả cho client vẽ; client nhặt thì gửi lại mã g
        // (`nhat`) và máy chủ mới cho vào túi. Nhờ vậy mọi món trong túi đều có nguồn gốc kiểm được.
        if (!Array.isArray(hero.dat)) hero.dat = [];
        let datSeq = Number(hero.datSeq) || 0;
        const hetDat = Date.now() - P.datPhut * 60000;
        hero.dat = hero.dat.filter((d) => d && d.g && d.k && (!d.t || d.t >= hetDat));
        const datRoi = [];                       // món rơi trong nhịp này (client vẽ ngay)
        const themDat = (khoa, n, d, m, x, y, native) => {
          const e = { g: "d" + (++datSeq), k: String(khoa), n: Math.max(1, Number(n) || 1), sl: Math.max(1, Number(n) || 1), z: baiNay,
            x: Math.round(Number(x) || 0), y: Math.round(Number(y) || 0), t: Date.now() };
          if (Array.isArray(d) && d.length) e.d = d;
          if (m) e.m = Number(m) || 0;
          if (native) { e.s = native.s; e.pcNative = native.pcNative; }
          hero.dat.push(e);
          datRoi.push(e);
        };
        // ---- SÁT THƯƠNG PvE DO MÁY CHỦ ƯỚC LƯỢNG (11/11/2026): trước đây client khai kill nào
        // máy chủ tin kill đó (chỉ kẹp số kill/giây). Nay máy chủ tính sát thương nó TIN được trong
        // nhịp = trung bình chiso.dmg × số đòn/giây × hệ số chiêu (GH.pve) và chỉ nhận số quái có
        // TỔNG MÁU nằm trong ngân sách đó; quái vượt = "chưa chết theo số máy chủ" -> bỏ, không EXP/đồ.
        const dmgTb = Array.isArray(chiso.dmg) ? (chiso.dmg[0] + chiso.dmg[1]) / 2 : 1;
        // tốc đánh (attackspeed_v của trang bị / trạng thái + tăng ích tổ đội) nâng số đòn mỗi giây máy chủ tin; trần +100 %
        const tocDanh = 1 + Math.max(0, Math.min(100, (Number(chiso.atkSpd) || 0) + tangIch.toc)) / 100;
        const nganSach = Math.max(1, dmgTb) * P.donMoiGiay * tocDanh * P.heSoChieu * (1 + P.dungSai) * Math.max(P.giayNen, giay);
        let daTieu = 0;
        // `hit` = ý định từng đòn đánh quái; máy chủ tự tính sát thương và cộng dồn theo mã quái
        const chetDauNhip = chetGoc && knownDead(hero);
        const hits = chetDauNhip ? [] : (Array.isArray(body.hit) ? body.hit.slice(0,300) : []).filter(h=>(!legacyEncounters||legacyEncounters.has(Number(Array.isArray(h)?h[0]:h)|0)));
        const coHit = hits.length > 0;
        if (coHit) {
          srv.dmg = srv.dmg && typeof srv.dmg === "object" ? srv.dmg : {};
          const per = (sk, crit) => Math.max(1, Math.round(dmgTb * (sk ? GH.pvp.heSoChieu : GH.pvp.heSoThuong) * (crit ? GH.pvp.crit : 1)));
          // Candidate-2 (F1): sổ sát thương chỉ được cộng trong NGÂN SÁCH THEO THỜI GIAN THẬT — thùng token tính bằng
          // sát thương (cùng công thức với nganSach: dmgTb × donMoiGiay × heSoChieu × (1+dungSai) mỗi giây, trần
          // giayNen giây). Trước đây mỗi nhịp được tối đa 300 đòn bất kể nhịp cách nhau bao lâu, và nganSach lại
          // có sàn giayNen NGAY CẢ khi nhịp dồn dập, nên bot gửi nhịp liên tục lĩnh 30 s ngân sách mỗi nhịp.
          // Tính theo sát thương (không theo số đòn) để đánh diện rộng nhiều quái vẫn không bị oan.
          const hdRate = Math.max(1, dmgTb) * P.donMoiGiay * tocDanh * P.heSoChieu * (1 + P.dungSai), hdCap = hdRate * P.giayNen;
          let hdCon = Math.min(hdCap, (Number.isFinite(Number(srv.hd)) ? Math.max(0, Number(srv.hd)) : hdCap) + hdRate * giay), hdBo = 0;
          for (const h of hits) {
            const id = String(Number(Array.isArray(h) ? h[0] : h) | 0);
            if (!id || id === "0") continue;
            const sk = Number(Array.isArray(h) ? h[1] : 0) | 0, crit = Array.isArray(h) ? Number(h[2]) : 0;
            const them = per(sk, crit);
            if (them > hdCon) { hdBo++; continue; }
            hdCon -= them;
            srv.dmg[id] = Math.min(5_000_000, (Number(srv.dmg[id]) || 0) + them);
          }
          srv.hd = hdCon;
          if (hdBo) canhBao(env, nd.ten, "nhip-hit", `${hdBo}/${hits.length} đòn vượt ngân sách sát thương theo thời gian (cách nhịp trước ${Math.round(giay)} s)`);
        }
        // món rơi: khoá kho đồ client (ms:/qk:) — tui.js; drops.json sinh bởi tools/chuan-hoa/roi.mjs (tỉ lệ mỗi con theo bảng máy chủ PC)
        const hiem = [];   // M7: món hiếm rơi trong nhịp này -> phát thông báo toàn server (1 tin/10 giây, gộp)
        let boQuaBai = 0;
        let boQuaMau = 0;
        let boQuaChet = 0;
        for (const k of kills) {
          if (chetDauNhip) { boQuaChet++; continue; }
          const zone = Number(k[0]) | 0;
          // XÁC THỰC BÃI (11/11/2026): kill phải khai đúng bãi của nhịp này — client khai bãi khác
          // (để ăn bảng rơi của bãi khác cấp) bị bỏ, không tính EXP/đồ, có cảnh báo.
          // Nhịp thiếu bãi đã lấy bãi nhân vật phía trên; kill không được chọn thêm bãi khác.
          if (zone !== baiNay) { boQuaBai++; continue; }
          const mobId = String(Number(k[1]));
          if(legacyEncounters&&stBoss&&Number(stBoss.bai)===baiNay&&Number(stBoss.tpl)===Number(mobId)&&hero.satThu.xong){boQuaBai++;continue;}
          // Estimated fallback HP supports display, not authority to mint rewards.
          if(!quaiDaBiet(mobId)) { boQuaBai++; continue; }
          // KIỂM PHÁT HÀNH 11/11/2026: bãi có cấp quái cố định (maplist autoLevel) → cấp THẬT của con quái do máy chủ đặt; máu quái
          // tính theo cấp thật (trước đây bị kẹp theo cấp nhân vật + 10 nên nhân vật cấp 3 hạ quái bãi cấp 95 "rẻ" và ăn bảng rơi bãi đó).
          // EXP/rơi dùng cấp đã đối chiếu bãi, rồi mới áp giới hạn chênh cấp của web.
          const capBai = BAI_CAP[String(zone)];
          const lvKhai = Math.max(1, Number(k[2]) || lvl);
          // Boss Sát thủ: cấp thưởng do nhiệm vụ đặt (stBoss.lv), không tin cấp client khai.
          const lvNhiemVu = stBoss && Number(stBoss.bai) === Number(zone) && Number(stBoss.tpl) === Number(mobId) && !hero.satThu.xong ? Number(stBoss.lv) : null;
          const kindKhai = Number(k[3]) || 0;
          // G4: boss của nhiệm vụ Sát thủ đang nhận — bãi/cấp do nhiệm vụ đặt nên miễn kiểm "bãi cao hơn cấp"
          // Boss Sát thủ: đúng bãi nhiệm vụ, đúng mẫu, chưa hoàn thành trong phiên.
          const laBossSt = !!(stBoss && Number(stBoss.bai) === Number(zone) && Number(stBoss.tpl) === Number(mobId) && !hero.satThu.xong);
          const laThuyenBai = !!(hero.pld && [337, 338, 339].includes(Number(zone) | 0));   // G5: bãi thuyền Phong Lăng Độ
          const laBaiVa = VA_DATA.cap.some((b) => b.bai === zone);
          // R2/D1 (chặt): chỉ bản quái riêng, boss Sát thủ đúng bãi, và kind 4 trong ải Vượt Ải.
          // Bãi công khai / thuyền / bản quái chung ép kind = 0 (máy chủ không có bản ghi sinh quái từng con).
          const loaiThuong = loaiQuaiMayChu(kindKhai, {
            privateEncounter: !!legacyEncounters,
            satThu: laBossSt,
            vuotAi: laBaiVa,
          });
          const lvXet = lvNhiemVu && lvNhiemVu > 0 ? lvNhiemVu : lvKhai;
          const lvRegion = capQuaiNguon(zone,mobId,lvXet,loaiThuong);
          const lvThat = lvRegion ?? (capBai ? Math.min(Math.max(lvXet, capBai[0]), capBai[1]) : lvXet);
          // Boss/sự kiện có cấp riêng (ví dụ boss Sát thủ opt.lvl); autoLevel
          // của map chỉ chuẩn hóa thưởng quái thường và tinh anh của bãi.
          // Loại đặc biệt không có vùng cấp: dùng cấp đã xác thực (lvXet), không dùng cấp client khai.
          const lvThuong = lvRegion ?? (loaiThuong === 0 || loaiThuong === 2 ? lvThat : lvXet);
          const baLang = laBaLang(zone, mobId, loaiThuong);   // Ba Lăng: thưởng như quái cấp 10 (ba-lang.js)
          const mobLvl = Math.min(baLang ? BA_LANG.capChuan : lvThuong, lvl + G.vuotCapQuai);
          const mobLvlMau = lvRegion !== null || capBai ? lvThat : mobLvl;
          if ((loaiThuong===0||loaiThuong===2)&&capHeQuaiHopLe(zone,mobId,lvThat,Number(k[4]))===false) {boQuaBai++;continue;}
          if (!laBossSt && !laThuyenBai && capBai && lvThat > lvl + G.chenhCapBai) { boQuaBai++; canhBao(env, nd.ten, "nhip-bai-cao", `cấp ${lvl} đánh quái bãi ${zone} cấp ${lvThat} (> +${G.chenhCapBai})`); continue; }
          // ---- quái phải "đủ máu" theo số máy chủ: mỗi kill tiêu máu quái (mob-hp.json) trong ngân sách
          const mauQ = mauQuai(mobId, k[4], mobLvlMau);
          if (daTieu + mauQ > nganSach) { boQuaMau++; continue; }
          // ---- SÁT THƯƠNG PvE MÁY CHỦ CỘNG DỒN (11/11/2026): `hit` = từng đòn (mã quái, mã chiêu, crit).
          // Máy chủ tự tính sát thương từng đòn từ chiso rồi cộng vào `srv.dmg[mã quái]`; kill chỉ được
          // nhận khi sổ đó đủ máu một con. Client cũ (không gửi `hit`) đi đường kiểm `k[9]` như trước.
          // Boss Sát thủ: máu client dựng theo mẫu boss (khác mob-hp.json) nên chỉ đòi đã đánh được một nửa
          // máu nền (hoặc đủ theo `k[9]`) — không đòi khớp tuyệt đối, tránh oan mà vẫn cần công thật.
          const coSo = Number((srv.dmg || {})[mobId]) || 0;
          const dmgKhai0 = Number(k[9]) || 0;
          const kindK = loaiThuong;                    // 0 thường, 1 boss, 2 tinh anh, 3 sát thủ (máy chủ quyết định)
          // 255: add_boss_damage chỉ nhân cho boss (kind 1) — máu boss coi như giảm theo hệ số
          const bossK = kindK === 1 && chiso.bossDmg > 0 ? 1 + chiso.bossDmg / 100 : 1;
          // Sổ sát thương phải tiêu được cả khi nhịp này KHÔNG mang `hit` (đòn ở nhịp trước,
          // kill báo sang nhịp sau). Trước đây nhánh này chỉ chạy khi có `hit` nên sổ còn lại
          // không bị trừ — và khi thiếu cả `hit` lẫn `k[9]` thì không kiểm gì (E09).
          if (coHit || coSo > 0) {
            const duSt = laBossSt && (coSo >= stBoss.mau * 0.5 || dmgKhai0 >= stBoss.mau * P.dmgMin);
            if (coSo * bossK < mauQ && !duSt) { boQuaMau++; canhBao(env, nd.ten, "pve-dmg", `máy chủ mới cộng ${Math.round(coSo)}/${mauQ} — bỏ kill`); continue; }
          }
          let kind = kindK;
          const kindGoc = kind;
          // ---- client mới gửi kèm m.hpMax (k[8]): lệch quá GH.pve.hpMin..hpMax so với bảng máy chủ
          // = client đang hạ máu quái -> bỏ. Boss/sát thủ/vượt ải do máy chủ đặt máu nên miễn kiểm này.
          const hpKhai = Number(k[8]) || 0;
          // R2: kiểm máu theo loại HIỆU LỰC (bị ép 0 vẫn phải khớp máu quái thường).
          if (kind === 0 && hpKhai > 0 && (hpKhai < mauQ * P.hpMin || hpKhai > mauQ * P.hpMax)) { boQuaMau++; continue; }
          // ---- SÁT THƯƠNG PvE DO MÁY CHỦ TÍNH (11/11/2026): client gửi kèm `k[9]` = tổng sát thương đã đánh
          // con đó, `k[10]` = mã chiêu (0 = đòn thường), `k[11]` = 1 nếu chí mạng. Máy chủ đối chiếu với
          // sát thương nó tin (chiso × hệ số chiêu/crit): không đủ máu để giết hoặc khai khống quá
          // GH.pvp.lechBoDon lần thì BỎ kill. Client cũ (không gửi) chỉ bị kiểm ngân sách như trước.
          const dmgKhai = Number(k[9]) || 0;
          if (!laBossSt && dmgKhai > 0) {
            const per = Math.max(1, Math.round(dmgTb * (Number(k[10]) ? GH.pvp.heSoChieu : GH.pvp.heSoThuong) * (k[11] ? GH.pvp.crit : 1) * bossK));
            if (dmgKhai < mauQ * P.dmgMin) { boQuaMau++; canhBao(env, nd.ten, "pve-dmg", `khai ${Math.round(dmgKhai)} < máu ${mauQ} — bỏ kill`); continue; }
            if (dmgKhai > mauQ + per * GH.pvp.lechBoDon) { boQuaMau++; canhBao(env, nd.ten, "pve-dmg", `khai ${Math.round(dmgKhai)} > ${mauQ}+${per}×${GH.pvp.lechBoDon} — bỏ kill`); continue; }
          }
          // E09: không có `hit`, sổ sát thương trống, cũng không khai `k[9]` = xin thưởng mà
          // không đánh. Không có bằng chứng sát thương thì không có EXP/ngân lượng/đồ rơi.
          // Boss nhiệm vụ Sát thủ và bãi thuyền Phong Lăng Độ giữ luật riêng của chúng.
          // Candidate-2 (F1): `k[9]` do client tự khai KHÔNG phải bằng chứng — chỉ sổ sát thương
          // máy chủ (`hit` đã cộng dồn trong srv.dmg) mới tính. Kẹp khoảng của k[9] ở trên vẫn giữ.
          if (!coHit && coSo <= 0 && !laBossSt && !laThuyenBai) {
            boQuaMau++; canhBao(env, nd.ten, "pve-khong-danh", `kill ${mobId} không có bằng chứng sát thương máy chủ (k[9]=${Math.round(dmgKhai)} tự khai không tính) — bỏ`); continue;
          }
          if (coHit || coSo > 0) srv.dmg[mobId] = Math.max(0, coSo - mauQ / bossK);
          daTieu += mauQ;
          if (laBossSt && !hero.satThu.xong) { hero.satThu.xong = 1; hero.satThu.lucXong = Date.now(); }
          // G5: thưởng trên thuyền Phong Lăng Độ (shuizeideath.lua: 1% ms:2015; bossdeath.lua: 2× ms:1094 + 0,5% ms:2115)
          if (laThuyenBai) {
            if (kindGoc === 1) {
              hero.pld.dl = (Number(hero.pld.dl) || 0) + 1;
              themMon(hero, "ms:1094", 2);
              if (Math.random() < 0.005) themMon(hero, "ms:2115", 1);
            } else if (kindGoc === 0 && Math.random() < 0.01) themMon(hero, "ms:2015", 1);
          }
          if (kind >= 1 && kind <= 3 && ++dacBiet > dacBietToiDa) kind = 0;
          const mult = kind === 1 ? 6 : kind === 2 ? 2 : kind === 3 ? 8 : 1;
          // mỗi quái = 1/killCanThiet(cấp quái) thanh EXP của cấp đó (gioihan.js GH.exp); trước đây cố định 2% = 50 quái/cấp
          if (kind === 0) congTienDo(hero, 1);   // nhiệm vụ ngày: đếm quái thường máy chủ đã nhận
          exp += Math.max(1, Math.round((need(mobLvl) / killCanThiet(mobLvl)) * mult * heSoKn * (baLang ? heSoExpBaLang(lvl) : 1)));
          while (lvl < EXP_TABLE.length && exp >= need(lvl)) { exp -= need(lvl); lvl += 1; }
          // Rơi đồ: bảng roi-dac-biet (settings/droprate) theo bãi + id quái — rơi XUỐNG ĐẤT tại chỗ quái chết
          const bai = DROPS[String(zone)];
          const kx = Number(k[5]) || 0, ky = Number(k[6]) || 0;
          const dropKind = kindK;
          const dZone = baLang ? BA_LANG.nguon.zone : zone, dMob = baLang ? BA_LANG.nguon.mob : mobId, dLv = baLang ? BA_LANG.capChuan : lvThat;   // Ba Lăng: bảng rơi của quái cấp 10 Hoa Sơn
          const weighted = dropKind === 0 ? normalDropRewards(dZone, dMob, dLv, k[4])
            : dropKind === 2 && kind === 2 ? eliteDropRewards(zone, mobId, lvThat, k[4]) : null;
          if (weighted !== null) {
            vang += weighted.money;
            for (const row of weighted.rows) {
              const [genre, detail, particular] = row;
              if (genre === 0) {
                const tb = roiTrangBiNguon(dZone, dMob, dLv, row, dropKind === 2, dropLuck(hero, giay));
                if (tb) themDat(tb.k, 1, tb.d, mobLvl, kx, ky, tb);
              } else {
                const iid = dropItemKey(genre, detail, particular);
                if (iid) themDat(iid, 1, null, 0, kx, ky);
              }
            }
          } else if (bai) {
            const bang = (bai.m && bai.m[mobId]) || [];
            for (const [iid, prob] of bang) if (Math.random() < prob * mult) themDat(iid, 1, null, 0, kx, ky);
            if (kind === 2 || kind === 1) for (const [iid, prob] of (bai.e || [])) if (Math.random() < prob * 20) themDat(iid, 1, null, 0, kx, ky);
          }
          // Sự kiện 12 tháng (g_npcdeath.lua SKN_RoiMot): quái thường cấp ≥ 30 ở bãi cấp ≥ 50, 7%, rơi đúng một món của tháng đang mở
          {
            const sk = roiSuKien(env, { kind: kindGoc, mobLvl: lvThat, capBaiNho: capBai ? capBai[0] : lvThat });
            if (sk) themDat(sk, 1, null, 0, kx, ky);
          }
          // Tiền rơi: PC settings/droprate/npcdroprate*.ini [Main] MoneyRate=4, MoneyScale=50.
          // Cách engine chia lượt giữa tiền và đồ nằm trong jx_linux_y (không có trong script) nên hệ số
          // dưới đây là web chọn — xem GH.roi và docs/CHUAN-HOA/BAO-CAO.md §6-A.
          if (weighted === null && Math.random() < GH.roi.tiLe) {
            vang += Math.round(mobLvl * GH.roi.heSo * (1 - GH.roi.bien + Math.random() * 2 * GH.roi.bien));
          }
          // Trang bị (Genre 0) theo bảng PC — tỉ lệ trong drops-tb.json, dòng xanh theo bảng client
          if (weighted === null) {
            const tb = roiTrangBi(zone, mobId, mobLvl);
            if (tb) themDat(tb.k, 1, tb.d, mobLvl, kx, ky);
          }
          // Vượt Ải: quái ải do client sinh (m.va -> kind 4); máy chủ đếm để chuyển đợt như bản gốc
          if (kind === 4 && hero.va && hero.va.dang && !hero.va.dang.ket && Number(hero.va.dang.bai) === zone) {
            const D = hero.va.dang, B = VA_DATA.cap.find((x) => x.cap === D.cap);
            if (B) {
              D.dem = (Number(D.dem) || 0) + 1;
              const dot = B.dot[Math.min(D.dot - 1, B.dot.length - 1)] || { kn: 0, tong: 1 };
              if (D.dem >= (dot.tong || 1)) {
                D.dem = 0;
                exp += Number(dot.kn) || 0;      // kinh nghiệm mỗi đợt (award.lua)
                D.dot = (Number(D.dot) || 1) + 1;
                if (D.dot > B.dot.length) { D.ket = 1; D.dot = B.dot.length; }
              }
            }
          }
        }
        // ---- NHẶT ĐỒ TRÊN ĐẤT (11/11/2026): chỉ nhận món máy chủ đã tung xuống đất cho nhân vật này
        // (hero.dat). Trước đây client tự cộng túi nên nhặt được món không hề tồn tại.
        let nhatOk = 0, nhatLa = 0;
        if (nhat.length) {
          const con = new Map(hero.dat.map((d) => [String(d && d.g), d]));
          for (const gRaw of nhat) {
            const g = String(gRaw == null ? "" : gRaw);
            const d = con.get(g);
            if (!d || !d.k) {
              // món của người khác vứt xuống đất (cả bãi thấy): hỏi phòng
              if (g) {
                const raw = await groundDB(env);
                const found = groundClaims.some(it => it.id === g) ? null : await raw.prepare("SELECT id, item FROM ground_items WHERE id = ? AND zone = ? AND expires > ?").bind(g, baiNay, Date.now()).first();
                if (found) {
                  const item = JSON.parse(found.item);
                  // R3: món cấm rơi trên đất từ trước bản vá — dọn khỏi bãi, không cho qua tay.
                  if(!duocChuyenNhuong(item)){await raw.prepare("DELETE FROM ground_items WHERE id = ?").bind(g).run();pickupResult.mat.push(g);continue;}
                  if(!ownsQcGround(item,g,nd.id,slot,row.id)){pickupResult.mat.push(g);nhatLa++;continue;}
                  if (pickTaskItem(hero, item) || nhanMon(hero, item)) { groundClaims.push(found); pickupResult.mat.push(g); nhatOk++; continue; }
                  pickupResult.day.push(g); continue;
                }
              }
              pickupResult.mat.push(g); nhatLa++; continue;
            }
            let ownedRecord;
            if(g.startsWith('qc:')||g.startsWith('pve:')||d.groundOwner){
              const registry=await groundDB(env);
              ownedRecord=groundClaims.some(it=>it.id===g)?null:await registry.prepare('SELECT id,item FROM ground_items WHERE id=? AND zone=? AND expires>?').bind(g,baiNay,Date.now()).first();
              if(!ownedRecord||ownedRecord.item!==JSON.stringify(d)||!ownsQcGround(d,g,nd.id,slot,row.id)){pickupResult.day.push(g);continue;}
            }
            if (!duocChuyenNhuong(d)) { con.delete(g); pickupResult.mat.push(g); continue; }
            if (!pickTaskItem(hero, d) && !nhanMon(hero, { ...d, n: Math.max(1, Number(d.n) || 1) })) { pickupResult.day.push(g); continue; }
            if(ownedRecord)groundClaims.push(ownedRecord);
            con.delete(g);
            pickupResult.mat.push(g);
            if (laHiem(d.k)) hiem.push(String(d.k));
            nhatOk++;
          }
          hero.dat = [...con.values()].slice(-GH.pve.datToiDa);
        // M7: rơi đồ hiếm -> 1 dòng toàn server (máy chủ tự phát, không tin client)
        if (hiem.length) await phatRoiHiem(env, hero, baiNay, hiem).catch(() => {});
        }
        // ---- UỐNG THUỐC: máy chủ trừ đúng món trong túi nó đang giữ (client chỉ báo "uống món u")
        const consumed=consumeDrinks(hero,uong,chiso,rowNhip.id);
        if(consumed.error)return loi(409,consumed.error,consumed.code);
        const uongOk=consumed.count,suaMau=!!consumed.health;
        hero.bag = hero.bag.filter((b) => b && (b.n == null || Number(b.n) > 0));
        hero.exp = exp;
        hero.lvl = lvl;
        if(nativeMana)mpMaxNv=settlePrivateMana(hero,rowNhip.id).mpMax;
        // Never truncate already-owned items; full inventory must reject a claim.
        if (vang > 0) hero.gold = (Number(hero.gold) || 0) + vang;
        {   // thống kê + đồng hồ online (thongke.js): EXP nhận được tính cả phần đã đổi thành cấp
          let expNhan = exp - exp0;
          for (let l = lvl0; l < lvl; l++) expNhan += EXP_TABLE[Math.min(l - 1, EXP_TABLE.length - 1)] || 0;
          const tl0 = tichLuyOnl(srv);
          ghiNhip(srv, { bay, giay, kill: kills.length - boQuaChet, exp: expNhan, vang, roi: nhatOk, chet: phat ? 1 : 0 });
          onlBao = baoMocOnl(hero, tl0, tichLuyOnl(srv));
        }
        if (boQuaBai > 0) canhBao(env, nd.ten, "nhip-bai", `${boQuaBai} kill khai bãi khác (bãi ${baiNay}) — đã bỏ`);
        if (boQuaMau > 0) canhBao(env, nd.ten, "pve-sat-thuong", `${boQuaMau} kill vượt ngân sách sát thương ${Math.round(nganSach)} — đã bỏ`);
        if (boQuaChet > 0) canhBao(env, nd.ten, "nhip-chet", `${boQuaChet} kill khi nhân vật đã chết đầu nhịp — đã bỏ`);
        if (nhatLa > 0) canhBao(env, nd.ten, "nhat-la", `${nhatLa} món nhặt không có trên đất — đã bỏ`);
        nhipBo = { privateFarm:privateFarmDropped, bai: boQuaBai, mau: boQuaMau, nhat: nhatOk, nhatLa, uong: uongOk };
        // ---- CHIÊU DÙNG MÀ CHƯA HỌC (11/11/2026): client gửi `luyen` = số lần trúng của từng chiêu.
        // Máy chủ đối chiếu hero.skills (máy chủ giữ) — chiêu không có trong danh sách đã học thì cảnh báo.
        let chieuLa = 0;
        if (Array.isArray(body.luyen)) {
          for (const e of body.luyen.slice(0, 40)) {
            const id = String(Number(Array.isArray(e) ? e[0] : e) | 0);
            if (!(Number((hero.skills || {})[id]) > 0)) chieuLa++;
          }
          if (chieuLa) canhBao(env, nd.ten, "chieu-la", `${chieuLa} chiêu dùng mà chưa học (nhịp)`);
          // NÂNG CHIÊU do MÁY CHỦ quyết (GH.luyen.soLan lần trúng mỗi cấp, có trần + quỹ điểm)
          const lenChieu = congLuyen(hero, body.luyen);
          if (lenChieu > 0) {
            nhipBo.luyen = lenChieu;
            nhipBo.skills = hero.skills;
            nhipBo.skPts = diemKyNang(hero).con;
          }
        }
        // thuốc vừa uống: trả máu/nội lực mới để client áp ngay (không bị nhịp sau kẹp lại)
        if (suaMau && srv.mau) {
          mauVe = { hp: Math.round(srv.mau.hp), hpMax: hpMaxNv, mp: Math.round(srv.mau.mp), mpMax: mpMaxNv };
          srv.mau.t = Date.now();
        }
        nhipBo.chieuLa = chieuLa;
        // ---- VÒNG SÁNG (`vs` = [[mã chiêu, cấp], …]) phải là chiêu nhân vật đã học; báo chết khi
        // máu máy chủ còn > 0 là khai ảo -> bỏ (máy chủ không ghi nhận).
        let buffLa = 0;
        if (Array.isArray(body.vs)) {
          for (const e of body.vs.slice(0, 12)) {
            const id = String(Number(Array.isArray(e) ? e[0] : e) | 0);
            if (!(Number((hero.skills || {})[id]) > 0)) buffLa++;
          }
          if (buffLa) canhBao(env, nd.ten, "buff-la", `${buffLa} vòng sáng từ chiêu chưa học`);
        }
        nhipBo.buffLa = buffLa;
        // BỎ (không chỉ cảnh báo) vòng sáng/bùa từ chiêu chưa học trước khi gửi cho người cùng bãi:
        // client khác không còn thấy hiệu ứng ảo; vào đây ghi đè bản `s` sẽ phát đi.
        if (body.s && typeof body.s === "object") {
          const hoc = (x) => { const id = Number(x); return !Number.isFinite(id) || id <= 0 || Number((hero.skills || {})[String(id)]) > 0; };
          if (Array.isArray(body.s.vs)) body.s = { ...body.s, vs: body.s.vs.filter((e) => hoc(Array.isArray(e) ? e[0] : e)) };
          if (Array.isArray(body.s.bl)) body.s = { ...body.s, bl: body.s.bl.filter((x) => typeof x === "string" || hoc(x)) };
        }
        // ---- BÙA (`bl` = mã hiệu ứng đang bật): mã dạng số phải là chiêu nhân vật đã học
        let buaLa = 0;
        if (Array.isArray(body.bl)) {
          for (const x of body.bl.slice(0, 8)) {
            const id = Number(x);
            if (Number.isFinite(id) && id > 0 && !(Number((hero.skills || {})[String(id)]) > 0)) buaLa++;
          }
          if (buaLa) canhBao(env, nd.ten, "bua-la", `${buaLa} bùa từ chiêu chưa học`);
        }
        nhipBo.buaLa = buaLa;
        if (Number(body.chet) > 0 && srv.mau && Number(srv.mau.hp) > 0) {
          canhBao(env, nd.ten, "chet-ao", `báo chết ${body.chet} lần khi máu máy chủ còn ${Math.round(srv.mau.hp)}`);
        }
        nhipBo.vt = vtKeo;   // null = vị trí hợp lệ; có số = client phải đặt lại vị trí
        nhipBo.hp = mauVe;
        if(nativeMana)nhipBo.mana=privateManaSnapshot(hero,rowNhip.id);
        if (phat) nhipBo.phat = phat;  // null = máu client báo hợp lệ; có số = máy chủ sửa (hồi ảo / tụt quá nhanh)
        // chốt danh sách trên đất: cắt bớt món cũ, lưu lại mã kế tiếp; vào bãi thì gửi cả danh sách
        hero.dat = hero.dat.slice(-P.datToiDa);
        hero.datSeq = datSeq;
        datGui = body.bai != null ? hero.dat.filter((d) => Number(d.z) === zone) : datRoi;
        // mẫu tốc độ giết: kill/giây của nhịp này + số kill bị cắt (chạm ngưỡng GH.nhip) + tiền rơi
        if (utBat) { ghiMauUyThac(hero, { zone, giay, kills: Math.max(0, kills.length - boQuaBai - boQuaMau - boQuaChet), auto: !!(body.s && body.s.auto), tangIch: tangIch.n >= 2 }); danhDauUyThac(hero, { bay, zone, auto: !!(body.s && body.s.auto) }); }
        await ghiSoNhip(env, { uid: nd.id, ten: nd.ten, zone, giay, kill: Math.max(0, kills.length - boQuaBai - boQuaMau - boQuaChet), cat: soGoc - kills.length + privateFarmDropped, cap: lvl, vang });
        if (groundClaims.length) {
          await groundDB(env);
          const commands = mutation.commands;
          for (const item of groundClaims) commands.push(raw.prepare("DELETE FROM ground_items WHERE id = ? AND item = ?").bind(item.id, item.item), chanNT(raw));
        }
        mutation.hero=hero;mutation.persist=true;
        tui = { exp, lvl, gold: hero.gold, bag: hero.bag, ...(hero.taskPc ? { taskPc: hero.taskPc } : {}), ...(hero.npcStates ? npcStateView(hero) : {}) };
      }
    }

  // Rương Thần Bí đang có ở bãi của người chơi (client vẽ NPC từ j.rtb — main.js applyServer)
  let rtb = null;
  {
    const slotRt = Number(body.o) | 0;
    const ds = RUONG.cho[String(zone)];
    if (ds && ds.length) {
      const ngayRt = new Date().toISOString().slice(0, 10);
      const daMo = await env.DB.prepare("SELECT ma FROM ruong_tb WHERE user_id = ? AND slot = ? AND ngay = ?")
        .bind(nd.id, slotRt, ngayRt).all();
      const moRoi = new Set((daMo.results || []).map((r) => Number(r.ma)));
      rtb = ds.map((p, i) => [zone * 100 + i, zone, p[0], p[1]]).filter((c) => !moRoi.has(c[0]));
    }
  }

    const id = env.PHONG.idFromName("zone-" + zone);
    const phong = env.PHONG.get(id);
    const sourceIdentity=await env.DB.raw.prepare('SELECT id FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slotNhip).first();
    if(!sourceIdentity||sourceIdentity.id!==rowNhip.id)return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
    const memoKey='nhip-room:'+slotNhip+':'+rowNhip.id;
    let roomReply=c.requestMemo?.get(memoKey);
    if(!roomReply){const r = await phong.fetch("https://phong/nhip", {
      method: "POST",
      headers:{Cookie:request.headers.get('Cookie')||''},
      body: JSON.stringify({ ten: nd.ten, tk: nd.ten, uid:nd.id, characterId:sourceIdentity?.id, o: body.o, zone, lvl: Math.max(1, Math.min(200, Number(mutation.hero.lvl) || 1)), tin: body.tin, mcv: sourceIdentity&&Array.isArray(body.mcv) ? body.mcv : null, ph: body.ph && typeof body.ph === "object" ? body.ph : null, chiso: chisoDmg, tb: await thongBaoGanDay(env) }),
    });
      if(!r.ok)throw new Error('room pulse unavailable: '+r.status);
      roomReply=await r.json();c.requestMemo?.set(memoKey,roomReply);
    }
    const j = structuredClone(roomReply);
    // quái chung / Săn Nhím: EXP do MÁY CHỦ cộng (client chỉ hiện tin) — kẹp 5.000/nhịp
    // Transient room responses are display data, never an authority to credit.
    delete j.pveKq;delete j.qcKq;delete j.qcLoot;delete j.snThuong;delete j.mcvKq;
    const claimed=await claimRoomRewards(env,nd.id,slotNhip,mutation);
    if(claimed) {
      const h=claimed.hero;tui={exp:h.exp,lvl:h.lvl,gold:h.gold,bag:h.bag,...(h.taskPc?{taskPc:h.taskPc}:{}),...(h.npcStates?npcStateView(h):{})};
      if(claimed.output.pveDeath)j.pveKq=claimed.output.pveDeath;
      if(claimed.output.qcKq) j.qcKq=claimed.output.qcKq;
      if(claimed.output.qcLoot){const loot=claimed.output.qcLoot,exp=j.qcKq||{kn:0,tin:[]};j.qcKq={...exp,tin:[...exp.tin,...loot.tin]};}
      if(claimed.ground?.length)datGui=[...(datGui||[]),...claimed.ground.filter(d=>d.z===zone)];
      if(claimed.output.mcvKq) j.mcvKq=claimed.output.mcvKq;
      if(claimed.output.snThuong) j.snThuong=claimed.output.snThuong.events.map(event=>({...event,len:0,mon:[],bai:37,tenBai:'Săn Nhím'}));
    }
    // ghim của quản trị: chỉ gửi khi mã khác mã client đang có (net.js ghId); bỏ ghim = mã mới với t rỗng
    const gh = await docCauHinh(env, "ghim");
    const ghOut = gh && gh.id && gh.id !== (Number(body.gh) || 0) ? { gh: { id: gh.id, t: gh.t || "" } } : {};
    const snapshot=await tradeSnapshot(env,nd.id,slotNhip),{hero:current,gd}=snapshot;
    const committedVersion=rowNhip.ver+(claimed?1:0);
    if(!current||snapshot.characterId!==rowNhip.id||!Number.isSafeInteger(snapshot.characterVersion)||snapshot.characterVersion<committedVersion)
      return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật','nhan-vat-da-thay-doi');
    // A later sort/trade may have consumed another drink after this pulse's
    // commit. Inventory, health and ACK must describe this one CID/version.
    if(tui||gd.id||body.tradeId||snapshot.characterVersion>committedVersion){
      tui={exp:current.exp,lvl:current.lvl,gold:current.gold,bag:current.bag,...(current.taskPc?{taskPc:current.taskPc}:{}),...(current.npcStates?npcStateView(current):{})};
      const health=current.srv?.mau;
      if(Number.isFinite(health?.hp)&&Number.isFinite(health?.mp)){
        const stats=tinhChiso(current);
        nhipBo={...nhipBo,hp:{hp:health.hp,mp:health.mp,hpMax:stats.hpMax,mpMax:stats.mpMax}};
      }
    }
    const projection=committedPresence(nd.id,slotNhip,snapshot,body.s);
    if(projection&&projection.characterId===rowNhip.id&&projection.zone===zone){
      try{
        const response=await phong.fetch('https://phong/hien-dien',{method:'POST',body:JSON.stringify(projection)});
        if(!response.ok)throw Error('presence projection rejected');
        const presence=await response.json();j.ai=presence.ai;j.online=presence.online;
      }catch{
        // Display synchronization must not turn a committed reward into a
        // failed pulse/replayed action. The next pulse retries the projection.
        console.error('presence-sync-failed');j.dongBoViTri=0;
        if(Array.isArray(j.ai))j.ai=j.ai.filter(actor=>actor.ten!==current.name);
      }
    }else{
      j.dongBoViTri=0;
      if(Array.isArray(j.ai))j.ai=j.ai.filter(actor=>actor.ten!==current?.name);
    }
    const ntc = await thuongChoNhip(env, nd.id, current);   // số đỏ nút Nhận thưởng: mọi phần thưởng đang chờ nhận (thuong-cho.js)
    return json({ ...j, ntc, ...(onlBao && onlBao.length ? { onlBao } : {}), buff: chieuBuff(current), gd, character:{cid:rowNhip.id,ver:snapshot.characterVersion,epoch:current.srv?.travelEpoch??0}, ...(position?{position:{...readPrivatePosition(current,rowNhip.id)}}:{}), drinks:drinkSnapshot(current,rowNhip.id), ...(nhat.length ? { nhat: pickupResult } : {}), ...(tui ? { tui } : {}), ...(nhipBo ? { nhipBo } : {}), ...(utKq ? { uyThac: utKq } : {}), ...(datGui && datGui.length ? { dat: datGui } : {}), ...(rtb ? { rtb } : {}), ...ghOut, online: j.online ?? 1 });
}

export async function chat(c) {
  const { request, env, nd } = c;
    const body = await request.json().catch(() => ({}));
    // Bãi do máy chủ quyết theo nhân vật trong D1, KHÔNG lấy body.zone: client (net.js:105)
    // không gửi zone nên trước đây mọi tin rơi vào "zone-0" (không ai đọc) và ai biết zone
    // cũng mở được DO tuỳ ý. Tin chỉ đi vào phòng của bãi nhân vật đang đứng.
    const slot = Number(body.o ?? 0);
    if (!Number.isInteger(slot) || slot < 0 || slot > 2) return loi(400, "Ô nhân vật không hợp lệ");
    const raw = env.DB.raw ?? env.DB;
    const rowNv = await raw.prepare("SELECT id, data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!rowNv) return loi(409, "Chưa có nhân vật ở ô này");
    let hero;
    try { hero = JSON.parse(rowNv.data); } catch { return loi(409, "Nhân vật chưa sẵn sàng — hãy vào lại"); }
    const zone = zoneNhanVat(hero);
    if (!Number.isInteger(zone) || !hopLeZone(zone)) return loi(400, "Bãi không hợp lệ", "bai-la");
    const chan = await chanViec(env, nd, "chat", { toiDa: 20, cuaMs: 10000 });
    if (chan) return chan;
    const chu = String(body.t ?? "").slice(0, 200);
    if (!chu.trim()) return loi(400, "Tin nhắn rỗng");
    const phong = env.PHONG.get(env.PHONG.idFromName("zone-" + zone));
    const r = await phong.fetch("https://phong/chat", {
      method: "POST",
      body: JSON.stringify({ ten: nd.ten, ch: String(body.ch ?? "chung").slice(0, 20), chu, zone }),
    });
    return json(await r.json());
}
