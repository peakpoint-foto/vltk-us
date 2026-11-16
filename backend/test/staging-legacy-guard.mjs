// OPEN characterization only: no actor was spawned and no attack was admitted.
// The controlled RNG chooses valid boundary rolls, never edits reward tables.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {nhip} from '../src/api/nhip.js';
import PROFILES from '../src/quai-chung-config.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',STAGING_SAFE_MODE:"1",STAGING_COMBAT_QA_ACCOUNT:"stage-owner",DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'e09probe','fixture','fixture')");
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
const rng=Math.random;
try{
  Math.random=()=>0;
  for(const [zone,mob,level]of [[19,11,30],[319,PROFILES.zones[319].normal[0],200]]){
    DB.raw.exec('DELETE FROM characters');
    const hero={name:'E09Actor',lvl:level,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:zone,x:100,y:100}};
    DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
    const result=await chayCoThu({env,nd:{id:1,ten:'e09probe'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,s:{z:zone,x:100,y:100},k:[[zone,mob,1,0,0,100,100]]})})},nhip);
    assert.equal(result.status,403,await result.clone().text());
    const after=read(),minted={exp:after.exp,gold:after.gold,groundItems:(after.dat||[]).length};
    console.log(JSON.stringify({status:minted.exp||minted.gold||minted.groundItems?'OPEN':'NOT_REPRODUCED',issue:'E09',zone,mob,level,spawnedActors:0,hitEvidence:false,...minted}));
    assert.equal(after.exp,0);assert.equal(after.gold,0);assert.equal((after.dat||[]).length,0);assert.deepEqual(after.bag,[]);console.log('PASS staging denies synthetic legacy rewards in zone '+zone);
  }
}finally{Math.random=rng;DB.raw.close();}
