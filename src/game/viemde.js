// Viêm Đế Bảo Tàng — phía trình duyệt (anh 04/11, 09/11 — may-chu/viem-de.js phòng, kênh tức thời Net.ws*; dựng theo Vượt Ải tổ đội: src/game/vadoi.js taoDoi dùng lại
// nguyên khối chạy quái chung của đội). Máy chủ gửi trạng thái phòng p như Vượt Ải + { ai (1–10; 11 trung tâm; 12 cuối), loai "quai" | "boss" | "no" | "cuoi", tam (giữa khu đang đánh), duong, veSau };
// q có thêm [.., st thấp, st cao, chính xác, né tránh] (main.js VdDoi.api.sinh).
//   ViemDe.tick() mỗi khung hình: dòng giữa trên (ải / còn bao nhiêu con / đếm giờ — như Vượt Ải), Trợ Thủ qua ải sau khi ải trước xong, hết giờ / xong -> hỏi máy chủ "ra"
//   ViemDe.goi(b) · xuLy(j) · thuong(r) · moBao(bb, b) · nhiemVu(ngay, CAM, XAM, XANH) · bamRoi()
import { Net } from "./net.js";
import { taoDoi } from "./vadoi.js";
import { ldist } from "./map.js";

export const VdDoi = taoDoi({ vao: "vdVao", dan: "vdd", vt: "vdh", an: "vdAn" });
export const laVd = (z) => !!z && z.kind === "viêm đế"; // bãi 853 Bảo tàng Viêm Đế (cong-cu/dung-viem-de.mjs) — không thuộc TOWN_KINDS / FARM_KINDS: không Xa phu, không về thành bằng Thổ Địa Phù
const TEN = "Bình Bình cô nương", TEN_HD = "Bảo tàng Viêm Đế";
const boMau = (t) => String(t).replace(/<color=?\w*>/g, "");

