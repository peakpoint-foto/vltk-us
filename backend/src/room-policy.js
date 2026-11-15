import {realmPolicy} from './realm-policy.js';

const ACTIVITIES = Object.freeze(['presence','shared-pve','town-pve','vuot-ai']);
const MESSAGES = new Map([
  ['vao','presence'],['qcVao','shared-pve'],['qcSinh','shared-pve'],
  ['qcBo','shared-pve'],['qcd','shared-pve'],['mcv','town-pve'],
  ['vaVao','vuot-ai'],['vaTick','vuot-ai'],['vaCast','vuot-ai'],['vad','vuot-ai'],['vah','vuot-ai'],['vaAn','vuot-ai'],
]);

export function roomActivityAllowed(env, activity) {
  realmPolicy(env);
  return ACTIVITIES.includes(activity);
}
export function roomMessageAllowed(env, type) {
  return roomActivityAllowed(env, MESSAGES.get(type));
}
