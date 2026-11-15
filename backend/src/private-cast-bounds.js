import {PRIVATE_CAST_DELIVERY_MS} from './private-combat-limits.js';
const keys=['loose','perTarget','total','v','windowMs'].sort().join(',');
export function validPrivateCastEnvelope(e){
 return !!e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).sort().join(',')===keys&&e.v===1&&typeof e.loose==='boolean'&&[e.windowMs,e.perTarget,e.total].every(n=>Number.isSafeInteger(n)&&n>=0)&&e.total>=e.perTarget;
}
export function privateCastDeadline(at,e){
 if(!Number.isSafeInteger(at)||at<1||!validPrivateCastEnvelope(e)||!Number.isSafeInteger(at+e.windowMs+PRIVATE_CAST_DELIVERY_MS))throw Error('private-cast-envelope-invalid');
 return at+e.windowMs+PRIVATE_CAST_DELIVERY_MS;
}
