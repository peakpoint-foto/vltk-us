// Sample one source placement first, then apply the engine's map overrides.
export function pickNativeSpawn(config,mob,random=Math.random){
 const dynamic=config?.dynamic?.[mob];if(dynamic)return {level:dynamic.level,series:dynamic.series};
 const rows=config?.records?.[mob];if(!rows?.length)return null;
 let ticket=Math.floor(random()*rows.reduce((n,r)=>n+r[2],0)),chosen=rows[rows.length-1];
 for(const row of rows){if(ticket<row[2]){chosen=row;break;}ticket-=row[2];}
 let [level,series]=chosen;
 if(config.autoLevel){const[lo,hi]=config.autoLevel;level=lo===hi?lo:lo+Math.floor(random()*(hi-lo+1));}
 if(config.autoSeries){
  const total=config.autoSeries.reduce((n,w)=>n+w,0);series=0;
  if(total>1){let roll=Math.floor(random()*total);for(let s=0;s<5;s++){if(roll<config.autoSeries[s]){series=s;break;}roll-=config.autoSeries[s];}}
 }
 return {level,series};
}

// null means there is no published placement for this producer/template.
export function nativeSpawnAllowed(config,mob,level,series){
 const dynamic=config?.dynamic?.[mob];if(dynamic)return level===dynamic.level&&series===dynamic.series;
 const rows=config?.records?.[mob];if(!rows?.length)return null;
 if(!Number.isInteger(level)||!Number.isInteger(series)||series<0||series>4)return false;
 if(config.autoLevel&&(level<config.autoLevel[0]||level>config.autoLevel[1]))return false;
 if(config.autoSeries){const total=config.autoSeries.reduce((n,w)=>n+w,0);if(total<=1?series!==0:config.autoSeries[series]<=0)return false;}
 return rows.some(([lv,se])=>(config.autoLevel||lv===level)&&(config.autoSeries||se===series));
}
