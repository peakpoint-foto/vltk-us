import {privateManaSnapshot} from './private-mana.js';
import {privateResourceProfile} from './private-resource-profile.js';
export function privateFarmResourceReply(hero,cid){
 const mana=privateManaSnapshot(hero,cid);if(!mana)return null;
 const hp=hero.srv?.mau?.hp,profile=privateResourceProfile(hero);
 if(!Number.isFinite(hp)||hp<0)throw Error('private-resource-health');
 return{v:1,cid,at:Math.max(Date.now(),hero.srv.privateMana.t),mana,hp:{hp:Math.min(hp,profile.hpMax),hpMax:profile.hpMax}};
}
