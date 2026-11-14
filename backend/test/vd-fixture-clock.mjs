// Advance test time instead of attacking during a production countdown.
export function controlledVdClock(){
  const original=Date.now;let now=original();Date.now=()=>now;
  return {ready(room){now=Math.max(now,Number(room.bd)||0,Number(room.sinh)||0);},restore(){Date.now=original;}};
}
