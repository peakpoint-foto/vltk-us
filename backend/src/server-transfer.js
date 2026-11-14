import {GH} from './gioihan.js';
import {hopLeZone} from './zone.js';

// The caller authorizes the transfer and supplies a server-owned destination.
// Persist these two views in the same character write, including same-zone moves.
export function serverTransfer(hero,zone,x,y,now=Date.now()){
  if(!hero||typeof hero!=='object'||!Number.isInteger(zone)||zone<0||zone>=100000||!hopLeZone(zone)
    ||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||!Number.isSafeInteger(now)||now<0)throw Error('server-transfer-destination');
  const position={z:zone,x:Math.round(x),y:Math.round(y)};
  const srv=hero.srv&&typeof hero.srv==='object'&&!Array.isArray(hero.srv)?hero.srv:(hero.srv={});
  hero.viTri={...position};
  srv.vt={...position,t:now,credit:GH.diChuyen.dungSai};
}
