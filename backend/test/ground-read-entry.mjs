// Local native fixture, separate from the production entry.
import {Phong} from '../src/phong/index.js';
import {readGroundCohort} from '../src/ground-read-cohort.js';
let released=false;
const wrappers=new WeakMap(),events={queued:0,completed:0,failed:0,cancelled:0,bodyCancels:0,signalAborts:0};
function deferred(db){
  let wrapper=wrappers.get(db);if(wrapper)return wrapper;
  wrapper={prepare(sql){const st=db.prepare(sql);return{bind(...args){return{async all(){while(!released)await new Promise(r=>setTimeout(r,10));return st.bind(...args).all();}};}};}};
  wrappers.set(db,wrapper);return wrapper;
}
export class TestPhong extends Phong{
  constructor(state,env){
    const metrics={reads:0,failedReads:0,fail:false},db=env.DB;
    super(state,{...env,REALM_COMPAT:'1',DB:{prepare(sql){if(sql.startsWith('SELECT item')){metrics.reads++;if(metrics.fail){metrics.failedReads++;sql+=' AND fixture_missing_column = 1';}}return db.prepare(sql);},batch:c=>db.batch(c)}});
    this.metrics=metrics;
  }
  async fetch(request){
  const path=new URL(request.url).pathname;
  if(path==='/__reads')return Response.json(this.metrics);
  if(path==='/__fail'){this.metrics.fail=new URL(request.url).searchParams.get('on')==='1';return Response.json({ok:true});}
  if(path==='/events')return Response.json(events);
  if(path==='/release'){released=true;return Response.json({ok:true});}
  if(path==='/deferred'){
    events.queued++;
    this.state.waitUntil(readGroundCohort(deferred(this.env.DB),319,this.state).then(rows=>{if(rows.some(row=>row.g==='recovered'))events.completed++;else events.failed++;},()=>events.failed++));
    let pulse,cancelled=false;
    // workerd cũ báo huỷ qua ReadableStream.cancel, workerd mới qua request.signal: tính một lần mỗi request.
    const stop=()=>{if(!cancelled){cancelled=true;events.cancelled++;}clearTimeout(pulse);};
    const stream=new ReadableStream({start(controller){const tick=()=>{if(cancelled)return;controller.enqueue(new TextEncoder().encode('queued\n'));pulse=setTimeout(tick,100);};tick();},cancel(){events.bodyCancels++;stop();}});
    request.signal.addEventListener('abort',()=>{events.signalAborts++;stop();},{once:true});
    return new Response(stream,{status:202,headers:{'Content-Type':'text/plain','Cache-Control':'no-transform'}});
  }
  return super.fetch(request);
  }
}
export default{fetch(request,env){return env.PHONG.get(env.PHONG.idFromName('ground')).fetch(request);}};
