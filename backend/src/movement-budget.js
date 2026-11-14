// Carry movement tolerance across pulses instead of granting it per request.
export function movementBudget(previous, x, y, zone, now, limits, planRoute) {
  const rate = limits.pxGiay * limits.bien;
  const burst = limits.dungSai;
  const sameZone = previous && Number(previous.z) === zone
    && [previous.x,previous.y,previous.t].every(value => Number.isFinite(Number(value)));
  if (!sameZone) {
    return {position:{z:zone,x:Math.round(x),y:Math.round(y),t:now,credit:burst},rejected:false};
  }
  const time = Math.max(now, Number(previous.t));
  const elapsed = (time - Number(previous.t)) / 1000;
  const stored = Number.isFinite(previous.credit) ? Math.max(0, Math.min(burst, previous.credit)) : burst;
  const available = stored + rate * elapsed;
  const geometry = planRoute?.([Number(previous.x),Number(previous.y)],[Math.round(x),Math.round(y)],available);
  const distance = geometry?.status==='reachable'?geometry.distance:Math.hypot(Math.round(x) - Number(previous.x), Math.round(y) - Number(previous.y));
  const rejected = (geometry&&geometry.status!=='reachable')||!Number.isFinite(distance)||distance>available;
  return {
    position:{z:zone,x:rejected?Number(previous.x):Math.round(x),y:rejected?Number(previous.y):Math.round(y),
      t:time,credit:Math.min(burst,rejected?available:available-distance)},
    rejected:!!rejected,distance,available,...(geometry?{geometry}:{}),
  };
}
