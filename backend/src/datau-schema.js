// Legacy rows retain unknown ownership; never infer CID from a reused slot.
export async function datauSchema(db){
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS da_tau(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,contract TEXT,id_nv INTEGER NOT NULL,loai INTEGER NOT NULL,ten TEXT,link INTEGER,ngay TEXT NOT NULL,trang_thai INTEGER NOT NULL DEFAULT 1,tao_luc TEXT,tra_luc TEXT)'),
  db.prepare('CREATE TABLE IF NOT EXISTS da_tau_thuong(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,ngay TEXT NOT NULL,khoa INTEGER NOT NULL,vat INTEGER,gold INTEGER,exp INTEGER,moc INTEGER,vong INTEGER,luc TEXT)'),
 ]);
 for(const table of ['da_tau','da_tau_thuong']){
  const columns=await db.prepare('PRAGMA table_info('+table+')').all();
  if(!columns.results.some(c=>c.name==='character_id')){
   try{await db.prepare('ALTER TABLE '+table+' ADD COLUMN character_id INTEGER').run();}
   catch(error){const again=await db.prepare('PRAGMA table_info('+table+')').all();if(!again.results.some(c=>c.name==='character_id'))throw error;}
  }
 }
 const tasks=await db.prepare('PRAGMA table_info(da_tau)').all();
 if(!tasks.results.some(c=>c.name==='contract')){
  try{await db.prepare('ALTER TABLE da_tau ADD COLUMN contract TEXT').run();}
  catch(error){const again=await db.prepare('PRAGMA table_info(da_tau)').all();if(!again.results.some(c=>c.name==='contract'))throw error;}
 }
 await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS da_tau_history_task ON da_tau_thuong(khoa)').run();
 await db.prepare('CREATE INDEX IF NOT EXISTS da_tau_owner ON da_tau(user_id,slot,character_id,ngay,trang_thai)').run();
}
