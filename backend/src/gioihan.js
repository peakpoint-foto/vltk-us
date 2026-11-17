// Giới hạn chống gian lận mức nhẹ: chỉ chặn dữ liệu client gửi lên quá xa thực tế, không đụng người chơi bình thường.
// Mọi con số nằm ở đây để chỉnh một chỗ. Vượt giới hạn -> cắt về mức tối đa và ghi nhat_ky (tối đa 1 dòng/phút cho mỗi người + loại).
export const GH = {
  // /api/nhip: quái đã giết gửi kèm
  nhip: {
    killNen: 30,          // số kill luôn cho phép mỗi nhịp
    killMoiGiay: 5,       // cộng thêm theo số giây kể từ nhịp có kill trước
    giayToiDa: 120,       // tính tối đa 120 s kể từ nhịp trước
    giayLanDau: 30,       // chưa có nhịp trước (vào game) -> coi như 30 s
    vuotCapQuai: 10,      // cấp quái tính EXP tối đa = cấp nhân vật + 10
    chenhCapBai: 20,      // (web chọn, 11/11/2026) quái bãi cấp cố định cao hơn nhân vật quá 20 cấp: không EXP/rơi đồ (chặn cày bãi cao khi chưa đủ cấp)
    tiLeDacBiet: 0.25,    // kill đặc biệt (boss/tinh anh/sát thủ, hệ số EXP cao) tối đa 25% số kill cho phép
    dacBietNen: 3,        // + 3 kill đặc biệt mỗi nhịp
  },
  // nhịp lên cấp: số quái CÙNG CẤP phải giết để đầy một cấp = killNen + killMoiCap × cấp (1 quái = 1/số đó thanh EXP của cấp quái)
  // mặc định: cấp 1 ≈ 162 quái, cấp 50 ≈ 750, cấp 89 ≈ 1.220; tổng 1→90 ≈ 61.000 quái (≈ 34 giờ nếu 0,5 quái/giây — mục tiêu 1–2 tuần chơi buổi tối)
  exp: { killNen: 150, killMoiCap: 12 },
  // Rơi tiền từ quái (chuẩn hoá vòng 6, mục 5 P0): PC settings/droprate/npcdroprate*.ini [Main]
  // MoneyRate=4, MoneyScale=50. Engine chia lượt giữa tiền và đồ nằm trong jx_linux_y (không có trong
  // script) nên đây là hệ số web chọn, để một chỗ cho dễ chỉnh sau khi đo so_nhip.vang.
  // Mỗi lượt Treasure: cơ hội tiLe, số lượng = cấp quái × heSo × ngẫu nhiên [1-bien, 1+bien].
  roi: { tiLe: 0.04, heSo: 50, bien: 0.5,
    // Trang bị (Genre 0): tỉ lệ lấy từ bảng PC (drops-tb.json); ba hệ số dưới đây là phần engine không có
    // (xem backend/src/trangbi.js): lechCap = món được cao hơn cấp quái tối đa, xanh = tỉ lệ món có dòng xanh,
    // soDong = số dòng xanh ngẫu nhiên (1,3,5 tiền tố — 2,4,6 hậu tố).
    trangBi: { bat: 1, lechCap: 3, xanh: 0.15, soDong: [1, 3] },
  },
  // Bán đồ cho NPC: giá PC (backend/src/gia-mon.json, sinh từ settings/item/004) × heSo.
  // Cách engine JX trả lại bao nhiêu phần trăm không có trong script -> web chọn 25%; món không có
  // trong bảng giá (ms:/qk: của Kỳ Trân Các…) dùng mức cũ.
  ban: { heSo: 0.25, macDinh: 20 },
  // Sát thương PvP do máy chủ tính (backend/src/phong/tongkim.js satThuongCua): hệ số web chọn,
  // PC không có mô hình này. Đòn = trung bình dmg trong chiso × hệ số (chiêu / thường) × crit.
  pvp: { heSoChieu: 2.5, heSoThuong: 1, crit: 2, lechCanhBao: 0.4, lechBoDon: 3 },
  // Sát thương PvE (quái thường) do MÁY CHỦ ước lượng — backend/src/api/nhip.js. PC không có mô hình
  // này (engine tính sát thương phía client), nên đây là mức trần web chọn: mỗi nhịp máy chủ chỉ nhận
  // số quái có tổng máu ≤ dmgTb × donMoiGiay × heSoChieu × (1+dungSai) × max(giayNen, giây).
  // Quái vượt = "chưa chết theo số máy chủ" -> bỏ kill (không EXP, không rơi đồ).
  pve: { donMoiGiay: 2.5, heSoChieu: 60, dungSai: 1.5, giayNen: 30, hpMin: 0.5, hpMax: 5, dmgMin: 0.5, datToiDa: 200, datPhut: 15 },
  // TRÙM THẾ GIỚI (11/11/2026) — backend/src/phong/boss.js. Máu = máu quái mẫu (mobstats, cấp 95,
  // PC thật: phần lớn 1,8 triệu, mã 511 = 20 triệu — đã đối chiếu LevelScript, B16 11/11/2026; trước đây web ghi 12 triệu) × mauNhan; hồi sau hoiPhut; thưởng expPct nhu cầu cấp theo % sát thương.
  // tranBoi: mỗi gói `bst` (250 ms) chỉ nhận tối đa satThuongPvp(đòn crit) × tranBoi.
  btg: { mauNhan: 1, hoiPhut: 120, expPct: 0.03, gioToiDa: 3, tranBoi: 50, moiNguoi: 0.5, tran: 5 },
  // DI CHUYỂN (11/11/2026): máy chủ giữ mốc vị trí (hero.srv.vt) và kéo về khi quãng đường vượt
  // pxGiay × bien × giây + dungSai. Số web chọn (engine PC không có mô hình này ở server).
  diChuyen: { pxGiay: 600, bien: 2, dungSai: 400 },
  // MÁU / NỘI LỰC (11/11/2026): máy chủ giữ mốc (hero.srv.mau) và chặn hồi máu ảo.
  // hoiToiDa = % máu tối đa hồi được mỗi giây; matToiDa = % máu tối đa mất mỗi giây (client báo tụt nhanh hơn -> kẹp).
  hp: { hoiToiDa: 0.02, matToiDa: 0.35 },
  mp: { hoiToiDa: 0.02, matToiDa: 0.35 },
  // Existing Web REVIVE_HP=0.1 policy; not an inferred PC engine percentage.
  hoiSinh: { hp: 0.1, mp: 0.1 },
  // QUÁI CHUNG (11/11/2026) — backend/src/phong/quai-chung.js. Máu = máu quái mẫu (mobstats) × heSoMau
  // (quái đánh chung phải dai hơn quái thường); toiDa = số con tối đa một bãi.
  qc: { heSoMau: 10, toiDa: 60, cap: 8,
    // QCD là báo đòn gộp theo mục tiêu, chưa có mô hình chiêu/tốc đánh đầy đủ.
    // Trần web: tối đa8 báo đòn/giây/mục tiêu, burst2; tổng64/giây, burst16.
    // Giữ theo nhân vật trong DO, dùng chung socket và không reset khi nối lại.
    donMucGiay: 8, donMucBung: 2, donTongGiay: 64, donTongBung: 16,
    nguoiToiDa: 256, nganSachMs: 60000 },
  // SĂN NHÍM (11/11/2026) — backend/src/phong/san-nhim.js. Số web chọn (PC không có mô hình server):
  sn: { soCon: 6, cap: 60, phut: 30, nghiPhut: 60, toiDa: 3, expChia: 40, tpl: 12 },  // tpl 12 = "Nhím" (mẫu duy nhất client có)
  // NÂNG CHIÊU (11/11/2026) — backend/src/luyen.js. Mỗi cấp cần soLan × (cấp + 1) lần trúng chiêu;
  // web chọn (engine PC có bảng riêng, không mô hình hoá được ở server).
  luyen: { soLan: 120 },
  // CHẾT / HỒI SINH (11/11/2026): máy chủ quyết theo srv.mau. Chết phạt matExp × nhu cầu cấp,
  // nằm chờ phut phút mới được hồi sinh (client báo sống lại thì máy chủ đầy máu).
  chet: { phut: 3, matExp: 0.05 },
  // XEM ĐỒ NGƯỜI KHÁC (F2): phải cùng bãi và cách ≤ gan px theo vị trí MÁY CHỦ giữ (hero.srv.vt);
  // giayViTri = vị trí cũ hơn bao nhiêu giây thì không dùng; moiPhut = số lượt mỗi phút.
  // Engine PC kiểm "cùng bản đồ + đứng gần" phía server nên script không có số — ba số này web chọn.
  xemDo: { gan: 500, giayViTri: 180, moiPhut: 30 },
  // THƯỞNG GIỜ ONLINE (F3): đủ giay giây tích luỹ trong ngày thì nhận exp, tối đa toiDa lần/ngày;
  // cần cấp cap (PC: 150 hoặc đã chuyển sinh — web chưa có chuyển sinh nên chỉ kiểm cấp).
  // Script PC (script/bonus_onlinetime) quy định mốc 3600 s và 6 lần/ngày; EXP web chọn (EXP thuần).
  thuongOnl: { giay: 3600, toiDa: 6, exp: 15000000, cap: 150 },
  // PHÚC DUYÊN (F5) — PC script/global/fuyuan.lua: 1 điểm mỗi giờ online tích luỹ; nhận cần ≥ 2 giờ HỢP LỆ;
  // sau 4 giờ tổng thì cứ 2 giờ thêm bị trừ 1 giờ hợp lệ (chống treo máy cả ngày); tối đa 100 điểm/lần;
  // lần nhận thứ 2 trong ngày +2 điểm. Điểm ở hero.pd.diem, tiêu ở cửa hàng 93 (KTC.pd).
  phucDuyen: { moiDiem: 3600, toiThieu: 7200, toiDa: 100, giamSau: 14400, giamMoi: 7200, lan2: 2 },
  // BẢNG SĂN GIAN LẬN (F6) — viec quản trị `gian-lan`. Ngưỡng web chọn (PC không có bảng này):
  // mẫu so_nhip có kill/giây ≥ killGiayCao hoặc ≥ catNhieu kill bị cắt là "bất thường";
  // điểm nghi vấn = cảnh báo × diemCanhBao + mẫu × diemMau + tốc độ + cắt; ≥ diemCao thì vào danh sách nghi vấn.
  gianLan: { soNgay: 3, killGiayCao: 3, catNhieu: 5, diemCanhBao: 2, diemMau: 1, diemTocDo: 1, diemCat: 2, diemCao: 10 },
  // TỐ CÁO / BẠN BÈ / LỜI NHẮN / ĐIỂM DANH (F13–F16). Số web chọn (PC có giao diện nhưng engine giữ hạn mức;
  // script không có nên web tự đặt, ghi rõ ở luat-danh-muc.mjs).
  toCao: { cap: 10, toiDaNgay: 5, dai: 300 },
  banBe: { toiDa: 50 },
  loiNhan: { cap: 10, moiGio: 10, dai: 100, giuNgay: 7 },
  diemDanh: { vang: 1000, thuoc: 3, chuKy: 7 },
  // A: báo lỗi trong game (tối đa 5 lần/giờ/tài khoản; nội dung ≤ 1000 ký tự — kiểm ở api/baoloi.js)
  baoLoi: { moiGio: 5, dai: 1000 },
  // CHỢ TRỜI (G3): thuế sạp tính trên giá người bán niêm yết, người MUA trả thêm (client hiển thị
  // "Giá bán (gồm thuế)" + "Thuế suất"). PC: engine giữ thuế suất; web chọn 10% và gửi cho client qua luat().
  choTroi: { thue: 10 },
  // SÁT THỦ (G4) + PHONG LĂNG ĐỘ (G5). soLanRoi: mỗi boss sát thủ 8 lượt rơi (PC killer.txt);
  // phí thuyền và tầm đứng bến là web chọn (PC: engine, script không có số).
  satThu: { soLanRoi: 8, soLanTrang: 1 },
  // PHONG LĂNG ĐỘ (G5): chuyến thuyền theo máy chủ PC (fld_head.lua): báo danh 2 phút, tới bờ Bắc phút 25,
  // đầu lĩnh ở phút 3/9/16 (UPBOSS_TIME 9/27/48 nhịp 20 giây), 30 thủy tặc mỗi đợt (TNPC_THIEF_COUNT).
  pld: { gia: 2000, gan: 400, baoDanh: 2, capBo: 25, thuyTac: 30, songToiDa: 45, dauLinh: [3, 9, 16], dotThuyTac: [2] },
  // SỐ QUÁI MỖI BÃI (11/11/2026): máy chủ gửi `canBang.soQuai` (client mặc định 16 — người chơi
  // báo "spawn quá ít"). Chỉnh một chỗ, áp cho mọi bãi chưa có `canBang.bai[zone].soQuai`.
  quai: { soQuai: 40 },
  // QUÁI CẢNH (mcv) — backend/src/phong/quai-canh.js. Repo không có dữ liệu gốc; dựng tối thiểu:
  // mẫu quái từ boss-tg.json, toạ độ san-nhim.json (bãi 53), máu mob-hp × GH.qc.heSoMau.
  mcv: { soCon: 4, cap: 60, phut: 30, expChia: 30 },
  // PHONG HỎA LIÊN THÀNH (11/11/2026) — backend/src/phong/phonghoa.js. Dữ liệu quân lấy từ
  // assets/data/phong-hoa.json (đường đi, điểm sinh, mốc xe, mẫu quái); các mốc thời gian/điểm
  // KHÔNG có trong dữ liệu PC nên là web chọn (đã khai báo trong tools/chuan-hoa/luat-danh-muc.mjs).
  ph: {
    baoDanh: 30,        // giây báo danh trước khi khai chiến
    phut: 20,           // độ dài trận (phút) — client ghi "20 phút"
    diemMax: 15,        // điểm thủ thành để thắng
    dichThua: 10,       // số quân lọt cổng thì thua
    soQuan: 18,         // số quân địch mỗi đường (dữ liệu PC chỉ có điểm sinh, không có số đợt)
    giayLech: 1.5,      // giãn cách sinh giữa các quân trong một đường
    giayMoiDiem: 75,    // giây đi mỗi điểm đường (16 điểm ~ 20 phút = độ dài trận)
    giaySoai: 300,      // giây từ lúc mở trận đến khi chủ soái xuất trận
    giayRa: 60,         // giây ở lại sau khi kết thúc rồi về Biện Kinh
    cap: 90,            // cấp quân (PC: cấp vào trận)
    heSoMau: 1,         // nhân máu quân so với bảng mob-hp
    heSoSoai: 6,        // chủ soái trâu hơn quân thường
    heSoSatThuong: 13,  // nhân sát thương người chơi trong trận (mô hình chiso web nhỏ hơn PC nhiều lần)
    satThuongNpc: 2000, // trần sát thương quân giữ thành gây quân địch mỗi lần báo
    expMoiDiem: 200000, // EXP mỗi điểm thủ thành khi rời trận
    expMoiGiet: 20000,  // EXP mỗi quân hạ được
  },
  // NHIỆM VỤ NGÀY (11/11/2026) — backend/src/api/nhiemvu.js. PC không có dữ liệu nhiệm vụ trong repo,
  // nên đây là nhiệm vụ web: đánh `can` quái thường hôm nay, thưởng nhu cầu cấp ÷ chia.
  nv: { can: 30, chia: 10 },
  // PUT /api/nv/:slot: client lưu cả nhân vật mỗi 30 s
  luu: {
    capNen: 5,            // cấp tăng tối đa mỗi lần lưu
    capMoiPhut: 4,        // + 4 cấp mỗi phút kể từ lần lưu trước
    phutToiDa: 60,
    capToiDa: 200,
    vangCanhBao: 10_000_000, // vàng tăng một lần lưu hơn mức này (+50% số cũ) -> chỉ ghi nhật ký, không cắt
  },
  // phòng Viêm Đế / Tống Kim: sát thương client báo lên
  phong: {
    mucMau: 0.25,         // một mục sát thương tối đa 25% máu tối đa của mục tiêu
    mucToiThieu: 100_000, // …nhưng không thấp hơn mức này
    moiGiay: 1_500_000,   // sát thương trung bình tối đa mỗi giây của một kết nối
    bungNo: 3_000_000,    // tối đa dồn một lúc
    // GIỚI HẠN SỐ ĐÒN (kiểm phát hành 11/11/2026): trước đây 30.000 đòn trong MỘT thông điệp đều được tính tới trần sát thương/giây.
    donMucGiay: 8,        // đòn/giây tối đa lên MỘT mục tiêu (người chơi ~3–4 đòn/s, chiêu nhiều nhịp + dung sai)
    donMucBung: 24,       // dồn tối đa một lúc lên một mục tiêu
    donTongGiay: 60,      // đòn/giây tối đa cả kết nối (chiêu diện rộng đánh nhiều mục tiêu)
    donTongBung: 120,
    donMoiThongDiep: 200, // chỉ đọc tối đa 200 đòn mỗi thông điệp
  },
  // Viêm Đế (kiểm phát hành 11/11/2026, chủ dự án chọn): máu gốc 124,4 triệu cần ≥107 phút cho 8 người tối ưu (hạn 30 phút) ⇒ KHÔNG hoàn thành được.
  // Nhân 1/5,65 → ~22 triệu: 6–8 người đánh khoảng 20–25 phút. Web chọn (PC không công bố máu phòng này).
  vd: { heSoMau: 1 / 5.65 },
  nhatKyCachMs: 60_000,
};

