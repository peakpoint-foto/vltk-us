import {validHealth} from './canonical-health.js';
const nonce=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

// Persist before send. Gaps are allowed by the server; an older sequence can
// never become a new hit after a later sequence has committed.
export function nextTkAttack(storage,frame,stream){
  if(!Number.isSafeInteger(frame?.cid)||frame.cid<=0||!Number.isSafeInteger(frame.epoch)||frame.epoch<0||!nonce(stream))throw Error('Chưa có phiên đánh Tống Kim hợp lệ');
  const key=`jx-tk-hit-v1:${frame.cid}:${frame.epoch}:${stream}`,stored=storage.getItem(key);
  if(stored!==null&&!/^(?:0|[1-9][0-9]*)$/.test(stored))throw Error('Dữ liệu phiên đánh cần được đối soát');
  const previous=stored===null?0:Number(stored);
  if(!Number.isSafeInteger(previous)||previous<0||previous===Number.MAX_SAFE_INTEGER)throw Error('Phiên đánh đã hết — hãy vào lại nhân vật');
  const seq=previous+1;storage.setItem(key,String(seq));return {stream,seq};
}
export function tkTargetFrames(rows){
  const result=new Map(),ambiguous=new Set();
  for(const row of Array.isArray(rows)?rows:[]){
    if(typeof row?.name!=='string'||!row.name||!Number.isSafeInteger(row.cid)||row.cid<=0
      ||!Number.isSafeInteger(row.epoch)||row.epoch<0||!Number.isSafeInteger(row.ver)||row.ver<0||!validHealth(row.health)||typeof row.dead!=='boolean')continue;
    const old=result.get(row.name);
    if(old&&old.cid!==row.cid){result.delete(row.name);ambiguous.add(row.name);continue;}
    if(ambiguous.has(row.name)||old&&old.ver>row.ver)continue;
    result.set(row.name,{...row,health:{...row.health}});
  }
  return result;
}
