// Endpoint /api/da-tau  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import { congExp } from "../thuong.js";
import DA_TAU from "../da-tau.json";
import DT_THUONG from "../da-tau-thuong.json";
import {chayNT,chanNT} from "../nguyentu.js";
import {activityOwner,activityWrite} from "../activity-schema.js";
import {nhanMon} from "../tui.js";
import {datauSchema} from "../datau-schema.js";
import { congNangDong } from "./npccongtrang.js";   // cụm 3: Năng Động (+1 / Dã Tẩu — chaoco.lua)

export async function daTau(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Dã Tẩu (net.js daTau(o,b): viec = mo | ds | nhan | tra | huy).
    // Nguồn dữ liệu: assets/data/da-tau.json → backend/src/da-tau.json (loại 1..6, trọng số r theo link).
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw = env.DB.raw;
    await datauSchema(raw);
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?")
      .bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại Dã Tẩu");
    const hero = JSON.parse(row.data);
    const lvl0 = Math.max(1, Number(hero.lvl) || 1);
    let lvl = lvl0;
    const ngay = new Date().toISOString().slice(0, 10);

    const linkCua = (l) => {
      let cap = DA_TAU.bac[0];
      for (const b of DA_TAU.bac) if (l >= b[0]) cap = b;
      return cap[1] + Math.floor(Math.random() * (cap[2] - cap[1] + 1));
    };
    const chon = (link, n) => {
      const ds = [];
      const loai = Object.keys(DA_TAU.nv);
      for (let i = 0; i < n; i++) {
        const loaiChon = loai[Math.floor(Math.random() * loai.length)];
        const pool = DA_TAU.nv[loaiChon].filter((q) => (q.r[Math.min(link - 1, 19)] || 0) > 0);
        if (!pool.length) continue;
        const tong = pool.reduce((s, q) => s + q.r[Math.min(link - 1, 19)], 0);
        let x = Math.random() * tong;
        let pick = pool[pool.length - 1];
        for (const q of pool) { x -= q.r[Math.min(link - 1, 19)]; if (x <= 0) { pick = q; break; } }
        ds.push({ id: pick.id, loai: Number(loaiChon), ten: pick.ten, link });
      }
      return ds;
    };
    const cuaToi = async () => {
      const st = await env.DB.prepare(
        "SELECT id, id_nv, loai, ten, link, trang_thai FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? ORDER BY id")
        .bind(nd.id, slot, ngay).all();
      return st.results || [];
    };
    const homNay = async () => {
      const st = await env.DB.prepare(
        "SELECT COUNT(*) AS nhan, SUM(CASE WHEN trang_thai = 2 THEN 1 ELSE 0 END) AS tra FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ?")
        .bind(nd.id, slot, ngay).first();
      return { nhan: (st && st.nhan) || 0, tra: (st && st.tra) || 0 };
    };

    if (viec === "mo" || viec === "ds") {
      return json({ ds: await cuaToi(), homNay: await homNay(), goiY: viec === "mo" ? chon(linkCua(lvl), 3) : [],
                    gioiHan: 50, nv: hero });
    }

    if (viec === "nhan") {
      const id = Number(body.id), loai = Number(body.loai);
      const template = DA_TAU.nv[String(loai)]?.find(q=>q.id===id);
      let range = DA_TAU.bac[0];
      for (const b of DA_TAU.bac) if (lvl >= b[0]) range = b;
      const link = body.link == null ? linkCua(lvl) : Number(body.link);
      if (!Number.isSafeInteger(id) || !Number.isInteger(loai) || !template || !Number.isInteger(link) || link < range[1] || link > range[2] || !(template.r[link-1] > 0)) return loi(409, "Nhiệm vụ hoặc cấp nhiệm vụ chưa hợp lệ với nhân vật");
      const ten = String(template.ten || ("Nhiệm vụ " + id)).slice(0,60);
      const da = await env.DB.prepare(
        "SELECT id FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND id_nv = ?").bind(nd.id, slot, ngay, id).first();
      if (da) return loi(409, "Đã nhận nhiệm vụ này hôm nay");
      const hn = await homNay();
      if (hn.nhan >= 50) return loi(409, "Đã đạt giới hạn 50 nhiệm vụ hôm nay");
      await chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), raw.prepare(
        "INSERT INTO da_tau (user_id,slot,character_id,id_nv,loai,ten,link,ngay,trang_thai,tao_luc) SELECT ?,?,?,?,?,?,?,?,1,datetime('now') " +
        "WHERE (SELECT COUNT(*) FROM da_tau WHERE user_id=? AND slot=? AND ngay=?)<50 AND NOT EXISTS (SELECT 1 FROM da_tau WHERE user_id=? AND slot=? AND ngay=? AND id_nv=?)")
        .bind(nd.id,slot,row.id,id,loai,ten,link,ngay,nd.id,slot,ngay,nd.id,slot,ngay,id), chanNT(raw)]);
      const st = await env.DB.prepare("SELECT id FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND id_nv = ?")
        .bind(nd.id, slot, ngay, id).first();
      return json({ ok: true, msg: "Đã nhận: " + ten, khoa: st ? st.id : null, ds: await cuaToi(), homNay: await homNay(), nv: hero });
    }

    if (viec === "tra") {
      const khoa = Number(body.khoa ?? body.id) | 0;
      const q = await env.DB.prepare(
        "SELECT id, ten, loai, trang_thai, character_id FROM da_tau WHERE id = ? AND user_id = ? AND slot = ? AND ngay = ?").bind(khoa, nd.id, slot, ngay).first();
      if (!q) return loi(409, "Không thấy nhiệm vụ đã nhận");
      if (q.character_id !== row.id) return loi(409, "Nhiệm vụ cũ cần đối soát chủ sở hữu — quyền thưởng được giữ lại");
      if (q.trang_thai !== 1) return loi(409, "Nhiệm vụ đã trả rồi");
      // Thưởng theo bảng thật của Dã Tẩu (backend/src/da-tau-thuong.json ← assets/data/da-tau.json):
      //   thuongVat  — 1 món mỗi nhiệm vụ, roll theo trọng số 1/giá trị (món rẻ phổ biến hơn)
      //   thuongMoc  — mốc tổng số nhiệm vụ đã trả (100, 200, … 7.900)
      //   thuongVong — mỗi 10 nhiệm vụ trong tuần 1 món, tối đa 10 món/tuần
      const grants = [];
      const them = (iid, n) => { grants.push({ k: "ms:" + iid, n }); return { u: iid, n }; };
      const hnay = new Date(Date.now() + 7 * 3600e3);
      const thuTrongTuan = (hnay.getUTCDay() + 6) % 7;            // 0 = thứ hai
      const tuanDau = new Date(hnay.getTime() - thuTrongTuan * 86400e3).toISOString().slice(0, 10) + " 00:00:00";
      const tongSt = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 2").bind(nd.id, slot).first();
      const soTong = Number((tongSt && tongSt.n) || 0) + 1;
      const tuanSt = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 2 AND tra_luc >= ?")
        .bind(nd.id, slot, tuanDau).first();
      const soTuan = Number((tuanSt && tuanSt.n) || 0) + 1;
      const drawKey = 'dt:'+nd.id+':'+slot+':'+row.id+':'+khoa;
      let draw = c.requestMemo?.get(drawKey);
      if (!draw) {
        let tongNghich = 0;
        for (const [, v] of DT_THUONG.vat) tongNghich += 1e12 / Math.max(1, v);
        let rc = Math.random() * tongNghich;
        let monVat = DT_THUONG.vat[0][0], giaVat = DT_THUONG.vat[0][1];
        for (const [id, v] of DT_THUONG.vat) {
          rc -= 1e12 / Math.max(1, v);
          if (rc <= 0) { monVat = id; giaVat = v; break; }
        }
        draw = { monVat, giaVat }; c.requestMemo?.set(drawKey, draw);
      }
      const {monVat,giaVat} = draw;
      const vat = them(monVat, 1);
      const gold = Math.max(1000, Math.round(giaVat / 100000));
      hero.gold = (Number(hero.gold) || 0) + gold;
      let moc = null, vong = null;
      for (const [m, id] of DT_THUONG.moc) if (m === soTong) moc = { moc: m, ...them(id, 1) };
      if (soTuan > 0 && soTuan % 10 === 0) {
        const chi = Math.min(DT_THUONG.vong.length, Math.floor(soTuan / 10)) - 1;
        const id = (DT_THUONG.vong[chi] || [])[0];
        if (id) vong = { so: soTuan, ...them(id, 1) };
      }
      for (const item of grants) if (!nhanMon(hero, item)) return loi(409, "Hành trang không đủ chỗ — nhiệm vụ và quyền thưởng được giữ lại");
      const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      const expT = Math.max(1, Math.round(need * 0.02));
      congExp(hero, expT);   // F0: một quy tắc lên cấp duy nhất (thuong.js)
      congNangDong(hero, 1);
      await chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row),
        raw.prepare("UPDATE da_tau SET trang_thai = 2, tra_luc = datetime('now') WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND ngay = ? AND trang_thai = 1")
          .bind(khoa,nd.id,slot,row.id,ngay), chanNT(raw),
        raw.prepare("INSERT INTO da_tau_thuong (user_id,slot,character_id,ngay,khoa,vat,gold,exp,moc,vong,luc) VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))")
          .bind(nd.id,slot,row.id,ngay,khoa,monVat,gold,expT,moc?moc.moc:null,vong?vong.so:null), chanNT(raw)]);
      return json({ ok: true, msg: "Đã trả nhiệm vụ " + q.ten,
                    thuong: { exp: expT, gold, vat, moc, vong, tong: soTong, tuan: soTuan },
                    ds: await cuaToi(), homNay: await homNay(), nv: hero });
    }

    if (viec === "huy") {
      const khoa = Number(body.khoa ?? body.id) | 0;
      const target = await raw.prepare("SELECT character_id FROM da_tau WHERE id=? AND user_id=? AND slot=? AND ngay=? AND trang_thai=1").bind(khoa,nd.id,slot,ngay).first();
      if (!target) return loi(409, "Không thấy nhiệm vụ đang làm ở ô này");
      if (target.character_id !== row.id) return loi(409, "Nhiệm vụ cũ cần đối soát chủ sở hữu — chưa thể hủy");
      await chayNT(raw, [...activityWrite(raw,nd.id,slot,hero,row),raw.prepare("DELETE FROM da_tau WHERE id=? AND user_id=? AND slot=? AND character_id=? AND ngay=? AND trang_thai=1")
        .bind(khoa,nd.id,slot,row.id,ngay),chanNT(raw)]);
      return json({ ok: true, msg: "Đã bỏ nhiệm vụ", ds: await cuaToi(), homNay: await homNay(), nv: hero });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
