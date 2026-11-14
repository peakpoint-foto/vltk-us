import {PrivateFarmView} from './private-farm-view.js';
const allowed=new Set(['spawn','retire','hits','boss','casts','finish']);
// Explicitly opt-in transport. No main-game activation until combat/resource
// producers and map lifecycle are complete. Failed commands remain pending.
export class PrivateFarmClient{
 #state='new';#tail=Promise.resolve();#queued=0;#pending=null;
 constructor({world,owner,request,isCurrent}){
  if(typeof request!=='function'||typeof isCurrent!=='function')throw Error('private-client-config');
  this.view=new PrivateFarmView(world,owner);this.request=request;this.isCurrent=isCurrent;
 }
 get ack(){return this.view.ack;}
 #check(){
  const v=this.view;
  if(this.#state==='closed'||!this.isCurrent(v.world)||v.world.hero!==v.hero||v.world.zone.id!==v.owner.zone||v.world.chung||v.world.svMode){this.close();throw Error('private-client-stale');}
 }
 async start(){
  if(this.#state!=='new')throw Error('private-client-state');
  this.#state='opening';
  try{this.#check();const j=await this.request({o:this.view.owner.slot,viec:'vao'});this.#check();
   if(j?.pve?.ack!==0)throw Error('private-client-ack');
   this.view.apply(j.pve);this.#state='ready';return structuredClone(j.pve);
  }catch(e){this.close();throw e;}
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
  this.view.apply(j.pve);this.#pending=null;return structuredClone(j.pve);
 }
 close(){this.#state='closed';this.view.close();}
}
