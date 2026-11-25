import {readFileSync} from 'node:fs';
function once(source,needle,replacement){if(source.split(needle).length!==2)throw Error('pulse-trace-source-drift: '+needle.slice(0,70));return source.replace(needle,replacement);}
export function traceSource(path,source){
  // Nguồn có thể ở CRLF (Windows) hoặc LF; marker chỉ khớp khi chuẩn hoá về LF.
  source=source.replace(/\r\n/g,'\n');
  if(path.replaceAll('\\','/').endsWith('/backend/src/api/nhip.js')){
    source="import {traceMark,traceClose} from '../../test/pulse-trace.mjs';\n"+source;
    const head='export async function nhip(c) {\n  const { request, env, url, p, goc, phuong, nd } = c;';
    source=once(source,head,head+'\n  try{');
    source=once(source,'\n}\n\nexport async function chat(c)',"\n  }finally{traceClose(nd.id);}\n}\n\nexport async function chat(c)");
    for(const [needle,label] of [
      ['const rowNhip = await','character-snapshot'],['await ghiOnline(env,','online'],
      ['const sourceIdentity=await','source-identity'],['if(!roomReply){const r = await','room'],
      ['const j = structuredClone(roomReply);','room-decoded'],['const claimed=await','claim'],
      ['const gh = await docCauHinh','config'],['const snapshot=await tradeSnapshot','trade'],
      ['const projection=committedPresence','projection'],['return json({ ...j, ntc,','done'],
    ])source=once(source,needle,`traceMark(nd.id,'${label}');\n    `+needle);
  }else if(path.replaceAll('\\','/').endsWith('/backend/src/phong/index.js')){
    source="import {traceMark,traceClose} from '../../test/pulse-trace.mjs';\n"+source;
    const head='if (url.pathname.endsWith("/nhip")) {\n      const body = await request.json().catch(() => ({}));';
    source=once(source,head,head+"\n      traceMark(body.uid,'start','room-pulse');try{");
    source=once(source,'\n    }\n    // Ownership transfers',"\n      }finally{traceClose(body.uid,'room-pulse');}\n    }\n    // Ownership transfers");
    const read=source.includes('const ds=await readGroundCohort')?'const ds=await readGroundCohort':'const durable = await ground.prepare';
    for(const [needle,label] of [['const ground = await groundDB','ground-schema'],['await cleanupExpiredGround(ground);','cleanup'],[read,'ground-read'],['await qcEvent(this,()=>publishRoomRewards(this,ten));','rewards'],['const tg = BOSS_TG.tick','other-events'],['return json({ ai, tin: this.tinSau','done']])source=once(source,needle,`traceMark(body.uid,'${label}','room-pulse');\n      `+needle);
  }else if(path.replaceAll('\\','/').endsWith('/backend/src/phong/qc-storage.js')){
    source="import {traceQueue,traceBegin,traceEnd} from '../../test/pulse-trace.mjs';\n"+source;
    source=once(source,'export function qcEvent(ph,action,{publish=false,retry=false,admit}={}){','export function qcEvent(ph,action,{publish=false,retry=false,admit}={}){\n  const traceTicket=traceQueue();');
    source=once(source,'const work=(ph.qcQueue||Promise.resolve()).catch(()=>{}).then(async()=>{','const work=(ph.qcQueue||Promise.resolve()).catch(()=>{}).then(async()=>{\n    traceBegin(traceTicket);try{');
    source=once(source,'  });\n  ph.qcQueue=work;return work;','    }finally{traceEnd(traceTicket);}\n  });\n  ph.qcQueue=work;return work;');
  }
  return source;
}
export const pulseTracePlugin={name:'local-pulse-trace',setup(build){build.onLoad({filter:/(?:nhip|qc-storage|index)\.js$/},args=>{
  const normalized=args.path.replaceAll('\\','/');
  if(!['/backend/src/api/nhip.js','/backend/src/phong/qc-storage.js','/backend/src/phong/index.js'].some(path=>normalized.endsWith(path)))return;
  return{contents:traceSource(args.path,readFileSync(args.path,'utf8')),loader:'js'};
});}};
