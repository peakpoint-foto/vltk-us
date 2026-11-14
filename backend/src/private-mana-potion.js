const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys;
export function manaPotion(hero,cid){
 const p=hero.srv?.privateManaPotion;if(p===undefined)return null;
 if(!exact(p,'cid,left,next,v,value')||p.v!==1||p.cid!==cid||!Number.isFinite(p.value)||p.value<=0||p.value>Number.MAX_SAFE_INTEGER||!Number.isSafeInteger(p.left)||p.left<1||p.left>10000||!Number.isSafeInteger(p.next)||p.next<1)throw Error('private-mana-potion');
 return p;
}
export function settleManaPotion(hero,cid,now,max,alive){
 const p=manaPotion(hero,cid);if(!p)return;
 if(!alive){delete hero.srv.privateManaPotion;return;}
 const n=Math.min(p.left,Math.max(0,Math.floor((now-p.next)/500)+1));
 hero.srv.mau.mp=Math.min(max,hero.srv.mau.mp+p.value*n);
 p.left-=n;p.next+=n*500;if(!p.left)delete hero.srv.privateManaPotion;
}
export function startManaPotion(hero,cid,effect,max,count=1){
 const [value,ticks]=effect;
 if(!Number.isFinite(value)||value<=0||!Number.isSafeInteger(ticks)||ticks<1||ticks>10000||!Number.isSafeInteger(count)||count<1||count>99)throw Error('private-mana-potion-source');
 const now=hero.srv.privateMana.t;
 // Each acknowledged bottle gets its first tick. As with World.drink,
 // replacing a potion discards its tail rather than stacking the duration.
 hero.srv.mau.mp=Math.min(max,hero.srv.mau.mp+value*count);
 if(ticks>1)hero.srv.privateManaPotion={v:1,cid,value,left:ticks-1,next:now+500};
 else delete hero.srv.privateManaPotion;
}
export function manaPotionSnapshot(hero,cid){
 const p=manaPotion(hero,cid);return p?{value:p.value,left:p.left,delayMs:Math.max(0,p.next-hero.srv.privateMana.t)}:null;
}
