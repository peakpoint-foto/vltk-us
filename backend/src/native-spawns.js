import SOURCE from './native-spawns.json';
import {pickNativeSpawn,nativeSpawnAllowed} from '../../src/game/native-spawn.js';
export const nativeSpawnKey=zone=>SOURCE.maps[zone]?.key||'';
export const sinhQuaiNguon=(zone,mob,random=Math.random)=>pickNativeSpawn(SOURCE.maps[zone],mob,random);
export const capHeQuaiHopLe=(zone,mob,level,series)=>nativeSpawnAllowed(SOURCE.maps[zone],mob,level,series);
export const capQuaiScript=(zone,mob)=>SOURCE.maps[zone]?.dynamic?.[mob]?.level??null;
