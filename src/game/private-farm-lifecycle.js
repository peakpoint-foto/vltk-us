import {PrivateFarmClient} from './private-farm-client.js';
import {attachPrivateBasic} from './private-farm-basic.js';
import {planPrivateDensity} from './private-farm-density.js';
import {applyCastResources} from './resource-sync.js';
import {attachPrivateSkills} from './private-farm-skills.js';
const special=m=>m.dummy||m.coc||m.sat||m.btg||m.va||m.nhim||m.mcv||m.tkn||m.tkb;
// Only a caller explicitly installing this controller enables these main hooks.
// Paid skills/effects and broader rollout gates remain independent prerequisites.
export class PrivateFarmLifecycle{
 #run=null;#autoHint=null;#cursorHero=null;#generation=0;#opening=null;
 constructor({net,eligible,isCurrent,onError}){
  if(!net||[eligible,isCurrent,onError].some(f=>typeof f!=='function'))throw Error('private-lifecycle-config');
  Object.assign(this,{net,eligible,isCurrent,onError});
 }
 get client(){return this.#run?.client??null;}
 #valid(r){return this.#run===r&&this.isCurrent(r.world)&&r.world.hero===r.hero&&!r.world.chung&&!r.world.svMode&&r.world.player.hp>0&&this.net._privatePosition===r.cursor;}
 #check(r){if(!this.#valid(r))throw Error('private-lifecycle-stale');}
 #fail(r,error,hint){
  if(!this.#valid(r)){if(this.#run===r)this.leave(r.world);return false;}
  if(r.phase==='ready')r.auto=hint?.auto??r.world.auto;
  r.phase='failed';r.world.auto=false;r.world.player.target=null;r.world.player.path=null;r.skills?.pause();
  if(!r.reported){r.reported=true;this.onError(error);}return false;
 }
 leave(world){
  this.#generation++;const r=this.#run,opening=this.#opening;
  if(opening&&(!world||opening.world===world)){this.#autoHint={hero:opening.hero,auto:opening.auto};this.#opening=null;}
  if(r&&(!world||r.world===world)){
   this.#autoHint={hero:r.hero,auto:r.phase==='ready'?r.world.auto:r.auto};this.#run=null;
   r.basic?.close();r.skills?.close();r.client?.close();r.world.auto=false;r.world.player.target=null;r.world.player.path=null;r.world.player.goal=null;
  }else if(world&&opening?.world!==world)this.#autoHint={hero:world.hero,auto:world.auto};
 }
 async enter(world,{onPulse,preservePotion=()=>false}){
  this.leave();
  const generation=this.#generation,hero=world.hero,slot=hero.slot|0,eligible=this.eligible(world)&&!world.chung&&!world.svMode&&world.player.hp>0;
  const opening={generation,world,hero,onPulse,preservePotion,auto:this.#autoHint?.hero===hero?this.#autoHint.auto:world.auto,failed:false};this.#opening=opening;
  if(eligible){world.auto=false;world.privateFarmView=true;world.mobs=world.mobs.filter(special);world.player.target=null;world.player.path=null;}
  // A different hero must never send the previous hero's writer nonce.
  // A fresh, unenrolled hero can be501 here and enroll after its first sync.
  if(!world.svMode&&this.#cursorHero!==hero&&(this.eligible(world)||this.net._privatePosition||this.#cursorHero)){
   this.net.usePrivatePosition(null,slot);const cleared=this.net._privatePosition;
   const current=()=>generation===this.#generation&&this.isCurrent(world)&&world.hero===hero&&this.net._privatePosition===cleared;
   try{const opened=await this.net.call('POST','private-position',{o:slot});if(!current())return false;
    this.net.usePrivatePosition(opened.position,slot);this.#cursorHero=hero;
   }catch(error){if(!current())return false;if(error.status!==501){opening.failed=true;world.auto=false;this.onError(error);return false;}}
  }
  this.#opening=null;
  if(!eligible){world.auto=opening.auto;return false;}
  const r={world,hero:world.hero,slot:world.hero.slot|0,cursor:this.net._privatePosition,auto:opening.auto,onPulse,preservePotion,phase:'loading',client:null,basic:null,busy:false,next:0,reported:false};this.#run=r;
  try{
   await this.#sync(r);let reply=await this.net.call('POST','private-farm',{o:r.slot,viec:'vao'}),entry=reply.pve;this.#check(r);
   if(!r.cursor||r.cursor.cid!==entry.owner.characterId||this.#cursorHero!==r.hero){
    const opened=await this.net.call('POST','private-position',{o:r.slot});this.#check(r);
    if(opened.position.cid!==entry.owner.characterId)throw Error('private-lifecycle-character');
    this.net.usePrivatePosition(opened.position,r.slot);r.cursor=this.net._privatePosition;this.#cursorHero=r.hero;
    await this.#sync(r);reply=await this.net.call('POST','private-farm',{o:r.slot,viec:'vao'});entry=reply.pve;this.#check(r);
   }
   if(entry.owner.characterId!==r.cursor.cid||entry.owner.slot!==r.slot||entry.owner.zone!==world.zone.id)throw Error('private-lifecycle-character');
   r.client=new PrivateFarmClient({world,owner:entry.owner,request:body=>this.net.call('POST','private-farm',body),isCurrent:w=>this.#valid(r)&&w===world,onReply:j=>{this.#check(r);if(j.privateResources)applyCastResources(r.hero,world,entry.owner.characterId,j.privateResources,r.preservePotion());}});r.client.adoptReply(reply);
   await this.#fill(r);this.#ready(r);return true;
  }catch(error){return this.#fail(r,error);}
 }
 async #sync(r){
  this.#check(r);const p=r.world.player,j=await this.net.pulse(r.slot,{zone:r.world.zone.id,x:Math.round(p.x),y:Math.round(p.y),c:0,hp:Math.round(p.hp/p.hpMax*100),mp:Math.round(p.mp/p.mpMax*100)});this.#check(r);
  r.onPulse(j);this.#check(r);
 }
 async #fill(r){
  this.#check(r);const state=r.client.snapshot,plan=planPrivateDensity(r.world,state);
  if(plan.spawn.length||plan.boss){await r.client.submit(plan);this.#check(r);}
  else if(!state.actors.length)throw Error('private-lifecycle-no-spots');
 }
 #ready(r){
  this.#check(r);if(!r.basic)r.basic=attachPrivateBasic(r.client,{onError:(e,hint)=>this.#fail(r,e,hint)});
  if(!r.skills&&r.world.P.vc&&typeof r.world.castStart==='function')r.skills=attachPrivateSkills(r.client,{isReady:()=>r.phase==='ready'&&this.#valid(r),onError:(e,hint)=>this.#fail(r,e,hint)});
  r.phase='ready';r.world.auto=r.auto;
  if(r.skills&&!r.skills.resume())throw Error('private-skill-resume');
 }
 async tick(world,now=performance.now()){
  const r=this.#run;if(!r||r.world!==world||r.phase!=='ready'||r.busy||now<r.next||!this.#valid(r))return false;
  r.busy=true;r.next=now+1000;
  try{await this.#fill(r);return true;}catch(error){return this.#fail(r,error);}finally{r.busy=false;}
 }
 async retry(){
  const r=this.#run;
  if(!r){const o=this.#opening;if(!o?.failed||o.generation!==this.#generation||!this.isCurrent(o.world)||o.world.hero!==o.hero)return false;return this.enter(o.world,{onPulse:o.onPulse,preservePotion:o.preservePotion});}
  if(!this.#valid(r))return false;r.reported=false;
  if(!r.client)return this.enter(r.world,{onPulse:r.onPulse,preservePotion:r.preservePotion});
  try{if(r.skills&&!await r.skills.retry())return false;if(r.basic)await r.basic.retry();else try{await r.client.retry();}catch(e){if(e.message!=='private-client-no-pending')throw e;}
   this.#check(r);await this.#fill(r);this.#ready(r);return true;
  }catch(error){return this.#fail(r,error);}
 }
}
