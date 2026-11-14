const ready=new WeakMap();
export function daTauSchema(db){
 let task=ready.get(db);if(!task){task=(async()=>{
  await db.prepare("CREATE TABLE IF NOT EXISTS da_tau(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,id_nv INTEGER NOT NULL,loai INTEGER NOT NULL,ten TEXT NOT NULL,link INTEGER NOT NULL,ngay TEXT NOT NULL,trang_thai INTEGER NOT NULL DEFAULT 1,tao_luc TEXT,tra_luc TEXT)").run();
  await db.prepare('CREATE INDEX IF NOT EXISTS da_tau_owner_day ON da_tau(user_id,slot,ngay,trang_thai)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS da_tau_thuong(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,khoa INTEGER NOT NULL,vat INTEGER,gold INTEGER,exp INTEGER,moc INTEGER,vong INTEGER,luc TEXT)').run();
 })();ready.set(db,task);task.catch(()=>ready.delete(db));}return task;
}
