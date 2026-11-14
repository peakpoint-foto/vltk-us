// Diagnostic: zero exit means observed output, never issue closure.
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {phongHoa} from '../src/api/phonghoa.js';
import {PHONG_HOA} from '../src/phong/phonghoa.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
try{
 await DB.exec("CREATE TABLE phong_hoa(id INTEGER PRIMARY KEY,user_id INTEGER,slot INTEGER,ngay TEXT,cap INTEGER,phi INTEGER,ket INTEGER,diem INTEGER,vao_luc TEXT,ra_luc TEXT);INSERT INTO users(id,ten,muoi,bam) VALUES(1,'phreplay','fixture','fixture')");
 await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify({name:'Replay',lvl:100,exp:0,gold:0,bag:[]})).run();
 const ph={env:{DB}};
 const call=()=>chayCoThu({env:{DB},nd:{id:1,ten:'phreplay'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,viec:'ra'})})},phongHoa);
 const xp=async()=>JSON.parse((await DB.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data).exp;
 await PHONG_HOA.diemNguoi(ph,'phreplay',2,3);await call();const first=await xp();
 await PHONG_HOA.diemNguoi(ph,'phreplay',2,3);await call();const second=await xp();
 console.log(JSON.stringify({issue:'PH-CUMULATIVE-REPLAY',status:second>first?'OPEN':'NOT_REPRODUCED',firstExp:first,secondExp:second,producerReplayedSameTotals:true,actualNewKills:0}));
}finally{DB.raw.close();}
