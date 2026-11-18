// Bảng Tống Kim đã có trên D1 từ trước nên CREATE TABLE IF NOT EXISTS không thêm cột mới.
// Bổ sung danh tính máy chủ (user_id/slot), khoá biên nhận và trạng thái quyết toán.
export const d1Like = (db) => (db && typeof db.batch === "function" ? db : (db && db.raw) || db);
// Bản gốc ổn định để cache "đã nâng schema" (envNT tạo wrapper mới mỗi yêu cầu).
export const d1Base = (db) => {
  const raw = db && db.raw && typeof db.raw.batch === "function" ? db.raw : db;
  return raw && typeof raw.batch === "function" ? raw : (db && db.raw) || db;
};
const initialized = new WeakMap();
const CAU_LENH = [
  "CREATE TABLE IF NOT EXISTS tk_tran (id INTEGER PRIMARY KEY AUTOINCREMENT, bai INTEGER NOT NULL DEFAULT 380, bd TEXT NOT NULL DEFAULT (datetime('now')), han INTEGER NOT NULL DEFAULT 1800, diem_tong INTEGER NOT NULL DEFAULT 0, diem_kim INTEGER NOT NULL DEFAULT 0, soai1 INTEGER NOT NULL DEFAULT 0, soai2 INTEGER NOT NULL DEFAULT 0, trang_thai INTEGER NOT NULL DEFAULT 1, thang INTEGER, mo_boi TEXT, tao_luc TEXT NOT NULL DEFAULT (datetime('now')), ket_luc TEXT)",
  "CREATE TABLE IF NOT EXISTS tk_nguoi (ten TEXT NOT NULL, tran_id INTEGER NOT NULL REFERENCES tk_tran(id) ON DELETE CASCADE, phe INTEGER NOT NULL, ha INTEGER NOT NULL DEFAULT 0, chet INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ten, tran_id))",
  "CREATE TABLE IF NOT EXISTS tk_thuong (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, slot INTEGER NOT NULL, tran_id INTEGER NOT NULL REFERENCES tk_tran(id) ON DELETE CASCADE, ten TEXT NOT NULL, phe INTEGER NOT NULL, ha INTEGER NOT NULL DEFAULT 0, chet INTEGER NOT NULL DEFAULT 0, hang INTEGER NOT NULL, exp INTEGER NOT NULL DEFAULT 0, gold INTEGER NOT NULL DEFAULT 0, diem INTEGER NOT NULL DEFAULT 0, mon TEXT NOT NULL DEFAULT '[]', luc TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS tk_thuong_character ON tk_thuong(user_id, slot, tran_id)",
];
const COT_MOI = [
  ["tk_nguoi", "user_id", "INTEGER"],
  ["tk_nguoi", "slot", "INTEGER"],
  ["tk_thuong", "da_nhan", "INTEGER NOT NULL DEFAULT 1"],
  ["tk_thuong", "cho_nhan", "TEXT NOT NULL DEFAULT '[]'"],
  ["tk_thuong", "khoa", "TEXT"],
  ["tk_tran", "huy", "INTEGER NOT NULL DEFAULT 0"],
];

const coCot = async (raw, bang, cot) => {
  const r = await raw.prepare(`PRAGMA table_info(${bang})`).all();
  return (r.results || []).some((c) => c.name === cot);
};

export async function tkSchema(db) {
  const raw = d1Base(db);
  let ready = initialized.get(raw);
  if (!ready) {
    ready = (async () => {
      await raw.batch(CAU_LENH.map((sql) => raw.prepare(sql)));
      for (const [bang, cot, kieu] of COT_MOI) {
        if (await coCot(raw, bang, cot)) continue;
        try { await raw.prepare(`ALTER TABLE ${bang} ADD COLUMN ${cot} ${kieu}`).run(); }
        catch (e) {
          if (!(await coCot(raw, bang, cot))) throw e; // lỗi thật thì không cache "đã xong"
        }
      }
      // Thêm cột tra_thuong + đánh dấu trận đã đóng phải là MỘT giao dịch: không có khe
      // để DO đóng trận rồi bị backfill gắn cờ "đã trả thưởng".
      // (Cột đã có — do isolate khác thêm — thì chỉ xác nhận, không chạy lại backfill.)
      if (!(await coCot(raw, "tk_tran", "tra_thuong"))) {
        try {
          await raw.batch([
            raw.prepare("ALTER TABLE tk_tran ADD COLUMN tra_thuong INTEGER NOT NULL DEFAULT 0"),
            raw.prepare("UPDATE tk_tran SET tra_thuong = 1 WHERE trang_thai = 2"),
          ]);
        } catch (e) {
          if (!(await coCot(raw, "tk_tran", "tra_thuong"))) throw e;
        }
      }
      // Biên nhận mới có khoá xác định; hàng cũ có khoa NULL nên không vướng unique.
      await raw.prepare("CREATE UNIQUE INDEX IF NOT EXISTS tk_thuong_khoa ON tk_thuong(khoa)").run();
    })().catch((e) => { initialized.delete(raw); throw e; });
    initialized.set(raw, ready);
  }
  await ready;
}
