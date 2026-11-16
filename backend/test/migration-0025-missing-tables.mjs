// F5: 0025 tạo đủ 5 bảng, các câu SQL thật của code chạy được, chạy lại không lỗi.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
db.exec(rd('../schema.sql'));
const mig = rd('../staging-migrations/0025_missing_tables.sql');
db.exec(mig); db.exec(mig); // idempotent
db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'a','s','h')");
// lich_hd (quantri.js)
db.prepare("INSERT OR IGNORE INTO lich_hd (id, ten, kieu, gio, bat, thu, mac_gio) VALUES (?,?,?,?,1,'',?)").run(1,'x','gio','19:00','19:00');
db.prepare("UPDATE lich_hd SET gio = ?, bat = ?, thu = ?, sua_ai = ?, sua_luc = datetime('now') WHERE id = ?").run('20:00',1,'1,2','a',1);
db.prepare("UPDATE lich_hd SET gio = mac_gio, bat = 1, sua_ai = ?, sua_luc = datetime('now') WHERE id = ?").run('a',1);
assert.equal(db.prepare('SELECT gio FROM lich_hd WHERE id=1').get().gio, '19:00');
db.prepare("SELECT id, ten, gio, bat FROM lich_hd ORDER BY id").all();
// minh_chu (minhchu.js) – upsert theo (user_id, slot)
const mc = "INSERT INTO minh_chu (user_id, slot, ngay, nv, xong, thuong, luc) VALUES (?,?,?,?,?,?,datetime('now')) ON CONFLICT(user_id, slot) DO UPDATE SET ngay = excluded.ngay, nv = excluded.nv, xong = excluded.xong, thuong = excluded.thuong, luc = datetime('now')";
db.prepare(mc).run(1,0,'2026-11-16','{}',0,0); db.prepare(mc).run(1,0,'2026-11-17','{"a":1}',1,0);
assert.equal(db.prepare('SELECT COUNT(*) n FROM minh_chu').get().n, 1);
assert.equal(db.prepare('SELECT ngay FROM minh_chu WHERE user_id=1 AND slot=0').get().ngay, '2026-11-17');
// nhat_chia_se (nhatchiase.js)
const nc = "INSERT INTO nhat_chia_se (user_id, ten, cap, fac, nhat, luc) VALUES (?,?,?,?,?,datetime('now')) ON CONFLICT(user_id) DO UPDATE SET ten = excluded.ten, cap = excluded.cap, fac = excluded.fac, nhat = excluded.nhat, luc = datetime('now')";
db.prepare(nc).run(1,'a',5,null,'{}'); db.prepare(nc).run(1,'a',6,2,'{"k":1}');
assert.equal(db.prepare('SELECT cap FROM nhat_chia_se WHERE user_id=1').get().cap, 6);
db.prepare("SELECT ten, cap, fac, nhat, luc FROM nhat_chia_se WHERE user_id <> ? ORDER BY luc DESC LIMIT 30").all(2);
db.prepare("DELETE FROM nhat_chia_se WHERE user_id = ?").run(1);
// tk_score_writes (tongkim-score.js) – DO NOTHING
const tk = 'INSERT INTO tk_score_writes(id,tran_id,tong,kim,luc) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING';
db.prepare(tk).run('j1',7,3,4,1); db.prepare(tk).run('j1',7,9,9,2);
assert.deepEqual({...db.prepare('SELECT tran_id,tong,kim FROM tk_score_writes WHERE id=?').get('j1')}, {tran_id:7,tong:3,kim:4});
// tu_lam (tulam.js)
const tl = "INSERT INTO tu_lam (user_id, slot, ngay, loai, gia, luc) VALUES (?,?,?,?,?,datetime('now')) ON CONFLICT(user_id, slot, loai, ngay) DO UPDATE SET gia = excluded.gia, luc = datetime('now')";
db.prepare(tl).run(1,0,'2026-11-16','dt',10); db.prepare(tl).run(1,0,'2026-11-16','dt',20); db.prepare(tl).run(1,0,'2026-11-16','st',20);
assert.equal(db.prepare('SELECT COUNT(*) n FROM tu_lam').get().n, 2);
// xoá user kéo theo dữ liệu
db.prepare(mc).run(1,1,'d','{}',0,0); db.exec('DELETE FROM users WHERE id=1');
assert.equal(db.prepare('SELECT COUNT(*) n FROM tu_lam').get().n + db.prepare('SELECT COUNT(*) n FROM minh_chu').get().n, 0);
console.log('migration-0025-missing-tables: OK');
