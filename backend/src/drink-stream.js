export const DRINK_STREAM_LIMIT=8;
export const validDrinkStream=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
export function drinkState(hero,cid){
  const state=hero.srv?.drinks;
  return state?.cid===cid&&state.streams&&typeof state.streams==='object'&&!Array.isArray(state.streams)?state:null;
}
export function drinkSnapshot(hero,cid){
  const state=drinkState(hero,cid),acks=Object.create(null);
  for(const [id,seq] of Object.entries(state?.streams||{}))if(validDrinkStream(id)&&Number.isSafeInteger(seq)&&seq>=0)acks[id]=seq;
  return {v:2,cid,rev:Number.isSafeInteger(state?.rev)?state.rev:0,acks};
}
export function issueDrinkStream(hero,cid){
  const previous=drinkSnapshot(hero,cid),streams=previous.acks;
  while(Object.keys(streams).length>=DRINK_STREAM_LIMIT)delete streams[Object.keys(streams)[0]];
  const stream=crypto.randomUUID();streams[stream]=0;
  if(!hero.srv||typeof hero.srv!=='object'||Array.isArray(hero.srv))hero.srv={};
  hero.srv.drinks={cid,rev:previous.rev+1,streams};
  return {...drinkSnapshot(hero,cid),stream};
}
