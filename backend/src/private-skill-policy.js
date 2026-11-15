// Cast metadata only. A future cast ledger must pay ONCE per accepted cast, not
// per victim, missile or hit packet. Zero is the separate ordinary attack path.
import CATALOG from './private-skill-policy.json';
export function privateSkillPolicy(hero,id){
 if(!Number.isSafeInteger(id)||id<=0||!Object.hasOwn(CATALOG.skills,id))throw Error('private-skill-id');
 const level=hero?.skills?.[id],s=CATALOG.skills[id];
 if(!Number.isSafeInteger(level)||level<1)throw Error('private-unlearned-skill');
 if(!Number.isSafeInteger(hero?.lvl)||hero.lvl<1||hero.lvl>200||level>s.max||level>hero.lvl-s.req+1)throw Error('private-skill-level');
 if(!s.available)throw Error('private-skill-unavailable');
 return{id,level,kind:s.kind,costType:s.costType,eqt:s.eqt,horse:s.horse,phys:s.phys,form:s.form,...structuredClone(s.levels[level-1])};
}
