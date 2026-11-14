// Local fixture only: direct room routing and state inspection must never ship.
import {Phong} from '../src/phong/index.js';
import {ky} from '../src/util.js';
export class TestPhong extends Phong{
  constructor(state,env){
    const metrics={reads:0},db=env.DB;
    super(state,{...env,DB:{prepare(sql){if(sql==="SELECT data FROM phong_tt WHERE khoa = 'ph'")metrics.reads++;return db.prepare(sql);},batch:c=>db.batch(c)}});
    this.metrics=metrics;
  }
  async fetch(request){
    if(new URL(request.url).pathname==='/__state')return Response.json({reads:this.metrics.reads,u:this.phRoom?.u,hp:this.phRoom?.ds.get(4)?.hp,giet:this.phRoom?.nguoi.get('test')?.giet});
    return super.fetch(request);
  }
}
export default{async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/__cookie')return new Response('phien='+await ky(env,{u:1,v:0,t:Date.now()+3600000}));
  return env.PHONG.get(env.PHONG.idFromName(url.searchParams.get('room')||'ordinary')).fetch(request);
}};
