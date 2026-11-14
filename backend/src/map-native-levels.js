import SOURCE from './map-native-levels.json';
import {pickRecordLevel} from '../../src/game/spawn-levels.js';
import {capQuaiScript} from './native-spawns.js';
export const capQuaiRegion = zone => SOURCE.maps[zone] || null;
export function chonCapQuaiNguon(zone,mob,random=Math.random){
 const rows=SOURCE.maps[zone]?.[mob];return rows?pickRecordLevel(rows,random):null;
}
// Special encounter levels are owned by their own producers.
export function capQuaiNguon(zone,mob,claimed,kind){
 if(![0,1,2].includes(kind))return null;
 const dynamic=capQuaiScript(zone,mob);if(dynamic!==null)return dynamic;
 const rows=SOURCE.maps[zone]?.[mob];if(!rows)return null;
 const level=Number.isFinite(claimed)?claimed:rows[0][0];
 return rows.reduce((best,[lv])=>Math.abs(lv-level)<Math.abs(best-level)?lv:best,rows[0][0]);
}