export const ViemDe = {
  api: null, // main.js gắn: { P, hero(), world(), NPCD(), GW(), applyServer, diPld, richText, pulsing(), zoneLoad(), giayMs, dungVat(b, them), MAU_KN }

  goi(b) {
    const A = this.api, h = A.hero(); if (!h) return;
    if(!Net.server&&b.viec==='vao')return A.travel({kind:'activity-enter',activity:'vd',...(b.test===1?{test:1}:{})}).catch(e=>{if(e.ma!=='het-phien')A.P.hud.canh(e.message);});
    if(!Net.server&&['ra','roi','chet'].includes(b.viec))return A.travel({kind:b.viec==='chet'?'revive':'activity-exit',activity:'vd'},{rest:b.viec==='chet'}).catch(e=>{if(e.ma!=='het-phien')A.P.hud.canh(e.message);});
    return Net.viemDe(h.slot | 0, b).then((j) => this.xuLy(j)).catch((e) => { if (e.ma !== "het-phien") A.P.hud.msg(e.message); });
  },
  xuLy(j) {
    const A = this.api, hud = A.P.hud, h = A.hero(), NPCD = A.NPCD(), GW = A.GW();
    if(A.applyServer(j)===false)return j;
    for (const t of j.tin || []) hud.msg(boMau(t));
    if (GW) GW.refresh(true);
    if (j.say && NPCD) NPCD.choose("msgsel", "InfoText", A.richText(j.say.text, h.name, TEN), j.say.opts.map(([nhan, viec, n]) => [nhan, viec ? () => this.goi({ viec, n }) : null]));
    if (j.talk && NPCD) NPCD.talk(j.talk.map((t) => A.richText(t, h.name, TEN)), 0, () => this.goi({ viec: "mo" }));
    if (j.di) A.diPld(j.di);
    return j;
  },
  // thưởng theo nhịp (main.js applyServer — vdKq): câu báo (đã kèm số kinh nghiệm), đồ rơi riêng của mình nằm đất ở chỗ boss chết
  thuong(r) {
    const A = this.api, w = A.world(), hud = A.P.hud;
    for (const t of r.tin || []) hud.msg(boMau(t), r.kn > 0 && /kinh nghiệm/.test(t) ? A.MAU_KN : undefined);
    if (w) for (const m of r.nhan || []) if (w.zone.id === m.z) w.drop(m.x, m.y, { g: m.g, item: m });
  },
  // Viêm Đế Bí Bảo (item\yandimibao.lua): khung chọn chìa của client
  moBao(bb, b) {
    const A = this.api, NPCD = A.NPCD(), h = A.hero(), o = [];
    if (bb.nhuY) o.push([`Sử dụng Chìa khóa như ý (có ${bb.nhuY})`, () => A.dungVat(b, { chon: "nhuY" })]);
    if (bb.vang) o.push([`Sử dụng Chìa khóa vàng (có ${bb.vang})`, () => A.dungVat(b, { chon: "vang" })]);
    o.push(["Đóng", null]);
    NPCD.choose("msgsel", "InfoText", A.richText("Sử dụng chìa khóa để mở rương:", h.name), o);
  },
  // dòng nhiệm vụ (main.js nhiemVuDs): đang trong bảo tàng -> ải / giờ, chữ xanh "Rời bảo tàng"
  nhiemVu(ngay, CAM, XAM, XANH) {
    const A = this.api, w = A.world(), h = A.hero(), V = h.vd, D = V && V.dang; if (!w || !laVd(w.zone) || !D || D.ket) return;
    const p = VdDoi.p && VdDoi.p.id === D.phong ? VdDoi.p : null;
    const vt = p ? (Date.now() + VdDoi.lech - p.bd) / 1000 : -1, con = p ? p.han - vt : 0;
    const dong = [p && vt >= 0 ? [[this.tenAi(p), CAM], [` · còn ${A.giayMs(con)}`]] : [["Chuẩn bị", CAM], [p ? ` · quái xuất hiện sau ${A.giayMs(-vt)}` : ""]], [[`Hôm nay ${V.luot}/${V.toiDa}`, XAM], [" · "], ["Rời bảo tàng", XANH, "vd:ra"]]];
    ngay.push({ k: "vd", ten: TEN_HD, phu: D.lenh ? "kinh nghiệm × 2" : "", dong, icon: "ms:1604", hom: [V.luot | 0, V.toiDa | 0], td: p ? [Math.max(0, p.dot - 1), p.tong] : null, trang: "lam" });
  },
  // "Rời bảo tàng" ở bảng nhiệm vụ: khung hỏi của game (không dùng khung trình duyệt)
  bamRoi() {
    const A = this.api, GW = A.GW(); if (!GW) return;
    GW.hoi("Rời khỏi bảo tàng Viêm Đế? Lượt này coi như kết thúc, <color=yellow>Hình nhân<color> trên người sẽ mất.").then((ok) => { if (ok) this.goi({ viec: "roi" }); });
  },
  tenAi(p) { return p.ai === 11 ? "Trung tâm · 4 boss Nộ" : p.ai === 12 ? "Lương Mi Nhi" : `Ải ${p.ai}/10`; },
  // chỗ quái (vài điểm trong tệp client nằm trên ô chặn): kéo về ô đi được gần nhất — mọi máy cùng công thức nên trùng nhau
  diem(w, x, y) { const M = w.map; if (M.walkable(x, y)) return [x, y]; const k = M.nearestCell(x, y, 8); return k >= 0 ? M.center(k) : [x, y]; },

  // "vdc": boss Nộ / Lương Mi Nhi ra chiêu vùng — máy chủ báo trước [tên chiêu, x, y, bán kính, sát thương, ms tới lúc nổ, choáng, chậm, tên boss];
  // tới lúc nổ máy mình xét mình có đứng trong vùng không rồi tự trừ máu (như mọi sát thương lên người chơi). Lỗi ở đây không được làm hỏng trận.
  chieu(m) {
    const A = this.api, w = A && A.world(); if (!w || !laVd(w.zone) || !m || !Array.isArray(m.c)) return;
    for (const c of m.c.slice(0, 8)) {
      const [ten, x, y, r, v, tre, cg, cm, boss] = c;
      if (!(r > 0)) continue;
      A.P.hud.msg(`${boMau(boss || "Boss")} ra chiêu ${boMau(ten || "")}! Tránh khỏi vùng báo hiệu.`, [255, 138, 128]);
      setTimeout(() => {
        try {
          if (A.world() !== w || !laVd(w.zone)) return;
          const p = w.player; if (!p || p.hp <= 0 || ldist(p.x, p.y, x, y) > r) return;
          const d = { v: Math.max(0, v | 0), crit: false };
          w.guard({ series: -1, curse: [] }, p, d);
          w.hit({ series: -1, vdRef: ten }, p, d.v > 0 ? d : { miss: true });
          if (cg > 0 && w.heroChoang) w.heroChoang(Math.min(27, cg));
          if (cm > 0 && w.heroCham) w.heroCham(Math.min(54, cm));
        } catch (e) { /* chiêu lỗi: bỏ qua */ }
      }, Math.max(0, Math.min(5000, tre | 0)));
    }
  },

  // mỗi khung hình (main.js — như vaTickDoi của Vượt Ải tổ đội)
  tick() {
    const A = this.api; if (!A) return;
    const w = A.world(); if (!w || !laVd(w.zone) || A.zoneLoad()) return;
    if(w.player.hp<=0)return;
    const hud = A.P.hud, h = A.hero(), V = h.vd, D = V && V.dang, S = w._vd || (w._vd = { ra: -1e9, phut: -1, ket: 0, dot: 0 }), bay = performance.now();
    const hoiRa = () => { if (bay - S.ra > 5000 && !A.pulsing()) { S.ra = bay; this.goi({ viec: "ra" }); } };
    VdDoi.tick();
    const p = D && VdDoi.p && VdDoi.p.id === D.phong && VdDoi.p.bai === w.zone.id ? VdDoi.p : null;
    if (!p) {
      if (!D || D.ket || VdDoi.het) { hud.setThuyen(`${TEN_HD} đã kết thúc`); return hoiRa(); } // het: máy chủ báo phòng không còn (tắt máy chủ / đã bị đưa ra)
      VdDoi.xin();
      return hud.setThuyen(`${TEN_HD} (tổ đội) — đang nối máy chủ…`);
    }
    const now = Date.now() + VdDoi.lech, con = p.han - (now - p.bd) / 1000, song = p.hp.filter((x) => x[1] > 0).length, ten = `${TEN_HD} · tổ đội ${p.tv.filter((x) => x[1]).length} người`;
    if (p.ket && p.ket.xong) {
      S.ket = S.ket || bay;
      const sau = (p.veSau || 30) - (bay - S.ket) / 1000;
      hud.setThuyen(`Đã hạ Lương Mi Nhi! Về Biện Kinh sau ${Math.max(0, Math.ceil(sau))} giây`);
      if (sau <= 0) hoiRa();
      return;
    }
    if (p.ket || con <= 0) { hud.setThuyen(`Hết giờ — ${TEN_HD} kết thúc`); return hoiRa(); }
    if (now < p.bd) return hud.setThuyen(`${ten}  ·  Chuẩn bị — quái xuất hiện sau ${A.giayMs((p.bd - now) / 1000)}`); // chưa tính 30 phút
    if (now < p.sinh) return hud.setThuyen(`${ten}  ·  ${p.loai === "cuoi" ? "Lương Mi Nhi xuất hiện" : `Ải ${p.ai} xuất hiện`} sau ${Math.ceil((p.sinh - now) / 1000)} giây  ·  ${A.giayMs(con)}`);
    if (S.dot !== p.dot) {
      S.dot = p.dot;
      if (p.loai === "cuoi") hud.msg("Lương Mi Nhi tại nơi sâu thẳm nhất của bảo tàng Viêm Đế đã được gọi ra");
    }
    if (w.auto) w.neo = [p.tam[0], p.tam[1]]; // Trợ Thủ "quanh chỗ bật tự đánh": khu đang đánh (tự về neo thì cũng là khu đang có quái)
    const phut = Math.floor((p.han - con) / 60);
    if (phut > S.phut) { if (S.phut >= 0 && phut % 5 === 0) hud.msg(`Vượt ải bảo tàng viêm đế còn ${Math.floor((p.han - phut * 60) / 60)} phút.`); S.phut = phut; }
    hud.setThuyen(`${this.tenAi(p)}  ·  ${p.loai === "quai" ? "đệ tử" : "boss"} còn ${song} con  ·  ${A.giayMs(con)}`);
    // Trợ Thủ (anh 04/11): tự đánh trong bảo tàng, hết quái gần đó thì đi sang khu đang có quái (không tự báo danh)
    const pl = w.player;
    if (w.auto && pl.hp > 0 && !w.resting && !pl.goal && !pl.target) {
      const gan = w.mobs.some((m) => m.alive && m.vd && ldist(pl.x, pl.y, m.x, m.y) <= 700);
      if (!gan && ldist(pl.x, pl.y, p.tam[0], p.tam[1]) > 300) w.walkTo(p.tam[0], p.tam[1]);
    }
  },
};
