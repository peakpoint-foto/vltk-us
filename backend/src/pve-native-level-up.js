// Internal draft only. Every yielded callback must finish before any commit or delivery.
// Resistance arrays here use LevelUp source order: fire,cold,poison,light,physics.
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native level int32 is required');return value|0;};
const byte=value=>{value=int32(value);if(value<0||value>255)throw new RangeError('Native rebirth byte is required');return value;};
const int64=value=>{if(typeof value!=='bigint'||value< -9223372036854775808n||value>9223372036854775807n)throw new RangeError('Native level signed64 is required');return value;};
const decimal64=value=>{if(typeof value!=='string'||!/^(-?(0|[1-9][0-9]*))$/.test(value))throw new RangeError('Exact level catalog decimal is required');return int64(BigInt(value));};
const array=(value,size)=>{if(!Array.isArray(value)||value.length!==size)throw new RangeError('Native level array is required');return Array.from(value,int32);};
const seriesRow=(table,series)=>{
 series=int32(series);
 if((series>>>0)>4)return null;
 const row=table?.series?.[series];if(!row)throw new RangeError('Missing owned native series table');return row;
};
export function nativeLevelExp(table,level,rebirth){
 level=int32(level);rebirth=int32(rebirth);
 if(((level-1)>>>0)>199||rebirth<0||rebirth>5)return 4294967295n;
 const row=table?.levels?.[level-1];if(!row)throw new RangeError('Missing owned native level table');
 const base=BigInt(int32(row.base));
 const extra=rebirth===0?BigInt(int32(row.extra))*10000n:decimal64(row.rebirth?.[rebirth-1]);
 return BigInt.asIntN(64,base+extra);
}
const RESIST_KEYS=['fireResistPerLevel','coldResistPerLevel','poisonResistPerLevel','lightResistPerLevel','physicsResistPerLevel'];
export function nativeLevelResist(table,series,type,level,rebirth,floor){
 type=int32(type);level=int32(level);rebirth=int32(rebirth);
 if(type<0||type>4)throw new RangeError('Native level resistance type is required');
 const row=seriesRow(table,series);
 if(!row||((level-1)>>>0)>199)return 0;
 const coefficient=int32(row[RESIST_KEYS[type]]);
 const effective=coefficient<0&&level>120?120:level;
 let value=Math.trunc(Math.imul(effective,coefficient)/100)|0;
 if(rebirth!==0)value=Math.max(value,int32(floor));
 return value;
}
export function* nativeLevelUpFlow(input,bUp,table){
 bUp=int32(bUp);
 return yield* nativeLevelUpSteps(structuredClone(input),bUp,table);
}
// Requires an exclusively owned transaction draft; cloned API remains above.
export function* nativeLevelUpSteps(state,bUp,table,teamField='teamEnabled'){
 if(teamField!=='teamEnabled'&&teamField!=='teamFlag')throw new TypeError('Explicit native team flag field is required');
 bUp=int32(bUp);
 int64(state.experience);state.experience=0n;
 const level=int32(state.level);
 if(bUp!==0?level>199:level<=1)return state;
 const direction=bUp!==0?1:-1;
 state.level=(level+direction)|0;
 const rebirth=byte(state.rebirth);
 state.nextLevelExp=nativeLevelExp(table,state.level,rebirth);
 state.attributePoints=(int32(state.attributePoints)+5*direction)|0;
 state.skillPoints=(int32(state.skillPoints)+direction)|0;
 const row=seriesRow(table,state.series),sex=int32(state.sex);
 const growth=key=>row?int32(row[key]):0;
 state.baseLife=(int32(state.baseLife)+Math.imul(direction,growth('lifePerLevel')))|0;
 state.lifeMax=[state.baseLife,state.baseLife];
 state.baseStamina=(int32(state.baseStamina)+Math.imul(direction,growth(sex===0?'staminaMalePerLevel':'staminaFemalePerLevel')))|0;
 state.staminaMax=state.baseStamina;
 state.staminaSitAdd=Math.max(1,Math.trunc(Math.imul(int32(state.staminaSitRate),state.staminaMax)/1000))|0;
 state.baseMana=(int32(state.baseMana)+Math.imul(direction,growth('manaPerLevel')))|0;
 state.manaMax=[state.baseMana,state.baseMana];
 state.resistance=RESIST_KEYS.map((_,type)=>nativeLevelResist(table,state.series,type,state.level,rebirth,state.rebirthResistanceFloor));
 state.resistanceBaseline=[...state.resistance];
 state.currentResistanceMax=array(state.resistanceMax,5);
 const camp=int32(state.camp);
 yield {kind:'updateCurrentData',value:1,state};
 yield {kind:'setPhysicalDamage',state};
 state.camp=camp;
 state.life=Math.max(...array(state.lifeMax,2));
 state.stamina=int32(state.staminaMax);
 state.mana=Math.max(...array(state.manaMax,2));
 yield {kind:'syncLevel',state};
 if(int32(state[teamField])!==0)yield {kind:'teamLevel',level:int32(state.level),state};
 if(int32(state.tongEnabled)!==0)yield {kind:'tongLevel',level:int32(state.level),state};
 if(bUp!==0)yield {kind:'levelScript',path:'\\script\\global\\server_playerlevelup.lua',entry:'main',level:int32(state.level),state};
 if(byte(state.rebirth)!==0)yield {kind:'passiveTransLife',state};
 return state;
}
