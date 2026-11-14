// Instrumentation is confined to this local test entry.
import worker,{Phong as OriginalPhong} from '../src/index.js';
import {instrumentDb,takeProfile} from './profile-db.mjs';
import {takeTrace} from './pulse-trace.mjs';
export class Phong extends OriginalPhong{
  constructor(state,env){super(state,{...env,DB:instrumentDb(env.DB,'room')});}
  async fetch(request){
    if(new URL(request.url).pathname==='/__profile/room')return Response.json(takeProfile('room'),{headers:{'X-Audit-Trace':JSON.stringify(takeTrace('qc')),'X-Audit-Room-Pulse':JSON.stringify(takeTrace('room-pulse'))}});
    return super.fetch(request);
  }
}
export default {
  fetch(request,env,context){
    if(new URL(request.url).pathname==='/__profile/worker')return Response.json(takeProfile('worker'),{headers:{'X-Audit-Trace':JSON.stringify(takeTrace('pulse'))}});
    return worker.fetch(request,{...env,DB:instrumentDb(env.DB,'worker')},context);
  },
};
