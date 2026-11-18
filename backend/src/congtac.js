// CÔNG TẮC TÍNH NĂNG (F1): bật/tắt từng tính năng mới mà không phải deploy.
// Lưu ở bảng cau_hinh, khoá "cong_tac" = JSON { "<tên>": true|false }. KHÔNG có khoá = BẬT (mặc định).
// index.js kiểm trước khi gọi handler -> tắt thì trả 503 "Tính năng đang tắt".
// Quản trị đổi qua POST /api/quan-tri/cong-tac {ten, bat} (ghi nhat_ky).
import { docCauHinh, nhoCauHinh } from "./cauhinh.js";
import { damBaoBang } from "./schema.js";

// Tên công tắc -> nhãn hiện ở bảng quản trị. Thêm tính năng mới thì thêm một dòng ở đây.
export const CONG_TAC = {
  "thuong-dn": "Thưởng đăng nhập 42 ngày",
  "thuong-online": "Thưởng giờ online (F3)",
  "thuong-cap": "Thưởng thăng cấp (F4)",
  "tan-thu": "Túi hỗ trợ tân thủ",
  "phuc-duyen": "Phúc duyên (F5)",
  "xem-do": "Xem đồ người khác (F2)",
  "lich-su": "Lịch sử giao dịch (F7)",
  "thong-bao-hen": "Thông báo hẹn giờ (F8)",
  "gian-lan": "Bảng săn gian lận (F6)",
  "tom-tat-phien": "Tóm tắt phiên (F9)",
  "thong-ke": "Thống kê 7 ngày (F10)",
  "nhac-hoat-dong": "Nhắc hoạt động (F11)",
  "to-cao": "Tố cáo người chơi (F13)",
  "ban-be": "Bạn bè (F14)",
  "loi-nhan": "Lời nhắn ngoại tuyến (F15)",
  "diem-danh": "Điểm danh hằng ngày (F16)",
  "uy-thac": "Ủy thác (treo máy ở máy chủ khi vắng mặt)",
  "bao-loi": "Báo lỗi trong game",
  "npc-hang": "Hàng NPC Tương Dương",
  "npc-cong-trang": "Công Trạng Quan + Cột Cờ",
  "npc-su-kien": "NPC sự kiện tháng",
  "bang": "Bang hội người chơi",
  "cong-thanh": "Công Thành Quan",
  "npc-kim-hoang": "Thợ Kim Hoàng + phân tách",
  "npc-tay-luyen": "Tẩy luyện đồ xanh",
  "npc-huyen-tinh": "Ghép Huyền Tinh",
  "npc-vang": "Trang bị vàng 3 bậc",
};

// Công tắc MẶC ĐỊNH TẮT: không khai = tắt, chỉ bật khi quản trị bật (khoá = true).
// Nhóm kinh tế/NPC phải fail-closed: DB lỗi hoặc thiếu khoá không được tự mở.
export const MAC_DINH_TAT = new Set([
  "uy-thac", "thuong-dn", "thuong-online", "thuong-cap", "tan-thu",
  "phuc-duyen", "diem-danh", "npc-hang", "npc-cong-trang", "npc-su-kien",
  "bang", "cong-thanh", "npc-kim-hoang", "npc-tay-luyen", "npc-huyen-tinh",
  "npc-vang",
]);
const batMacDinh = (ten) => !MAC_DINH_TAT.has(ten);
export const dangBat = (ct, ten) => {
  if (!ct || typeof ct !== "object" || Array.isArray(ct)) return false;
  return MAC_DINH_TAT.has(ten) ? ct[ten] === true : ct[ten] !== false;
};

export async function docCongTac(env) {
  try {
    const ct = await docCauHinh(env, "cong_tac", { strict: true });
    return ct && typeof ct === "object" && !Array.isArray(ct) ? ct : {};
  } catch { return null; }
}

// Tính năng `ten` đang mở? Không khai = mở. Giá trị lạ (chuỗi, số) cũng coi là mở trừ khi đúng `false`.
export async function dangMo(env, ten) {
  return dangBat(await docCongTac(env), ten);
}

// R9: đọc-sửa-ghi có SO SÁNH GIÁ TRỊ CŨ (CAS) thay vì ghi đè.
// Hai quản trị bật/tắt cùng lúc: một người thắng, người kia đọc lại rồi áp tiếp — không mất thay đổi.
// Khoá `cong_tac` hỏng (không phải JSON object) thì TỪ CHỐI ghi, không reset về mặc định.
const SO_LAN_CAS = 6;
const loiCas = (ma) => Object.assign(new Error(ma), { ma });

function rawCua(env) {
  const db = env && env.DB;
  if (db && db.raw && typeof db.raw.batch === "function") return db.raw;
  return db;
}

export async function datCongTac(env, ten, bat) {
  await damBaoBang(env);
  const raw = rawCua(env);
  for (let lan = 0; lan < SO_LAN_CAS; lan++) {
    const row = await raw.prepare("SELECT gia FROM cau_hinh WHERE khoa = 'cong_tac'").first();
    const cu = row ? (row.gia == null ? null : String(row.gia)) : null;
    let ct;
    if (!row) ct = {};                                   // chưa có dòng: lần ghi đầu
    else {
      // Dòng đã tồn tại mà rỗng/NULL/không phải JSON object = khoá hỏng → KHÔNG ghi đè.
      if (cu === null || cu === "") throw loiCas("cong-tac-hong");
      try { ct = JSON.parse(cu); } catch { throw loiCas("cong-tac-hong"); }
      if (!ct || typeof ct !== "object" || Array.isArray(ct)) throw loiCas("cong-tac-hong");
    }
    const moi = { ...ct };
    if (batMacDinh(ten)) { if (bat) delete moi[ten]; else moi[ten] = false; }   // bật = xoá khoá (gọn, mặc định là bật)
    else if (bat) moi[ten] = true; else delete moi[ten];                       // mặc định tắt: bật = ghi true
    const gia = JSON.stringify(moi);
    const r = !row
      ? await raw.prepare("INSERT INTO cau_hinh (khoa, gia) VALUES ('cong_tac', ?) ON CONFLICT(khoa) DO NOTHING").bind(gia).run()
      : await raw.prepare("UPDATE cau_hinh SET gia = ? WHERE khoa = 'cong_tac' AND gia = ?").bind(gia, cu).run();
    if (r && r.meta && Number(r.meta.changes) === 1) { nhoCauHinh("cong_tac", moi); return moi; }
  }
  throw loiCas("cong-tac-cas");
}

// Trạng thái đủ để hiện ở bảng quản trị
export async function dsCongTac(env) {
  const ct = await docCongTac(env);
  return {
    ds: Object.entries(CONG_TAC).map(([ten, moTa]) => ({ ten, moTa, bat: dangBat(ct, ten) })),
    tat: Object.keys(CONG_TAC).filter((k) => !dangBat(ct, k)),
  };
}
