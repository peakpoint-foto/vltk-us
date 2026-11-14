import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { makeStrictDB } from './strict-db.mjs';
import { tongKim } from '../src/api/tongkim.js';
import { damBaoBang } from '../src/schema.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={DB};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam,admin) VALUES(1,'tkadmin','fixture','fixture',1),(2,'tkplayer','fixture','fixture',0),(3,'tkopponent','fixture','fixture',0)");
for(const uid of [1,2,3]) DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(uid,JSON.stringify({name:'TKHero'+uid,lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:37,x:1,y:1}}));
const call=async(uid,body)=>{
  const res=await tongKim({env,nd:{id:uid,ten:uid===1?'tkadmin':uid===2?'tkplayer':'tkopponent',admin:uid===1},request:new Request('https://local.test',{method:'POST',body:JSON.stringify({o:0,...body})})});
  return {status:res.status,...await res.json()};
};
let failed=0;
async function check(name,fn){try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await check('fresh declared schema can serve the TK menu without healing or fixtures',async()=>{
  const menu=await call(2,{viec:'mo'});assert.equal(menu.status,200);assert.equal(menu.mo.phe,-1);assert.equal(menu.tran,null);
});
await check('side upsert and explicit entry use declared primary keys',async()=>{
  assert.equal((await call(2,{viec:'vao'})).status,409);
  for(const phe of [1,0]) assert.equal((await call(2,{viec:'phe',x:phe})).status,200);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM tong_kim WHERE user_id=2 AND slot=0').get().n,1);
  const entered=await call(2,{viec:'vao'});assert.equal(entered.vao.zone,380);
  assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=2').get().data).viTri.z,380);
});
await check('declared match and ranking tables support open, score upsert and payout writes',async()=>{
  const opened=await call(1,{viec:'moTran'});assert.equal(opened.status,200);assert.ok(opened.tran?.id>0);
  await call(3,{viec:'phe',x:1});
  const id=opened.tran.id;
  const score=DB.raw.prepare('INSERT INTO tk_nguoi(ten,tran_id,phe,ha,chet) VALUES(?,?,?,1,0) ON CONFLICT(ten,tran_id) DO UPDATE SET ha=ha+1');
  score.run('TKHero2',id,0);score.run('TKHero2',id,0);score.run('TKHero3',id,1);
  assert.equal(DB.raw.prepare('SELECT ha FROM tk_nguoi WHERE ten=? AND tran_id=?').get('TKHero2',id).ha,2);
  const ended=await call(1,{viec:'ketTran',diemTong:100,diemKim:50});assert.equal(ended.status,200);assert.equal(ended.dsThuong.length,2);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM tk_thuong WHERE tran_id=?').get(id).n,2);
  assert.equal((await call(1,{viec:'ketTran'})).status,409);
});
await check('migration is replayable and preserves existing TK data',async()=>{
  const ddl=readFileSync(new URL('../../portal/migrations/0009_tong_kim.sql',import.meta.url),'utf8');
  const before=DB.raw.prepare('SELECT * FROM tong_kim ORDER BY user_id,slot').all();
  DB.raw.exec(ddl);DB.raw.exec(ddl);
  assert.deepEqual(DB.raw.prepare('SELECT * FROM tong_kim ORDER BY user_id,slot').all(),before);
  assert.equal(DB.raw.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
});
await check('legacy DB without TK tables upgrades to the same declared table contract',async()=>{
  const legacy=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
  try {
    legacy.raw.exec('DROP TABLE tk_thuong; DROP TABLE tk_nguoi; DROP TABLE tk_tran; DROP TABLE tong_kim');
    legacy.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(99,'legacytk','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(99,0,'{\"gold\":123}')");
    legacy.raw.exec(readFileSync(new URL('../../portal/migrations/0009_tong_kim.sql',import.meta.url),'utf8'));
    assert.equal(legacy.raw.prepare('SELECT data FROM characters WHERE user_id=99').get().data,'{"gold":123}');
    for(const table of ['tong_kim','tk_tran','tk_nguoi','tk_thuong']) {
      assert.deepEqual(legacy.raw.prepare('SELECT sql FROM sqlite_master WHERE type=\'table\' AND name=?').get(table),DB.raw.prepare('SELECT sql FROM sqlite_master WHERE type=\'table\' AND name=?').get(table));
      assert.deepEqual(legacy.raw.prepare(`PRAGMA foreign_key_list(${table})`).all(),DB.raw.prepare(`PRAGMA foreign_key_list(${table})`).all());
    }
    assert.equal(legacy.raw.prepare('PRAGMA foreign_key_check').all().length,0);
  } finally {legacy.raw.close();}
});
DB.raw.close();process.exitCode=failed?1:0;
