import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const schema=readFileSync(new URL('../schema.sql',import.meta.url),'utf8'),migration=readFileSync(new URL('../staging-migrations/0020_tk_score_writes.sql',import.meta.url),'utf8');
const upgraded=new DatabaseSync(':memory:'),fresh=new DatabaseSync(':memory:');
try{
  upgraded.exec(schema.replace(/CREATE TABLE IF NOT EXISTS tk_score_writes \([\s\S]*?CREATE INDEX IF NOT EXISTS tk_score_writes_match[^;]*;/,''));
  assert.throws(()=>upgraded.prepare('SELECT * FROM tk_score_writes').all(),/no such table/);
  upgraded.exec(migration);fresh.exec(schema);
  const structures=db=>db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name LIKE 'tk_score_writes%' ORDER BY name").all();
  assert.deepEqual(structures(upgraded),structures(fresh));
  upgraded.exec("PRAGMA foreign_keys=ON; INSERT INTO tk_tran(id,bai,bd,han,trang_thai) VALUES(1,380,datetime('now'),1800,1)");
  const id=crypto.randomUUID(),insert=upgraded.prepare('INSERT INTO tk_score_writes(id,tran_id,tong,kim,luc) VALUES(?,?,?,?,?)');
  insert.run(id,1,5,3,Date.now());const before=upgraded.prepare('SELECT * FROM tk_score_writes').all();
  upgraded.exec(migration);assert.deepEqual(upgraded.prepare('SELECT * FROM tk_score_writes').all(),before);
  assert.throws(()=>insert.run(id,1,5,3,Date.now()),/UNIQUE/);
  for(const values of [[crypto.randomUUID(),1,0,0,1],[crypto.randomUUID(),1,-1,2,1],[crypto.randomUUID(),1,1.5,0,1],[crypto.randomUUID(),99,1,0,1]])assert.throws(()=>insert.run(...values),/constraint/i);
  console.log('PASS additive migration matches declared schema, can be reapplied without deleting receipts, and enforces job integrity');
}finally{upgraded.close();fresh.close();}
