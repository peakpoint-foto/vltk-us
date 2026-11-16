import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {strictDB} from './economy-test-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {nhiemVu} from '../src/api/nhiemvu.js';
import {soNhap} from '../src/api/sonhap.js';
import {tongExp} from '../src/thuong.js';
import {periodKeyVN} from '../src/realm-policy.js';

test('daily and intro quest payouts scale EXP once without changing meat gold',async()=>{
  for(const realm of ['ctc','phlt']) {
    const db=strictDB();
    try {
      db.sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
      db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'fixture','x','x')").run();
      const start={name:'QuestFixture',lvl:60,exp:0,gold:118,bag:[],equip:{},srv:{vt:{z:53}},
        taskPc:{1000:40,1065:5,1066:5},nvDaily:{ngay:periodKeyVN(Date.now()).day,dem:99999,nhan:0}};
      db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').run(JSON.stringify(start));
      const env={REALM_COMPAT:'1',DB:db,REALM_ID:realm},nd={id:1,ten:'fixture'};
      const call=(handler,body,method='POST')=>{
        const request=new Request('https://local.invalid/api/nhiem-vu?o=0',{method,
          ...(method==='POST'?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
        return chayCoThu({env,nd,request,url:new URL(request.url),phuong:method},handler);
      };
      const read=()=>JSON.parse(db.sqlite.prepare('SELECT data FROM characters WHERE id=1').get().data);
      const preview=await (await call(nhiemVu,null,'GET')).json();
      const rewards=await Promise.all([call(nhiemVu,{viec:'nhan'}),call(nhiemVu,{viec:'nhan'})]);
      assert.deepEqual(rewards.map(r=>r.status).sort(),[200,409]);
      assert.equal(tongExp(read())-tongExp(start),preview.nv.thuong);
      assert.equal(read().gold,118);
      const before=read();
      const meat=await call(soNhap,{o:0,npc:'thittuoi',viec:'tra',buoc:40,lan:0});
      assert.equal(meat.status,200);const output=await meat.json();
      assert.equal(tongExp(read())-tongExp(before),realm==='phlt'?100:50);
      assert.equal(read().gold,218);assert.match(output.msg,/100 lượng/);
      assert.equal((await call(soNhap,{o:0,npc:'thittuoi',viec:'tra',buoc:40,lan:0})).status,409);
      const intro=read();
      assert.equal((await call(soNhap,{o:0,npc:'longngu',viec:'tra',buoc:40})).status,200);
      assert.equal(tongExp(read())-tongExp(intro),realm==='phlt'?700:350);
    } finally {db.sqlite.close();}
  }
});
