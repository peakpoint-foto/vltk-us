// Conservative finite bounds for the existing WEB projectile engine, not a
// collision simulator. Missing geometry is never claimed to be native parity.
import {installVoCong,lvAttrs,LAP_LAI,kindOf,CAST_T,CAST_HIT_AT} from '../../src/game/vocong.js';
import {atkFrames} from '../../src/game/rules.js';
import {PRIVATE_COMBAT,PRIVATE_CAST_DELIVERY_MS} from '../../backend/src/private-combat-limits.js';
const DMG=/^(physicsenhance_p|physicsdamage_v|colddamage_v|firedamage_v|lightingdamage_v|poisondamage_v|magicdamage_v)$/;
const empty=()=>({frames:0,perTarget:0,total:0,loose:false,repeatLoose:false});
export function compilePrivateCastEnvelope(db,pack,factions,targetBound){
 if(!Number.isSafeInteger(targetBound)||targetBound<1)throw Error('cast-envelope-target-bound');
 class World{}installVoCong(World);
 const w=new World();w.P={vc:pack,skillDb:db,factions};
 const memo=new Map();
 const checked=r=>{if(!Number.isFinite(r.frames)||r.frames<0||![r.perTarget,r.total].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('cast-envelope-overflow');return r;};
 function merge(out,child,count=1,delay=0){
  if(!count)return;out.frames=Math.max(out.frames,delay+child.frames);out.perTarget+=child.perTarget*count;out.total+=child.total*count;out.loose||=child.loose;out.repeatLoose||=child.repeatLoose;checked(out);
 }
 function walk(id,lv,depth=0,lap=1){
  const key=[id,lv,depth,lap].join(':');if(memo.has(key))return memo.get(key);
  const k=pack.sk(id);if(!k||depth>6)return empty();
  const a=lvAttrs(db[id],lv),eventLv=a.skill_eventskilllevel?.[0]||lv,out=empty();
  if(k.kid){
   const count=Math.max(1,k.num||1),gap=k.genData?(k.style===1&&k.form===12?w.manyGap(id,k):k.genData):0;
   merge(out,walk(k.kid,k.kidLv>0?k.kidLv:lv,depth+1),count,(count-1)*gap+(gap?1:0));
  }else if(k.mis){
   const d=pack.mi(k.mis);if(d){
    const n=Math.max(1,a.skill_misslenum_v?.[0]||k.num||1),G=k.genData||0,mid=(n-1)/2,P1=k.p?.[0]||0;
    if(!Number.isSafeInteger(n)||n>1000||!Number.isSafeInteger(G)||G<0)throw Error('cast-envelope-emission-shape');
    let shots=0,delay=0;
    const ordered=k.gen===2&&G>0;
    const normalDelay=i=>ordered?i*G:k.gen===5?Math.round(Math.abs(i-mid))*G:k.gen===3?(n-1)*G:0;
    const gridDelay=i=>k.gen===1?G:k.gen===2?i*G:k.gen===3?i*G+Math.max(0,G-1):k.gen===4?Math.max(0,G-1):k.gen===5?Math.round(Math.abs(i-mid))*G:0;
    if(k.form===6||k.form===7){
     const half=Math.floor(n/2),lim=Math.floor(n*n/4);
     for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(P1!==1||(i-half)**2+(j-half)**2<=lim){shots++;delay=Math.max(delay,gridDelay(i*n+j));}
    }else{
     shots=n;for(let i=0;i<n;i++)delay=Math.max(delay,[0,2,3,4].includes(k.form)?normalDelay(i):k.form===5?i*2+normalDelay(i):ordered?normalDelay(i):P1?0:i*3);
    }
    const life=a.missle_lifetime_v?.[0]||d.life||1,end=delay+life+1;
    if(!Number.isFinite(life)||life<0)throw Error('cast-envelope-lifetime');out.frames=end;
    const pulse=!d.colVanish&&d.dmgInt>0?Math.floor((life+1)/d.dmgInt)+1:1,damage=!!db[id]?.target?.enemy&&!k.show&&Object.keys(a).some(key=>DMG.test(key));
    if(damage){
     out.perTarget=shots*pulse;
     // Vanishing missiles have a fixed number of collisions. Stationary area
     // pulses each see at most the current pool. Piercing/new generations need
     // the existing web budget as a conservative total rather than a fake cap41.
     out.total=shots*(d.colVanish&&!d.range?1:pulse*targetBound);
     if(!d.colVanish&&!(d.move===0&&d.range))out.loose=true;
    }
    const fly=a.skill_flyevent||(k.ev?.fly?[1,10,k.ev.fly]:null);
    if(fly?.[0]&&fly[2]&&fly[1]>0)merge(out,walk(fly[2],eventLv,depth+1),shots*Math.floor((life+1)/fly[1]),end);
    const collide=w.evOf(id,lv,'collide');
    if(collide){merge(out,walk(collide,eventLv,depth+1),shots*(d.colVanish?1:pulse*targetBound),end);if(!d.colVanish){out.loose=true;out.repeatLoose=true;}}
    const vanish=w.evOf(id,lv,'vanish');if(vanish)merge(out,walk(vanish,eventLv,depth+1),shots,end);
    const repeats=LAP_LAI[id]?.(lv)||1;if(lap<repeats)merge(out,walk(id,lv,depth,lap+1),1,end);
   }
  }
  const start=w.evOf(id,lv,'start');if(start)merge(out,walk(start,eventLv,depth+1));
  checked(out);memo.set(key,out);return out;
 }
 return(id,lv)=>{
  const k=pack.sk(id),kind=kindOf(db[id],db);let result=empty();
  if(k&&!['aura','passive','move'].includes(kind)){
   if(k.style===1&&k.form===11){
    const kid=pack.sk(k.kid),a=lvAttrs(db[k.kid],k.kidLv>0?k.kidLv:lv),damage=!!kid&&Object.keys(a).some(key=>DMG.test(key));
    result={frames:w.dashN(k)+1,perTarget:damage?1:0,total:damage?targetBound:0,loose:false};
   }else result=walk(id,lv);
  }
  // Payment now precedes the root animation. Reserve its finite worst-case
  // windup, without increasing projectile hit quotas during that wait.
  const windup=kind==='attack'&&!(k?.style===1&&k?.form===11)?Math.ceil(atkFrames(CAST_T,-90)/18*1000*CAST_HIT_AT):0;
  const effectWindowMs=Math.ceil(result.frames/18*1000),windowMs=effectWindowMs+windup,seconds=(effectWindowMs+PRIVATE_CAST_DELIVERY_MS)/1000;
  const conservative=result.loose&&(result.perTarget>0||result.total>0);
  const perTarget=conservative&&result.repeatLoose?Math.max(result.perTarget,Math.ceil(PRIVATE_COMBAT.targetBurst+PRIVATE_COMBAT.targetRate*seconds)):result.perTarget;
  const total=conservative?Math.max(perTarget,result.total,Math.ceil(PRIVATE_COMBAT.burst+PRIVATE_COMBAT.rate*seconds)):Math.max(perTarget,result.total);
  checked({...result,perTarget,total});return{v:1,windowMs,perTarget,total,loose:result.loose};
 };
}
