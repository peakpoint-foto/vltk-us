import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8').replace(/^\uFEFF/,'');
const db=new DatabaseSync(':memory:');
try{
  db.exec(read('../schema.sql'));
  for(const name of ['phong_hoa','vuot_ai'])assert.ok(db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?").get(name),'declared schema missing '+name);
  const before=db.prepare("SELECT name,sql FROM sqlite_master WHERE name IN ('phong_hoa','vuot_ai','phong_hoa_daily','vuot_ai_daily') ORDER BY name").all();
  db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'schema','fixture','fixture')");
  db.exec("INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi) VALUES(1,0,'2026-11-14',90,1000000)");
  db.exec("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay) VALUES(1,0,2,480,0,0,'2026-11-14')");
  db.exec(read('../staging-migrations/0017_phong_hoa_vuot_ai.sql'));
  db.exec(read('../staging-migrations/0017_phong_hoa_vuot_ai.sql'));
  assert.deepEqual(db.prepare("SELECT name,sql FROM sqlite_master WHERE name IN ('phong_hoa','vuot_ai','phong_hoa_daily','vuot_ai_daily') ORDER BY name").all(),before);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM phong_hoa').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM vuot_ai').get().n,1);
  console.log('PASS declared PH/VA schema and repeat migration preserve activity history');
  assert.throws(()=>db.exec("INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi) VALUES(1,0,'2026-11-14',90,1000000)"),/UNIQUE/);
  db.exec("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay) VALUES(1,0,2,480,0,0,'2026-11-14')");
  assert.equal(db.prepare('SELECT COUNT(*) n FROM vuot_ai').get().n,2);
  console.log('PASS PH has one daily registration while VA retains multiple completed attempts');
  const migrated=new DatabaseSync(':memory:');try{
    migrated.exec(read('../staging-migrations/0017_phong_hoa_vuot_ai.sql'));
    assert.deepEqual(migrated.prepare("SELECT name,sql FROM sqlite_master WHERE name IN ('phong_hoa','vuot_ai','phong_hoa_daily','vuot_ai_daily') ORDER BY name").all(),before);
  }finally{migrated.close();}
  console.log('PASS fresh declarations and additive migration have identical PH/VA definitions');
  db.exec('DROP INDEX phong_hoa_daily');
  db.exec("INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi) VALUES(1,0,'2026-11-14',90,1000000)");
  assert.throws(()=>db.exec(read('../staging-migrations/0017_phong_hoa_vuot_ai.sql')),/UNIQUE/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM phong_hoa').get().n,2);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM vuot_ai').get().n,2);
  console.log('PASS duplicate legacy PH rows stop migration without silently deleting history');
}finally{db.close();}
