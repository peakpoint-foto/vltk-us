const initialized=new WeakMap();
export async function chestSchema(db) {
  let ready=initialized.get(db);
  if(!ready) {
    ready=db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS ruong_tb(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ma INTEGER NOT NULL,bai INTEGER NOT NULL,exp INTEGER NOT NULL,gold INTEGER NOT NULL,vat TEXT NOT NULL,ngay TEXT NOT NULL,luc TEXT NOT NULL)"),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS chest_once ON ruong_tb(user_id,slot,ngay,ma)"),
    ]).catch(e=>{initialized.delete(db);throw e;});
    initialized.set(db,ready);
  }
  await ready;
}
