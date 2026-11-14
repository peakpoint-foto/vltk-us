// Positive kill/claim plus deprecated cumulative replay and canonical restart.
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {phongHoa} from '../src/api/phonghoa.js';
import {PHONG_HOA as P} from '../src/phong/phonghoa.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
try{
 await DB.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'phreplay','fixture','fixture')");
 await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify({name:'Replay',lvl:100,exp:0,gold:10000000,bag:[],viTri:{z:37,x:1,y:1}})).run();
 const env={DB},call=viec=>chayCoThu({env,nd:{id:1,ten:'phreplay'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,viec})})},phongHoa);
 const xp=async()=>JSON.parse((await DB.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data).exp;
 await call('vao');const cid=(await DB.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').first()).id;
 const sock={uid:1,o:0,characterId:cid,tk:'phreplay',ten:'Replay',zone:580,chiso:{dmg:[10,10]},ws:{send(){}}},ph={env,socks:new Set([sock])};
 const room=await P.vao(ph,sock),actor=[...room.ds.values()].find(m=>!m.phe);room.pha='danh';actor.hp=1;room.ds=new Map([[actor.u,actor]]);
 await DB.prepare("UPDATE phong_tt SET data=? WHERE khoa='ph'").bind(JSON.stringify({...room,ds:[...room.ds.values()],nguoi:[...room.nguoi]})).run();
 await P.dam(ph,sock,{s:1,d:[[actor.u,1]]});await call('ra');const first=await xp();let rejected=false;
 try{await P.diemNguoi(ph,'phreplay',1,1);}catch(e){if(!String(e.message).includes('cumulative'))throw e;rejected=true;}
 await call('vao');const restarted={env,socks:new Set([sock])};await P.nap(restarted);await P.dam(restarted,sock,{s:1,d:[[actor.u,1]]});await call('ra');const second=await xp();
 const count=(await DB.prepare('SELECT COUNT(*) AS n FROM ph_rewards').first()).n;
 const status=first>0&&second===first&&rejected&&count===1?'REPLAY_REJECTED':'OPEN';
 console.log(JSON.stringify({issue:'PH-CUMULATIVE-REPLAY',status,firstExp:first,secondExp:second,cumulativeWriterRejected:rejected,actorPacketReplayedAfterRestart:true,receipts:count,actualNewKillsAfterFirstClaim:0}));process.exitCode=status==='OPEN'?1:0;
}finally{DB.raw.close();}
