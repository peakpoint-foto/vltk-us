// Durable Object "Phong": hiện diện + chat + WebSocket. Phòng Viêm Đế / Tống Kim nằm ở viemde.js / tongkim.js.
import { json } from "../util.js";
import {realmPolicy,RealmPolicyError} from '../realm-policy.js';
import {roomActivityAllowed,roomMessageAllowed} from '../room-policy.js';
import { tinhChiso } from "../chiso.js";
import {dropLuck} from '../npc-luck.js';
import { VIEMDE } from "./viemde.js";
import { TONGKIM } from "./tongkim.js";
import {projectTkActor} from '../tongkim-actor.js';
import { BOSS_TG } from "./boss.js";
import { QUAI_CHUNG } from "./quai-chung.js";
import { SAN_NHIM } from "./san-nhim.js";
import { QUAI_CANH } from "./quai-canh.js";
import { PHONG_HOA } from "./phonghoa.js";
import PH_DATA from '../phong-hoa.json';
import { dongWs } from "../wslimit.js";
import { quaNhanh } from "../msgrate.js";
import { groundDB, cleanupExpiredGround } from "../dat-ben.js";
import {readGroundCohort} from '../ground-read-cohort.js';
import {applyCommittedPresence,presenceView} from '../committed-presence.js';
import { phienWsHopLe } from "../ws-session.js";
import { zoneNhanVat } from "../zone.js";
import {publishRoomRewards} from '../room-rewards.js';
import {vdEvent,loadVdMember} from './vd-storage.js';
import {takeRoomRewardNotice} from '../room-reward-budget.js';
import {loadQc,qcEvent,qcAlarm,migrateMcv} from './qc-storage.js';
import {readSnQuota} from './sn-quota.js';
import {snAttack} from './sn-admission.js';
import {qcActorEvent,authorizeQueuedActor} from './actor-event.js';
import {qcZoneEnabled} from '../quai-chung-rules.js';
const QC_MESSAGES=new Set(['qcVao','qcSinh','qcBo','qcd']);

import {privateBudgetRoom} from './private-budget.js';
import {privateFarmRoom,privateFarmAlarm} from './private-farm.js';

