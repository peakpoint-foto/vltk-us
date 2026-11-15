import {GH} from './gioihan.js';
import {hopLeZone} from './zone.js';
import {movementLanding} from './movement-terrain.js';
import {advanceMovementEpoch} from './movement-epoch.js';

// The caller authorizes the transfer and supplies a server-owned destination.
// Persist these two views in the same character write, including same-zone moves.
export function serverTransfer(hero,zone,x,y,now=Date.now()){
  if(!hero||typeof hero!=='object'||!Number.isInteger(zone)||zone<0||zone>=100000||!hopLeZone(zone)
    ||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||!Number.isSafeInteger(now)||now<0)throw Error('server-transfer-destination');
  const position=movementLanding(zone,x,y);
  if(!position)throw Error('server-transfer-terrain');
  advanceMovementEpoch(hero);
  const srv=hero.srv&&typeof hero.srv==='object'&&!Array.isArray(hero.srv)?hero.srv:(hero.srv={});
  hero.viTri={...position};
  srv.vt={...position,c:0,t:now,credit:GH.diChuyen.dungSai};
  return {z:zone,at:[position.x,position.y]};
}
