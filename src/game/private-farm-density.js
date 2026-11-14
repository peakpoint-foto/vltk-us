const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*2);
// Twice the compact spawn radius; a visible actor still stays in place.
// This only plans coordinates: the server retains actor identity and source data.
export function planPrivateDensity(world,state){
 const p=world.player,rendered=new Map(world.mobs.filter(m=>m.alive&&m.privateActor).map(m=>[m.privateActor,m]));
 const v=world.privateFarmViewport,inView=a=>v&&a.x>v.x&&a.x<v.x+v.w&&a.y>v.y&&a.y<v.y+v.h;
 const protectedIds=new Set([...rendered.values()].filter(m=>m.aggro||m.act==='attack'||m.target===p).map(m=>m.privateActor));
 if(p.target?.privateActor)protectedIds.add(p.target.privateActor);
 const occupied=new Map(state.actors.map(a=>[a.i,a])),slots=[];
 for(let i=0;i<state.capacity;i++){
  const a=occupied.get(i),m=a&&rendered.get(a.spawn.id);
  if(!a)slots.push({i});
  else if(!a.spawn.ta&&!a.spawn.boss&&!protectedIds.has(a.spawn.id)&&!inView(a)&&(!m||!inView(m))&&distance(a,p)>1240&&(!m||distance(m,p)>1240))slots.push({i,id:a.spawn.id});
 }
 // Reserve space for the earned encounter before filling ordinary vacancies.
 if(Number.isSafeInteger(state.bossEvery)&&state.bossEvery>0&&Number.isSafeInteger(state.bossCredit)&&state.bossCredit>=state.bossEvery&&!state.actors.some(a=>a.spawn.boss))slots.unshift({boss:true});
 const moving=new Set(slots.map(a=>a.id).filter(Boolean));
 const blocked=[...state.actors.filter(a=>!moving.has(a.spawn.id)),...world.mobs.filter(m=>m.alive&&!moving.has(m.privateActor))],spawn=[],retire=[];
 let placed=0,boss;
 for(let tries=0;tries<(state.capacity+1)*16&&placed<slots.length;tries++){
  const at=world.spotNear(p.x,p.y,160,620);if(!at)continue;const [x,y]=at,slot=slots[placed],row=slot.boss?{x,y}:{i:slot.i,x,y},d=distance(row,p);
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=world.map.w||y>=world.map.h||d<140||d>620||!world.map.walkable(x,y)||typeof world.map.clear==='function'&&!world.map.clear(p.x,p.y,x,y)||blocked.some(b=>distance(row,b)<90))continue;
  if(slot.boss)boss=row;else spawn.push(row);placed++;blocked.push(row);if(slot.id)retire.push(slot.id);
 }
 // Retire and reposition share one packet, so a failed spot never hides a mob.
 return{spawn,retire,...(boss?{boss}:{})};
}