const daGhi = new Map();   // "ten|loai" -> lần ghi cuối (trong isolate)
export function canhBao(env, ten, loai, chiTiet) {
  const now = Date.now(), khoa = ten + "|" + loai;
  if (now - (daGhi.get(khoa) || 0) < GH.nhatKyCachMs) return Promise.resolve();
  daGhi.set(khoa, now);
  if (daGhi.size > 2000) for (const [k, t] of daGhi) if (now - t > GH.nhatKyCachMs) daGhi.delete(k);
  try {
    // ghi cả nhat_ky (nhật ký chung) và canh_bao (bảng quản trị đọc nhanh — task 16)
    const chi = (ten + ": " + chiTiet).slice(0, 300);
    return Promise.resolve(env.DB.batch([
      env.DB.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))").bind("he-thong", "canh-bao:" + loai, chi),
      env.DB.prepare("INSERT INTO canh_bao (ten, loai, chi_tiet, luc) VALUES (?,?,?,datetime('now'))").bind(ten, loai, chi),
    ]).catch(() => {})).catch(() => {});
  } catch { return Promise.resolve(); }
}

// Sát thương một mục do client báo trong phòng: cắt theo máu tối đa mục tiêu và theo tốc độ trung bình của kết nối.
// Thùng token SỐ ĐÒN: mỗi mục tiêu một thùng + một thùng cả kết nối. Hết token => bỏ đòn (không sát thương).
export function choDon(env, sock, muc, now = Date.now()) {
  const P = GH.phong, g = sock.gd || (sock.gd = { t: now, tong: P.donTongBung, muc: new Map() });
  g.tong = Math.min(P.donTongBung, g.tong + Math.max(0, now - g.t) / 1000 * P.donTongGiay); g.t = now;
  const k = String(muc);
  let m = g.muc.get(k);
  if (!m) { if (g.muc.size >= 64) g.muc.delete(g.muc.keys().next().value); m = { tok: P.donMucBung, t: now }; g.muc.set(k, m); }
  m.tok = Math.min(P.donMucBung, m.tok + Math.max(0, now - m.t) / 1000 * P.donMucGiay); m.t = now;
  if (g.tong < 1 || m.tok < 1) { canhBao(env, sock.ten || "?", "don-nhanh", `vượt tốc độ đánh lên mục tiêu ${k}`); return false; }
  g.tong -= 1; m.tok -= 1;
  return true;
}

export function gioiHanSatThuong(env, sock, dmg, hpMax, muc) {
  const P = GH.phong, goc = Math.max(0, Number(dmg) || 0), now = Date.now();
  if (muc !== undefined && !choDon(env, sock, muc, now)) return 0;
  let d = Math.min(goc, Math.max(P.mucToiThieu, (Number(hpMax) || 0) * P.mucMau));
  const b = sock.gh || (sock.gh = { t: now, tok: P.bungNo });
  b.tok = Math.min(P.bungNo, b.tok + Math.max(0, now - b.t) / 1000 * P.moiGiay); b.t = now;
  if (d > b.tok) d = b.tok;
  b.tok -= d;
  if (d < goc) canhBao(env, sock.ten || "?", "sat-thuong", `báo ${Math.round(goc)} -> nhận ${Math.round(d)}`);
  return d;
}

// số quái cùng cấp cần giết để đầy một cấp L
export const killCanThiet = (L) => GH.exp.killNen + GH.exp.killMoiCap * Math.max(1, Number(L) || 1);
