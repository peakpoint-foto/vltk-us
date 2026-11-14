// Real declared-schema characters, streams and factions for PvP integration tests.
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {TONGKIM} from '../src/phong/tongkim.js';
import {taoHeroMoi} from '../src/hero-moi.js';
import {movementLanding} from '../src/movement-terrain.js';
import {projectTkActor} from '../src/tongkim-actor.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {tinhChiso} from '../src/chiso.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import TK from '../src/tong-kim.json';
const shared=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),basePrepare=shared.prepare,baseBatch=shared.batch;
shared.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'tkpvpA','fixture','fixture'),(2,'tkpvpB','fixture','fixture')");

export function makeTkPvpFixture(){
  const DB=shared,jobs=[];
  DB.prepare=basePrepare;DB.batch=baseBatch;
  const ctx={waitUntil:promise=>jobs.push(promise)};
  DB.raw.exec('DELETE FROM characters; DELETE FROM tong_kim; DELETE FROM tk_nguoi; DELETE FROM tk_thuong; DELETE FROM tk_score_writes; DELETE FROM tk_tran');
  DB.raw.exec("INSERT INTO tk_tran(id,bai,bd,han,trang_thai) VALUES(1,380,datetime('now'),1800,1)");
  const read=uid=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=0').get(uid);
  const hero=uid=>JSON.parse(read(uid).data),write=(uid,h)=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').run(JSON.stringify(h),uid);
  const streams={};
  for(const uid of [1,2]){
    const h=taoHeroMoi(0,{name:uid===1?'TKPlayerA':'TKPlayerB',sex:'m',series:0}).hero,point=movementLanding(380,...TK.phe[uid-1].hau.diem[0]);
    Object.assign(h,{lvl:100,exp:12345,gold:1000,viTri:point});h.srv.vt={...point,t:Date.now(),credit:0};
    const stats=tinhChiso(h);h.srv.mau={hp:stats.hpMax,mp:stats.mpMax,t:Date.now()};grantNpcLuck(h);
    DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(uid,JSON.stringify(h));
    DB.raw.prepare('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(?,0,?,42)').run(uid,uid-1);
    streams[uid]=issueDrinkStream(h,read(uid).id).stream;write(uid,h);
  }
  const messages=[],ph={id:'tk-380',bai:380,tranId:1,ket:0,diem:[0,0],persistedDiem:[0,0],nguoi:new Map(),phe:new Map(),vt:new Map(),tin:[],tv:new Map()};
  const socks=[1,2].map(uid=>{
    const h=hero(uid),row=read(uid),sock={uid,o:0,ten:h.name,characterId:row.id,zone:380,roomZone:380,phongTK:ph,chiso:tinhChiso(h),skills:h.skills,ws:{send:raw=>messages.push({uid,...JSON.parse(raw)})}};
    projectTkActor(sock,row,h);ph.tv.set(h.name,1);ph.phe.set(h.name,uid-1);ph.nguoi.set(h.name,{phe:uid-1,hp:2000000,hpMax:2000000,ha:0,chet:0});return sock;
  });
  const room={...TONGKIM,env:{DB},socks:new Set(socks),phongTK:new Map([[380,ph]]),phatTK(){}};
  const packet={ai:'TKPlayerB',v:1,ref:'',crit:0,frame:{cid:socks[0].characterId,epoch:socks[0].tkActor.epoch},target:{cid:socks[1].characterId,epoch:socks[1].tkActor.epoch},attack:{stream:streams[1],seq:1}};
  const finish=async()=>{try{while(jobs.length)await Promise.all(jobs.splice(0));if(ph.saveScore)await ph.saveScore;}finally{DB.prepare=basePrepare;DB.batch=baseBatch;}};
  return {DB,read,hero,write,room,ph,socks,messages,packet,streams,ctx,finish};
}
export function closeTkPvpFixtures(){shared.raw.close();}
export async function requestTkFixture(f,uid,body,handler=travel){
  const response=await chayCoThu({ctx:f.ctx,env:{DB:f.DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}},nd:{id:uid,ten:'fixture'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);
  return {status:response.status,...await response.json()};
}
