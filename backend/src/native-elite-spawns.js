import SOURCE from './native-elite-spawns.json';
export function rollNativeElite(zone,random=Math.random){
 const rate=SOURCE.maps[zone]?.rate||0;
 return rate>0&&Math.floor(random()*SOURCE.range)<rate?1:0;
}
