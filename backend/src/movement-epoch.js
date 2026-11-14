// Pulses update the movement clock; only a server transfer/anchor repair
// advances this fence, so an in-flight intent cannot cross an intervening trip.
export function movementEpoch(hero){
  const value=hero?.srv?.travelEpoch;
  return value===undefined?0:Number.isSafeInteger(value)&&value>=0?value:null;
}
export function advanceMovementEpoch(hero){
  const previous=movementEpoch(hero);
  if(previous===null||previous===Number.MAX_SAFE_INTEGER)throw Error('movement-epoch-state');
  if(!hero.srv||typeof hero.srv!=='object'||Array.isArray(hero.srv))hero.srv={};
  return hero.srv.travelEpoch=previous+1;
}
