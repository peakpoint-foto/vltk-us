import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {GameMap} from '../../src/game/map.js';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {nhip} from '../src/api/nhip.js';
import VALID_ZONES from '../src/zone-hop-le.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({online:1})})}};
await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'terrain','fixture','fixture')");
const base=JSON.parse(readFileSync(new URL('../../assets/web/map/map.json',import.meta.url))),full=JSON.parse(readFileSync(new URL('../../assets/web/map/full/index.json',import.meta.url)));
const call=(z,x,y)=>chayCoThu({env,nd:{id:1,ten:'terrain'},request:new Request('https://local.test/api/nhip',{method:'POST',body:JSON.stringify({o:0,s:{z,x,y}})})},nhip);
let failures=0;
try{for(const z of [37,53,380,242,580]){
  try{
    const zone=[...base.zones,...full.zones].find(v=>v.id===z),image={...base.maps,...full.maps}[zone.map],map=new GameMap(zone.map,image,{...base.jmo,...full.jmo}[image.jmo],null,base);
    let pair;for(const i of map.cells){const x=i%map.gw,y=Math.floor(i/map.gw);if(x+1<map.gw&&!map.grid[i+1]){pair=[map.center(i),map.center(i+1)];break;}}assert.ok(pair);
    const [a,b]=pair,hero={name:'TerrainHero',lvl:100,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z,x:a[0],y:a[1]},srv:{vt:{z,x:a[0],y:a[1],t:Date.now()+3600000,credit:400}}};
    DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(JSON.stringify(hero));
    assert.equal((await call(z,...b)).status,200);const saved=JSON.parse(DB.raw.prepare('SELECT data FROM characters').get().data);assert.deepEqual(saved.viTri,hero.viTri);
    console.log('PASS same-zone pulse cannot enter a blocked cell on supplemental terrain '+z);
  }catch(error){failures++;console.error('FAIL supplemental terrain '+z,error.message);}
}
  try{
    const catalog=new Set([...base.zones,...full.zones].map(z=>z.id)),z=VALID_ZONES.zone.find(z=>z>0&&!catalog.has(z));assert.ok(z);
    const hero={name:'TerrainHero',lvl:100,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z,x:100,y:100},srv:{vt:{z,x:100,y:100,t:Date.now()+3600000,credit:400}}};
    DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(hero));assert.equal((await call(z,120,100)).status,200);
    const saved=JSON.parse(DB.raw.prepare('SELECT data FROM characters').get().data);assert.deepEqual(saved.viTri,hero.viTri);assert.equal(saved.srv.vtVi??0,0);
    console.log('PASS a legal transport zone without client terrain holds movement as unknown without strikes');
  }catch(error){failures++;console.error('FAIL missing terrain fallback',error.message);}
}finally{DB.raw.close();}
process.exitCode=failures?1:0;
