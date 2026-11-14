// Diagnostic for the remaining native completion gate; exit0 is not closure.
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {daTau} from '../src/api/datau.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),random=Math.random;
try{
 Math.random=()=>0;
 await DB.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'dtcompletion','fixture','fixture')").run();
 const initial={name:'CompletionProbe',lvl:60,exp:0,gold:1000,bag:[],equip:{}};
 await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(initial)).run();
 const call=body=>chayCoThu({env:{DB},nd:{id:1,ten:'dtcompletion'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},daTau);
 const accept=await call({viec:'nhan',id:1001,loai:1,link:6});
 const task=await DB.prepare('SELECT id FROM da_tau WHERE user_id=1 AND slot=0').first();
 const returned=await call({viec:'tra',khoa:task.id});
 const h=JSON.parse((await DB.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
 console.log(JSON.stringify({issue:'DT-COMPLETION-AUTHORITY',status:returned.status===200&&h.gold>initial.gold?'OPEN':'NOT_REPRODUCED',webTask:1001,type:1,acceptStatus:accept.status,returnStatus:returned.status,itemsBefore:0,submittedItem:false,expGranted:h.exp,goldGranted:h.gold-initial.gold,itemsGranted:h.bag.reduce((n,b)=>n+b.n,0)}));
}finally{Math.random=random;DB.raw.close();}
