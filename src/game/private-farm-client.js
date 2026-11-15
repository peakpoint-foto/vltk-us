import {PrivateFarmView} from './private-farm-view.js';
const allowed=new Set(['spawn','retire','hits','boss','casts','finish']);
// Explicitly opt-in transport. No main-game activation until combat/resource
// producers and map lifecycle are complete. Failed commands remain pending.
export class PrivateFarmClient{
 #state='new';#tail=Promise.resolve();#queued=0;#pending=null;#snapshot=null;#clock=null;
 constructor({world,owner,request,isCurrent,onReply=()=>{}}){
  if([request,isCurrent,onReply].some(f=>typeof f!=='function'))throw Error('private-client-config');
  this.view=new PrivateFarmView(world,owner);Object.assign(this,{request,isCurrent,onReply});
 }
 get ack(){return this.view.ack;}
 get snapshot(){return structuredClone(this.#snapshot);}
 get pending(){return structuredClone(this.#pending);}
 get serverNow(){return this.#clock?this.#clock.at+performance.now()-this.#clock.local:null;}
 #reply(j){
  const r=j.privateResources;if(r?.v===1&&r.cid===this.view.owner.characterId&&Number.isSafeInteger(r.at)&&r.at>0)this.#clock={at:Math.max(r.at,this.serverNow??r.at),local:performance.now()};
  this.onReply(j);
 }
 #check(){
  const v=this.view;
  if(this.#state==='closed'||!this.isCurrent(v.world)||v.world.hero!==v.hero||v.world.zone.id!==v.owner.zone||v.world.chung||v.world.svMode){this.close();throw Error('private-client-stale');}
 }
 async start(){
  if(this.#state!=='new')throw Error('private-client-state');
  this.#state='opening';
  try{this.#check();const j=await this.request({o:this.view.owner.slot,viec:'vao'});this.#check();
   if(j?.pve?.ack!==0)throw Error('private-client-ack');
   const state=this.#acceptEntry(j.pve);this.#reply(j);return state;
  }catch(e){this.close();throw e;}
 }
 #acceptEntry(snapshot){this.#check();if(snapshot?.ack!==0)throw Error('private-client-ack');this.view.apply(snapshot);this.#snapshot=structuredClone(snapshot);this.#state='ready';return this.snapshot;}
 // The caller supplies an authenticated entry reply, never a client-created
 // source actor. View checks still bind owner/World/stream before publication.
 adopt(snapshot){return this.adoptReply({pve:snapshot});}
 adoptReply(reply){
  if(this.#state!=='new')throw Error('private-client-state');this.#state='opening';
  try{const state=this.#acceptEntry(reply?.pve);this.#reply(reply);return state;}catch(e){this.close();throw e;}
 }
 #queue(fn){
  if(this.#queued>=16)return Promise.reject(Error('private-client-capacity'));
  this.#queued++;
  const task=this.#tail.then(()=>{this.#check();if(this.#state!=='ready')throw Error('private-client-state');return fn();});
  this.#tail=task.then(()=>{},()=>{});return task.finally(()=>this.#queued--);
 }
 submit(command){
  if(!command||typeof command!=='object'||Array.isArray(command)||Object.keys(command).some(k=>!allowed.has(k)))return Promise.reject(Error('private-client-command'));
  let copy;try{copy=structuredClone(command);if(new TextEncoder().encode(JSON.stringify(copy)).length>16000)throw Error('private-client-command');}catch(e){return Promise.reject(e);}
  return this.#queue(()=>{
   if(this.#pending)throw Error('private-client-pending');
   const seq=this.ack+1;if(!Number.isSafeInteger(seq))throw Error('private-client-sequence');
   this.#pending={o:this.view.owner.slot,viec:'lenh',packet:{...copy,stream:this.view.stream,seq}};
   return this.#send();
  });
 }
 retry(){return this.#queue(()=>{if(!this.#pending)throw Error('private-client-no-pending');return this.#send();});}
 async #send(){
  const pending=this.#pending,j=await this.request(structuredClone(pending));this.#check();
  if(j?.pve?.ack!==pending.packet.seq)throw Error('private-client-ack');
  this.view.apply(j.pve);this.#snapshot=structuredClone(j.pve);this.#reply(j);this.#pending=null;return this.snapshot;
 }
 close(){this.#state='closed';this.view.close();}
}
