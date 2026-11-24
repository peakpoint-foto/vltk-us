// Endpoint /api/da-tau  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import { congExp } from "../thuong.js";
import DA_TAU from "../da-tau.json";
import DT_THUONG from "../da-tau-thuong.json";
import { congNangDong } from "./npccongtrang.js";   // cụm 3: Năng Động (+1 / Dã Tẩu — chaoco.lua)
import {daTauSchema} from '../da-tau-schema.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT,chanNT} from '../nguyentu.js';
import {nhanMon} from '../tui.js';
import DELIVERY from '../da-tau-delivery.json';

export async function daTau(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Dã Tẩu (net.js daTau(o,b): viec = mo | ds | nhan | tra | huy).
    // Nguồn dữ liệu: assets/data/da-tau.json → backend/src/da-tau.json (loại 1..6, trọng số r theo link).
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = body.o??0;
    if(!Number.isInteger(slot)||slot<0||slot>2)return loi(400,'Ô nhân vật không hợp lệ');
    const raw=env.DB.raw;
    await daTauSchema(raw);
    const row = await raw.prepare("SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?")
      .bind(nd.id, slot).first();
    if (!row||!activityOwner(c,row,slot)) return loi(409, "Chưa có nhân vật ở ô này");
    const hero = JSON.parse(row.data);
    const lvl0 = Math.max(1, Number(hero.lvl) || 1);
    let lvl = lvl0;
    const ngay = new Date().toISOString().slice(0, 10);

    const linkCua = (l) => {
      let cap = DA_TAU.bac[0];
      for (const b of DA_TAU.bac) if (l >= b[0]) cap = b;
      const supported=[];for(let link=cap[1];link<=cap[2];link++)if(DA_TAU.nv[1].some(q=>q.r[link-1]>0))supported.push(link);
      return supported.length?supported[Math.floor(Math.random()*supported.length)]:null;
    };
    const chon = (link, n) => {
      if(link===null)return [];
      const ds = [];
      // Only the source buy/deliver objectives have a verified web item predicate.
      const loai = ['1'];
      for (let i = 0; i < n; i++) {
        const loaiChon = loai[Math.floor(Math.random() * loai.length)];
        const pool = DA_TAU.nv[loaiChon].filter((q) => (q.r[Math.min(link - 1, 19)] || 0) > 0);
        if (!pool.length) continue;
        const tong = pool.reduce((s, q) => s + q.r[Math.min(link - 1, 19)], 0);
        let x = Math.random() * tong;
        let pick = pool[pool.length - 1];
        for (const q of pool) { x -= q.r[Math.min(link - 1, 19)]; if (x <= 0) { pick = q; break; } }
        ds.push({ id: pick.id, loai: Number(loaiChon), ten: pick.ten,s:DELIVERY.items[pick.id].s, link });
      }
      return ds;
    };
    const cuaToi = async () => {
      const st = await env.DB.prepare(
        "SELECT id, id_nv, loai, ten, link, trang_thai FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? ORDER BY id")
        .bind(nd.id, slot, ngay).all();
      return (st.results || []).map(q=>({...q,s:DELIVERY.items[q.id_nv]?.s}));
    };
    const homNay = async () => {
      const st = await env.DB.prepare(
        "SELECT COUNT(*) AS nhan, SUM(CASE WHEN trang_thai = 2 THEN 1 ELSE 0 END) AS tra FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ?")
        .bind(nd.id, slot, ngay).first();
      return { nhan: (st && st.nhan) || 0, tra: (st && st.tra) || 0 };
    };
    const tongDaTra=async()=>Number((await env.DB.prepare('SELECT COUNT(*) AS n FROM da_tau WHERE user_id=? AND slot=? AND trang_thai=2').bind(nd.id,slot).first())?.n)||0;

    if (viec === "mo" || viec === "ds") {
      const ds=await cuaToi(),taken=new Set(ds.map(q=>q.id_nv));
      return json({ ds, homNay: await homNay(),tong:await tongDaTra(), goiY: viec === "mo" ? chon(linkCua(lvl), 12).filter((q,i,all)=>!taken.has(q.id)&&all.findIndex(x=>x.id===q.id)===i).slice(0,3) : [],
                    gioiHan: 50, nv: hero });
    }

    if (viec === "nhan") {
      const id=body.id,loai=body.loai,link=body.link;
      const task=loai===1&&DA_TAU.nv[1].find(q=>q.id===id);
      if(!task||!Number.isInteger(id)||!Number.isInteger(link))return loi(400,'Nhiệm vụ không được hỗ trợ');
      let rank=DA_TAU.bac[0];for(const r of DA_TAU.bac)if(lvl>=r[0])rank=r;
      if(link<rank[1]||link>rank[2]||!(task.r[link-1]>0))return loi(409,'Nhiệm vụ không phù hợp cấp hiện tại');
      const ten=task.ten;
      const da = await env.DB.prepare(
        "SELECT id FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND id_nv = ?").bind(nd.id, slot, ngay, id).first();
      if (da) return loi(409, "Đã nhận nhiệm vụ này hôm nay");
      const hn = await homNay();
      if (hn.nhan >= 50) return loi(409, "Đã đạt giới hạn 50 nhiệm vụ hôm nay");
      const result=await raw.prepare(
        "INSERT INTO da_tau (user_id,slot,id_nv,loai,ten,link,ngay,trang_thai,tao_luc) SELECT ?,?,?,?,?,?,?,1,datetime('now') WHERE NOT EXISTS(SELECT 1 FROM da_tau WHERE user_id=? AND slot=? AND ngay=? AND (trang_thai=1 OR id_nv=?)) AND (SELECT COUNT(*) FROM da_tau WHERE user_id=? AND slot=? AND ngay=?)<50 AND EXISTS(SELECT 1 FROM characters WHERE user_id=? AND slot=? AND id=?)")
        .bind(nd.id,slot,id,loai,ten,link,ngay,nd.id,slot,ngay,id,nd.id,slot,ngay,nd.id,slot,row.id).run();
      if(result.meta?.changes!==1)return loi(409,'Hãy hoàn thành hoặc bỏ nhiệm vụ đang nhận');
      const st = await env.DB.prepare("SELECT id FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND id_nv = ?")
        .bind(nd.id, slot, ngay, id).first();
      return json({ ok: true, msg: "Đã nhận: " + ten, khoa: st ? st.id : null, ds: await cuaToi(), homNay: await homNay(),tong:await tongDaTra(), nv: hero });
    }

    if (viec === "tra") {
      const khoa = Number(body.khoa ?? body.id) | 0;
      const q = await env.DB.prepare(
        "SELECT id,id_nv,ten,loai,trang_thai FROM da_tau WHERE id = ? AND user_id = ? AND slot = ? AND ngay = ?").bind(khoa, nd.id,slot, ngay).first();
      if (!q||q.trang_thai!==1) return loi(409, "Không thấy nhiệm vụ đang nhận");
      const task=q.loai===1&&DA_TAU.nv[1].find(t=>t.id===q.id_nv);
      if(!task)return loi(409,'Nhiệm vụ này chưa có cách kiểm tra hoàn thành trên web');
      let bag=Array.isArray(hero.bag)?structuredClone(hero.bag):[];
      const requirement=DELIVERY.items[task.id];
      if(!requirement||requirement.k!==task.ten)return loi(409,'Yêu cầu vật phẩm chưa được xác minh');
      const delivery=bag.find(b=>b?.k===requirement.k&&b.s===requirement.s&&Number(b.n)>=1);
      if(!delivery)return loi(409,'Hãy mang đủ vật phẩm nhiệm vụ trong hành trang');
      delivery.n--;if(!delivery.n)bag.splice(bag.indexOf(delivery),1);
      if(bag.length>116)return loi(409,'Hãy để trống ít nhất 4 ô hành trang để nhận thưởng');
      // Thưởng theo bảng thật của Dã Tẩu (backend/src/da-tau-thuong.json ← assets/data/da-tau.json):
      //   thuongVat  — 1 món mỗi nhiệm vụ, roll theo trọng số 1/giá trị (món rẻ phổ biến hơn)
      //   thuongMoc  — mốc tổng số nhiệm vụ đã trả (100, 200, … 7.900)
      //   thuongVong — mỗi 10 nhiệm vụ trong tuần 1 món, tối đa 10 món/tuần
      let full=false;
      const them = (k, n) => {
        const inventory={...hero,bag};
        if(!nhanMon(inventory,{k,n})){full=true;return null;}
        bag=inventory.bag;
        return {k,n};
      };
      const bayGio = Date.now();
      const traLuc = new Date(bayGio).toISOString().slice(0, 19).replace("T", " ");
      const hnay = new Date(bayGio + 7 * 3600e3);
      const thuTrongTuan = (hnay.getUTCDay() + 6) % 7;            // 0 = thứ hai
      const tuanDau = new Date(Date.UTC(hnay.getUTCFullYear(), hnay.getUTCMonth(), hnay.getUTCDate() - thuTrongTuan) - 7 * 3600e3).toISOString().slice(0, 19).replace("T", " ");
      const tongSt = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 2").bind(nd.id, slot).first();
      const soTong = ((tongSt && tongSt.n) || 0)+1;
      const tuanSt = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 2 AND tra_luc >= ?")
        .bind(nd.id, slot, tuanDau).first();
      const soTuan = ((tuanSt && tuanSt.n) || 0)+1;
      let tongNghich = 0;
      for (const [, v] of DT_THUONG.vat) tongNghich += 1e12 / Math.max(1, v);
      let rc = Math.random() * tongNghich;
      let monVat = DT_THUONG.vat[0][0], giaVat = DT_THUONG.vat[0][1];
      for (const [id, v] of DT_THUONG.vat) {
        rc -= 1e12 / Math.max(1, v);
        if (rc <= 0) { monVat = id; giaVat = v; break; }
      }
      const vat = them('ms:'+monVat, 1);
      const gold = Math.max(1000, Math.round(giaVat / 100000));
      hero.gold = (Number(hero.gold) || 0) + gold;
      let moc = null, vong = null;
      for (const [m, id] of DT_THUONG.moc) if (m === soTong) moc = { moc: m, ...them('ms:'+id, 1) };
      if (soTuan > 0 && soTuan % 10 === 0 && soTuan <= DT_THUONG.vong.length * 10) {
        const chi = soTuan / 10 - 1;
        const id = (DT_THUONG.vong[chi] || [])[0];
        if (id) vong = { so: soTuan, ...them('qk:'+id, 1) };
      }
      if(full)return loi(409,'Hành trang không còn đủ chỗ nhận thưởng');
      const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      const expT = Math.max(1, Math.round(need * 0.02));
      congExp(hero, expT);   // F0: một quy tắc lên cấp duy nhất (thuong.js)
      congNangDong(hero, 1);
      hero.bag = bag.slice(0, 120);
      await chayNT(raw,[
        raw.prepare("UPDATE da_tau SET trang_thai=2,tra_luc=? WHERE id=? AND user_id=? AND slot=? AND trang_thai=1").bind(traLuc,khoa,nd.id,slot),chanNT(raw),
        ...activityWrite(raw,nd.id,slot,hero,row),
        raw.prepare(
        "INSERT INTO da_tau_thuong (user_id, slot, ngay, khoa, vat, gold, exp, moc, vong, luc) " +
        "VALUES (?,?,?,?,?,?,?,?,?,?)")
        .bind(nd.id, slot, ngay, khoa, monVat, gold, expT, moc ? moc.moc : null, vong ? vong.so : null, traLuc)]);
      return json({ ok: true, msg: "Đã trả nhiệm vụ " + q.ten,
                    thuong: { exp: expT, gold, vat, moc, vong, tong: soTong, tuan: soTuan },
                    ds: await cuaToi(), homNay: await homNay(),tong:await tongDaTra(), nv: hero });
    }

    if (viec === "huy") {
      const khoa = Number(body.khoa ?? body.id) | 0;
      const canceled=await env.DB.prepare("UPDATE da_tau SET trang_thai=3 WHERE id = ? AND user_id = ? AND slot = ? AND ngay = ? AND trang_thai = 1")
        .bind(khoa, nd.id,slot, ngay).run();
      if(canceled.meta?.changes!==1)return loi(409,'Không thấy nhiệm vụ đang nhận');
      return json({ ok: true, msg: "Đã bỏ nhiệm vụ", ds: await cuaToi(), homNay: await homNay(),tong:await tongDaTra(), nv: hero });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