export class Phong {
  async alarm(){
    if(!this.env.REALM_ID){if(this.env.REALM_COMPAT!=='1')throw new RealmPolicyError('realm-config');}
    else realmPolicy(this.env);
    if(!await privateFarmAlarm(this))await qcAlarm(this);
  }
  // Realm deployments only open the activities the policy lists; legacy rooms keep everything.
  roomOpen(name){return !this.env.REALM_ID||roomActivityAllowed(this.env,name);}
  vdEvent(action,room){return vdEvent(this,action,room);}
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.nguoi = new Map(); // ten -> { zone, o, s, luc }
    this.tin = [];
    this.tinSeq = 0;                 // mã tin tăng dần (không lặp lại khi cắt bớt tin cũ)
    this.tbMax = 0;                  // thông báo quản trị đã đưa vào kênh chat của phòng này
    this.socks = new Set();          // kết nối WS (presence + phòng)
    this.phongVD = new Map();        // zone -> phòng Viêm Đế
    this.phongTK = new Map();        // bãi -> phòng Tống Kim
  }

  async fetch(request) {
    let realm=false;
    if(this.env.REALM_ID){
      try{realmPolicy(this.env);realm=true;}
      catch(error){if(!(error instanceof RealmPolicyError))throw error;return json({ma:error.code,loi:"Phiên bản game chưa được cấu hình."},503);}
    }else if(this.env.REALM_COMPAT!=='1')return json({ma:'realm-config',loi:'Phiên bản game chưa được cấu hình.'},503);
    const url = new URL(request.url);
    if(realm&&url.pathname.endsWith('/vd-ket')&&!roomActivityAllowed(this.env,'viem-de'))return json({ma:'activity-disabled',loi:'Hoạt động chưa mở trong bản thử nghiệm.'},503);
    if(url.pathname==='/hien-dien'){
      const result=applyCommittedPresence(this,await request.json().catch(()=>null));
      return result?json(result):json({loi:'Snapshot hiện diện không hợp lệ'},400);
    }
    if(url.pathname==='/private-budget')return privateBudgetRoom(this,request);
    if(url.pathname==='/private-farm')return privateFarmRoom(this,request);
    await loadQc(this);
    if (url.pathname.endsWith("/nhip")) {
      const body = await request.json().catch(() => ({}));
      if((body.zone|0)===Number(PH_DATA.bai))await PHONG_HOA.nap(this);
      if((body.zone|0)===53)await migrateMcv(this);
      let ten = String(body.ten || "");
      let uid = Number.isInteger(body.uid) ? body.uid : null;
      // Tên/uid cho trùm thế giới: nhịp không gửi tên — lấy từ hiện diện (cùng khóa với WS)
      for (const [k, v] of this.nguoi) {
        if (uid != null && v.uid === uid && v.o === (Number(body.o) | 0)) { if (!ten) ten = k; break; }
        if (uid == null && k === ten) { uid = v.uid; break; }
      }
      // Source/receipt processing runs before the character CAS. Only the
      // separate committed projection may publish the player's position.
      // sát thương QUÁI CẢNH gửi kèm nhịp (khi kênh tức thời chưa mở): máy chủ trừ máu + xếp thưởng
      if ((body.zone|0)===53 && Array.isArray(body.mcv)) {
        const g = { tk:body.tk, uid:body.uid, characterId:body.characterId, o:Number(body.o)|0, zone:53, transport:'http' };
        await qcActorEvent(this,g,request,async()=>{const seen=new Set();for (const r of body.mcv.slice(0, 40)) if (Array.isArray(r)){const u=Number(r[0])|0;if(seen.has(u))continue;seen.add(u);await QUAI_CANH.dam(this, g, { u, d: r[1] });}},{publish:true});
      }
      // PHONG HỎA: sát thương gửi kèm nhịp (dự phòng khi kênh tức thời đổi bãi/đứt) — máy chủ vẫn tự tính
      if ((body.zone | 0) === 580 && body.ph && Array.isArray(body.ph.d)) {
        await PHONG_HOA.dam(this, { ten, tk: body.tk || "", chiso: body.chiso ? { dmg: body.chiso } : null }, body.ph);
      }
      this.donRac();
      const {ai}=presenceView(this,body.zone|0,ten,body.uid,Number(body.o)|0);
      this.themThongBao(body.tb);
      const z = body.zone | 0;
      // Count is not a safe version: one item can replace another. Send a snapshot.
      const ground = await groundDB(this.env);
      await cleanupExpiredGround(ground);
      const ds=await readGroundCohort(ground,z,this.state);
      const dc = { v: Date.now(), ds };
      await qcEvent(this,()=>publishRoomRewards(this,ten));
      // Cấp dùng cho thưởng phải do worker gửi (nhip.js lấy từ D1); kẹp 1..200 phòng dữ liệu lạ.
      const lvlNhip = Math.max(1, Math.min(200, Number(body.lvl) || 1));
      const tg = BOSS_TG.tick(this, ten, body.zone | 0, lvlNhip, uid, Number(body.o) | 0);
      const sn = (body.zone|0)===37 ? await qcEvent(this,async()=>SAN_NHIM.tick(this, ten, 37, lvlNhip,await readSnQuota(this,{uid:body.uid,o:Number(body.o)|0,characterId:body.characterId,tk:body.tk||ten}))) : null;
      const mc = (body.zone|0)===53 ? await qcEvent(this,()=>QUAI_CANH.tick(this, ten, 53)) : null;
      const qcKq = await qcEvent(this,()=>takeRoomRewardNotice(this,'qcCho',ten));
      // trạng thái quái chung gửi kèm nhịp khi kênh tức thời chưa mở (client xin bằng qcVao)
      return json({ ai, tin: this.tinSau(body.tin), tinId: this.tinSeq, online: this.nguoi.size, ...(dc ? { dc } : {}), ...(qcKq ? { qcKq } : {}), ...(sn || {}), ...(mc || {}), ...(tg || {}) });
    }
    // Ownership transfers must go through the character + ground D1 transaction.
    if (url.pathname.endsWith("/dat") || url.pathname.endsWith("/nhat")) return json({ ok: 0 }, 410);
    if (url.pathname.endsWith("/chat")) {      const body = await request.json().catch(() => ({}));
      if (body.ten && body.chu) {
        this.guiTin({ zone: body.zone | 0, ch: String(body.ch || "chung").slice(0, 16),
                      ten: String(body.ten).slice(0, 24), t: String(body.chu).slice(0, 200) });
      }
      return json({ ok: true, tinId: this.tinSeq });
    }
    if (url.pathname.endsWith("/vd-ket")) {
      const body=await request.json().catch(()=>({}));
      return json(await this.vdEvent(async()=>{await loadVdMember(this,body.uid,body.slot);return this.ketQuaVD(body);}));
    }
    if (url.pathname.endsWith("/roi")) {
      const body = await request.json().catch(() => ({}));
      if (body.ten) this.nguoi.delete(String(body.ten));
      return json({ ok: true });
    }
    // Quản trị: đá một nhân vật đang chơi (đóng mọi kết nối WS của tên đó trong khu này)
    if (url.pathname.endsWith("/da")) {
      const body = await request.json().catch(() => ({}));
      const ten = String(body.ten || "");
      let n = 0;
      for (const sock of [...this.socks]) {
        if (sock.ten !== ten) continue;
        try { sock.ws.close(4001, "bi-da"); } catch { /* kết nối đã đóng */ }
        this.socks.delete(sock);
        n++;
      }
      if (ten) this.nguoi.delete(ten);
      return json({ ok: true, n });
    }
    // Quản trị: danh sách đang có mặt trong khu này
    if (url.pathname.endsWith("/online")) {
      return json({ ds: [...this.nguoi.entries()].map(([ten, v]) => ({ ten, zone: v.zone | 0, o: v.o | 0, luc: v.luc })) });
    }
    // WebSocket: giữ nguyên hành vi tối thiểu — nhận "vao" và chuyển tiếp tin
    const cap = request.headers.get("Upgrade");
    if (cap && cap.toLowerCase() === "websocket") {
      const uid = Number(request.headers.get('X-Uid')) || 0;
      const wsId = request.headers.get('X-Ws-Id') || '';
      if (!(await phienWsHopLe(request, this.env, uid, wsId, true))) return json({ ma: 'het-phien' }, 401);
      const roomZone = Number(url.searchParams.get("zone") || 0);
      if(roomZone===Number(PH_DATA.bai))await PHONG_HOA.nap(this);
      const { 0: client, 1: server } = new WebSocketPair();
      server.accept();
      // danh tính do Worker xác thực bằng cookie phiên (index.js) — không tin tên client tự khai
      const sock = { ws: server, ten: "", o: 0, zone: 0, roomZone, phong: null,
                     uid: Number(request.headers.get("X-Uid")) || 0, tk: request.headers.get("X-Tk") || "",
                     wsId: request.headers.get("X-Ws-Id") || "" };
      this.socks.add(sock);
      let closed = false, timer, pending = 0, queue = Promise.resolve();
      const detach = () => {
        this.roiPhongVD(sock); this.roiPhongTK(sock); PHONG_HOA.roi(this, sock);
        QUAI_CHUNG.roi(this, sock, sock.zone | 0);
      };
      const cleanup = () => {
        if (closed) return;
        closed = true;
        sock.closed = true;
        clearInterval(timer);
        this.socks.delete(sock);
        detach();
        // P2: dọn hiện diện ngay khi socket đóng (trước đây chỉ donRac sau 120 s).
        this.roiNguoi(sock);
        const released = dongWs(this.env, sock.uid, sock.wsId);
        if (this.state.waitUntil) this.state.waitUntil(released);
      };
      const close = (code, reason) => {
        cleanup();
        try { server.close(code, reason); } catch { /* already closed */ }
      };
      const processMessage = async (e) => {
        if (closed) return;
        // G6: mỗi kết nối tối đa 20 tin/giây — vượt thì đóng (chống bot làm tăng hoá đơn DO)
        // G6: chặn tin quá lớn trước khi JSON.parse (mỗi tin của client ≤ vài KB; 8 KB là trần rộng rãi)
        if (typeof e.data !== "string" || e.data.length > 8192) return;
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (!m || typeof m.t !== "string") return;
        if(realm&&!roomMessageAllowed(this.env,m.t)){try{server.send(JSON.stringify({t:'loi',ma:'activity-disabled',loi:'Hoạt động chưa mở trong bản thử nghiệm.'}));}catch{}return;}
        const queued=QC_MESSAGES.has(m.t)||m.t==='nst'||m.t==='mcv';
        if(queued){
          const onDenied=reason=>close(reason==='session'?4001:1008,reason==='session'?'het-phien':'da roi bai');
          if(QC_MESSAGES.has(m.t)){
            await qcActorEvent(this,sock,request,()=>{
              if(m.t==='qcVao')return QUAI_CHUNG.vao(this,sock,sock.zone);
              if(m.t==='qcSinh')return QUAI_CHUNG.sinh(this,sock.zone,m.ds,sock);
              if(m.t==='qcBo')return QUAI_CHUNG.bo(this,sock.zone,m.u,sock);
              return QUAI_CHUNG.dam(this,sock,sock.zone,m);
            },{track:qcZoneEnabled(sock.zone),onDenied,publish:m.t==='qcd'});
          }else if(m.t==='nst'&&sock.zone===37){
            await snAttack(this,sock,m,{beforeAdmit:()=>authorizeQueuedActor(this,sock,request,{onDenied})});
          }else if(m.t==='mcv'&&sock.zone===53){
            await migrateMcv(this);await qcActorEvent(this,sock,request,()=>QUAI_CANH.dam(this,sock,m),{onDenied,publish:true});
          }
          return;
        }
        if (!(await phienWsHopLe(request, this.env, sock.uid, sock.wsId))) { close(4001, 'het-phien'); return; }
        if (closed) return;
        if (m.t === "vao") { if (!(await this.vaoWS(sock, m))) close(1008, 'sai bai hoac nhan vat'); return; }
        // mọi tin phòng đều phải có danh tính do Worker xác thực (cookie phiên)
        if (!sock.uid || !sock.ten) {
          try { sock.ws.send(JSON.stringify({ t: "loi", ma: "chua-dang-nhap" })); } catch {}
          return;
        }
        if (!(await this.dungBaiWS(sock))) { close(1008, 'da roi bai'); return; }
        if ((m.t.startsWith('vd') && sock.zone !== 853) ||
            (m.t.startsWith('tk') && sock.zone !== 380) ||
            (m.t.startsWith('ph') && sock.zone !== 580)) return;
        // ---- phòng Viêm Đế Bảo Tàng (client: vadoi.js taoDoi + viemde.js)
        if (m.t === "vdVao") { await this.vdEvent(()=>this.vaoPhongVD(sock,m)); return; }
        if (m.t === "vdQaWave") { await this.vdEvent(()=>this.qaWaveVD(sock, m),sock.phong); return; }
        if (m.t === "vdd") { await this.vdEvent(()=>this.satThuongVD(sock, m),sock.phong); return; }
        if (m.t === "vdh") { await this.vdEvent(()=>this.viTriVD(sock, m),sock.phong); return; }
        if (m.t === "vdAn") { return; }
        // ---- phòng Tống Kim (client: tongkim.js — tkVao / tkn / tkh)
        if (m.t === "tkVao") { await this.vaoPhongTK(sock); return; }
        if (m.t === "tkn") { await this.satThuongTK(sock, m); return; }
        if (m.t === "tkh") { this.viTriTK(sock, m); return; }
        if (m.t === "tkd") { this.satThuongBinhTK(sock, m); return; }
        // ---- phòng Phong Hỏa Liên Thành (client: phonghoa.js — phVao / phd / phn / phAn)
        if (m.t === "phVao") { await this.vaoPhongPH(sock); return; }
        if (m.t === "phd") { await PHONG_HOA.dam(this, sock, m); return; }
        if (m.t === "phn") { PHONG_HOA.npc(this, sock, m); return; }
        if (m.t === "phAn") { return; }
        if (m.t === "phh") { return; }   // vị trí do chủ trận gửi; máy chủ không mô phỏng lại đường đi từng con
        // ---- trùm thế giới: client gửi phần sát thương đã đánh (bosstg.js tick 250 ms)
        if (m.t === "bst") { BOSS_TG.dam(this, sock, m); return; }
      };
      server.addEventListener('message', e => {
        if (closed) return;
        // Limit arrivals before asynchronous DB work; never allow an unbounded queue.
        if (quaNhanh(sock) || pending >= 20) { close(1008, 'qua nhieu tin'); return; }
        if (typeof e.data !== 'string' || e.data.length > 8192) { close(1009, 'tin qua lon'); return; }
        pending++;
        queue = queue.then(() => processMessage(e)).catch(() => close(1011, 'loi may chu')).finally(() => {
          pending--;
          // An in-flight join may have yielded before close. Remove any late membership.
          if (closed) detach();
        });
      });
      // Bounded idle revocation latency; late timers cannot resurrect expired leases.
      let checking = false;
      timer = setInterval(async () => {
        if (closed || checking) return;
        checking = true;
        try {
          if (!(await phienWsHopLe(request, this.env, sock.uid, sock.wsId, true))) close(4001, 'het-phien');
          else if (sock.ten && !(await this.dungBaiWS(sock, false))) close(1008, 'da roi bai');
        }
        finally { checking = false; }
      }, 30000);
      server.addEventListener('close', cleanup);
      server.addEventListener('error', () => close(1011, 'loi ket noi'));
      return new Response(null, { status: 101, webSocket: client });
    }
    return json({ ok: true, online: this.nguoi.size });
  }


  // "vao": tên nhân vật lấy từ D1 theo tài khoản đã xác thực + ô nhân vật (client không tự khai được tên người khác).
  // Bãi phải khớp cả nhân vật trong D1 và bãi của kết nối do Worker chọn.
  async vaoWS(sock, m) {
    if (!sock.uid || sock.closed) return false;
    const o = Number(m.o ?? 0), zone = Number(m.zone ?? m.z ?? m.s?.zone ?? sock.roomZone);
    if (!Number.isInteger(o) || o < 0 || o > 2 || !Number.isInteger(zone) || zone !== sock.roomZone) return false;
    // Một kết nối chỉ giữ một nhân vật: đổi ô cần nối lại để dọn hết thành viên cũ.
    if (sock.ten && sock.o !== o) return false;
    try {
      const row2 = await this.env.DB.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(sock.uid, o).first();
      const h = row2 ? JSON.parse(row2.data) : null;
      if (!h?.name || zoneNhanVat(h) !== zone || sock.closed || (sock.ten && sock.ten !== String(h.name))) return false;
      const chiso = tinhChiso(h);
      if(sock.characterId&&sock.characterId!==row2.id) return false;
      sock.characterId=row2.id;
      sock.o = o; sock.zone = zone; sock.ten = String(h.name); sock.chiso = chiso;
      sock.lootLuck=Math.min(255,dropLuck(h));
      sock.lootVersion=Number(row2.ver)||0;
      sock.skills = (h && h.skills) || {};   // chiêu đã học (server giữ) — chặn dùng chiêu chưa học khi PvP
      sock.fac = h && h.fac != null ? Number(h.fac) : null;
      // A closed TK activity must not project actors or deny the join itself.
      if(zone===380&&this.roomOpen('tong-kim')&&!projectTkActor(sock,row2,h,chiso))return false;
      sock.lvl = h ? Math.max(1, Number(h.lvl) || 1) : 1;   // cấp nhân vật (thưởng trùm thế giới)
    } catch { return false; }
    if (sock.closed) return false;
    // (1) Luật cũ: join tới muộn của nhân vật đã bị thay (characterId nhỏ hơn) không được đè
    // lên nhân vật mới đã publish hiện diện.
    if([...this.nguoi.values()].some(value=>value.uid===sock.uid&&value.o===sock.o&&value.characterId>sock.characterId))return false;
    // (2) Một nhân vật chỉ có một kết nối sống. So trên socket đang mở để socket vừa đóng không
    // chặn lần nối lại; trước đây không có kiểm này nên hai tab cùng nhân vật đều vào được.
    const cungO=[...this.socks].filter(s=>s!==sock&&!s.closed&&s.uid===sock.uid&&s.o===sock.o);
    if(cungO.some(s=>s.characterId===sock.characterId))return false;
    const previous=this.nguoi.get(sock.ten);
    const same=previous?.uid===sock.uid&&previous.o===sock.o&&previous.characterId===sock.characterId;
    this.nguoi.set(sock.ten,same?{...previous,luc:Date.now()}:
      {uid:sock.uid,o:sock.o,characterId:sock.characterId,ver:-1,zone:sock.zone,s:null,luc:Date.now()});
    // vào bãi Tống Kim: chủ động gửi "tkMo" (client chỉ gửi tkVao sau khi biết có trận)
    if (sock.zone === 380 && this.roomOpen('tong-kim')) await this.vaoPhongTK(sock);
    return !sock.closed;
  }
  async dungBaiWS(sock, refreshCombat = true) {
    try {
      const row = await this.env.DB.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(sock.uid, sock.o).first();
      const h = row ? JSON.parse(row.data) : null;
      if (sock.closed || !h || (sock.characterId && sock.characterId !== row.id)
        || String(h.name || '') !== sock.ten || zoneNhanVat(h) !== sock.zone || sock.zone !== sock.roomZone) return false;
      // Idle checks run outside the message queue and must never overwrite a
      // newer message snapshot with the result of an older delayed read.
      sock.lootLuck=Math.min(255,dropLuck(h));sock.lootVersion=Number(row.ver)||0;
      if (!refreshCombat) return true;
      // This row already gates every message. Refresh combat authority from that
      // same snapshot so changing gear or skills cannot retain join-time rights.
      const chiso = tinhChiso(h);
      sock.chiso = chiso;
      sock.skills = h.skills || {};
      sock.fac = h.fac != null ? Number(h.fac) : null;
      sock.lvl = Math.max(1, Number(h.lvl) || 1);
      // GO-C1: vị trí mới nhất từ snapshot D1 (server đã kiểm di chuyển) — dùng cho kiểm tầm Tống Kim.
      const vt = h.viTri;
      sock.viTri = vt && Number.isFinite(Number(vt.x)) && Number.isFinite(Number(vt.y)) && Number.isFinite(Number(vt.z))
        ? { x: Number(vt.x), y: Number(vt.y), z: Number(vt.z) } : null;
      return true;
    } catch { return false; }
  }
  // ---- Phong Hỏa Liên Thành (bãi 580): client gửi "phVao" mỗi giây khi ở trong bãi
  async vaoPhongPH(sock) {
    const s = await PHONG_HOA.vao(this, sock);
    if (sock.closed) { PHONG_HOA.roi(this, sock); return; }
    if (!s) return PHONG_HOA.baoKhong(this, sock, 1);
    if (!this.phChay) this.phChay = setInterval(() => {
      // G6: trận đã xong (hoặc quá hạn) thì xoá vòng để DO ngủ — không đốt GB-s khi bãi vắng
      if (PHONG_HOA.nenDung(PHONG_HOA.lay(this))) {
        clearInterval(this.phChay); this.phChay = null;
        if (this.phRoom && this.phRoom.ket) this.phRoom = null;
        return;
      }
      PHONG_HOA.tick(this); PHONG_HOA.phat(this);
    }, 1000);
    PHONG_HOA.phat(this);
    return s;
  }
  async tenNhanVat(uid, o) {
    const row = await this.env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(uid, o | 0).first();
    try { return row ? String(JSON.parse(row.data).name || "") : ""; } catch { return ""; }
  }

  // client có hai tên trường: ten/t (bản Cloudflare đầu tiên) và name/text (hud.chat của client)
  guiTin(m) {
    this.tin.push({ id: ++this.tinSeq, ...m, name: m.ten, text: m.t, luc: Date.now() });
    if (this.tin.length > 200) this.tin = this.tin.slice(-200);
  }
  // tin mới hơn mã client đã nhận; null = lần nhịp đầu (nhận các tin gần nhất)
  tinSau(cuoi) {
    if (cuoi == null) return this.tin.slice(-40);
    const id = Number(cuoi) || 0;
    if (id > this.tinSeq) return [];                       // mã của phòng khác / phòng vừa khởi động lại: đồng bộ ở nhịp sau
    return this.tin.filter((m) => m.id > id).slice(-40);
  }
  // thông báo của quản trị: mỗi phòng đưa vào kênh hệ thống đúng một lần (client hiện chữ vàng khi m.qt)
  themThongBao(ds) {
    for (const t of Array.isArray(ds) ? ds : []) {
      const id = Number(t && t.id) || 0, chu = String((t && t.chu) || "");
      if (!chu || id <= this.tbMax) continue;
      this.tbMax = id;
      this.guiTin({ zone: 0, ch: "CH_SYSTEM", ten: "", t: chu, qt: 1 });
    }
  }

  // P2: xoá bản ghi hiện diện của một socket vừa đóng. Chỉ xoá khi bản ghi còn đúng là
  // của socket này (uid/ô/characterId khớp) và không còn socket sống nào khác cùng
  // nhân vật + bãi — nếu không sẽ xoá oan hiện diện của nhân vật mới hoặc của kết nối
  // thứ hai hợp lệ. Trả 1 nếu có xoá.
  roiNguoi(sock) {
    if (!sock || !sock.ten) return 0;
    const entry = this.nguoi.get(sock.ten);
    if (!entry || entry.uid !== sock.uid || entry.o !== sock.o || entry.characterId !== sock.characterId) return 0;
    if ([...this.socks].some(s => s !== sock && !s.closed && s.ten === sock.ten && (s.zone | 0) === (sock.zone | 0))) return 0;
    this.nguoi.delete(sock.ten);
    return 1;
  }

  donRac() {
    const han = Date.now() - 120000;
    for (const [t, v] of this.nguoi) if (v.luc < han) this.nguoi.delete(t);
  }
}

Object.assign(Phong.prototype, VIEMDE, TONGKIM);


