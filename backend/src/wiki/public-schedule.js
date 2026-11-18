import {LICH_MAC} from '../util.js';
const DAY=86400000,OFFSET=7*3600000;
export async function readSchedule(env,now=Date.now()) {
  const result={serverTime:new Date(now).toISOString(),timezone:'Asia/Ho_Chi_Minh',source:'configured',items:[]};
  let rows;
  try {const response=await env.DB.prepare('SELECT id, ten, gio, bat FROM lich_hd ORDER BY id').all();if(!Array.isArray(response.results))throw new Error('Invalid schedule response');rows=response.results;}
  catch {return {...result,source:'unavailable'};}
  if(!rows.length){rows=LICH_MAC.map(row=>({...row,bat:1}));result.source='default';}
  const midnight=Math.floor((now+OFFSET)/DAY)*DAY-OFFSET;
  result.items=rows.map(row=>{
    const times=[...new Set(String(row.gio||'').split(',').map(s=>s.trim()).filter(s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s)))].sort();
    const enabled=Number(row.bat)===1;
    const starts=times.map(s=>{const [h,m]=s.split(':').map(Number);const at=midnight+(h*60+m)*60000;return at<now?at+DAY:at;});
    return {id:row.id,name:String(row.ten||''),hours:times.join(','),enabled,nextStart:enabled&&starts.length?new Date(Math.min(...starts)).toISOString():null,guideUrl:'/huong-dan/'};
  });
  return result;
}
export function toPublicSchedule(schedule) {
  return {serverTime:schedule.serverTime,timezone:schedule.timezone,source:schedule.source,items:schedule.items.map(({id,name,hours,enabled,nextStart,guideUrl})=>({id,name,hours,enabled,nextStart,guideUrl}))};
}
