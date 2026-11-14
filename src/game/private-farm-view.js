// Presentation only. The rollout path must bind a fresh authenticated response;
// these checks never make client-provided actors valid server hit/loot authority.
const integer=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const same=(a,b)=>a&&b&&['uid','slot','characterId','zone'].every(k=>a[k]===b[k]);
const identity=a=>JSON.stringify([a.id,a.actorSlot,a.generation,a.tpl,a.lvl,a.se,a.ta,!!a.boss,a.hpMax]);
export class PrivateFarmView{
 constructor(world,owner){
  if(!integer(owner?.uid,1)||!integer(owner.characterId,1)||!integer(owner.slot,0,2)||world?.zone?.id!==owner.zone)throw Error('private-view-owner');
  this.world=world;this.hero=world.hero;this.owner={...owner};this.stream=null;this.ack=-1;this.rows=new Map();this.slots=new Map();this.closed=false;
 }
 apply(s){
  const w=this.world;
  if(this.closed||w.hero!==this.hero||w.zone.id!==this.owner.zone||!same(s?.owner,this.owner)||!uuid(s.stream)||this.stream&&s.stream!==this.stream||!integer(s.ack,0)||s.ack<this.ack||!integer(s.capacity,1,100)||this.capacity!==undefined&&s.capacity!==this.capacity||!Array.isArray(s.actors)||s.actors.length>s.capacity+1)throw Error('private-view-context');
  const ids=new Set(),slots=new Set();
  for(const r of s.actors){
   const a=r?.spawn;
   if(!a||!uuid(a.id)||ids.has(a.id)||!integer(r.i,0,s.capacity)||slots.has(r.i)||a.actorSlot!==r.i||!same(a,this.owner)||!integer(a.generation,1)||!integer(a.tpl,1)||!w.P.mons[a.tpl]||!integer(a.lvl,1,200)||!integer(a.se,0,4)||![0,1].includes(a.ta)||a.boss!==undefined&&![0,1].includes(a.boss)||!integer(a.hpMax,1,0x7fffffff)||!integer(r.hp,1,a.hpMax)||r.present!==true||!Number.isFinite(r.x)||!Number.isFinite(r.y)||r.x<0||r.y<0||r.x>=w.map.w||r.y>=w.map.h)throw Error('private-view-actor');
   ids.add(a.id);slots.add(r.i);
   const old=this.slots.get(r.i),key=identity(a);
   if([...this.slots].some(([slot,previous])=>previous.id===a.id&&slot!==r.i))throw Error('private-view-identity');
   if(!!a.boss!==(r.i===s.capacity)||a.boss&&a.ta||old&&(a.generation<old.generation||a.generation===old.generation&&key!==old.key||a.generation!==old.generation&&a.id===old.id))throw Error('private-view-identity');
  }
  if(s.ack===this.ack)return false;
  if(!this.stream){
   // Special encounters and training objects keep their own producers.
   w.mobs=w.mobs.filter(m=>m.dummy||m.coc||m.sat||m.btg||m.va||m.nhim||m.mcv||m.tkn||m.tkb);
   w.player.target=null;w.privateFarmView=true;this.stream=s.stream;this.capacity=s.capacity;
  }
  for(const r of s.actors){
   const a=r.spawn;let m=this.rows.get(a.id);
   if(!m){m=w.spawnMob(!!a.boss,0,{id:a.tpl,lvl:a.lvl,series:a.se,at:[r.x,r.y]});if(!m)throw Error('private-view-template');this.rows.set(a.id,m);}
   Object.assign(m,{privateActor:a.id,privateGeneration:a.generation,sv:1,tx:r.x,ty:r.y,hp:r.hp,hpMax:a.hpMax,lvl:a.lvl,series:a.se,boss:!!a.boss,ta:!!a.ta,dacBiet:!!(a.ta||a.boss),alive:true});
   this.slots.set(r.i,{id:a.id,generation:a.generation,key:identity(a)});
  }
  for(const [id,m]of this.rows)if(!ids.has(id)){m.hp=0;m.alive=false;m.deadT=0;w.setAct(m,'die');if(w.player.target===m)w.player.target=null;this.rows.delete(id);}
  this.ack=s.ack;return true;
 }
 close(){this.closed=true;}
}
