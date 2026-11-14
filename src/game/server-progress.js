// The level before processing the response must be captured before tui/nv
// assignment. Both fields can describe the same authoritative transition.
export function syncServerLevel(hero,world,before){
 const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=200;
 if(!hero||!world||world.hero!==hero||!valid(before)||!valid(hero.lvl))return 0;
 const up=hero.lvl-before;
 const managed=hero.srv&&(hero.srv.privateMana!==undefined||hero.srv.privateCastPayments!==undefined||hero.srv.privateManaPotion!==undefined);
 if(up>0)world.levelUp(up,{full:!(world.player?.hp<=0),preserveMana:!!managed});
 return up;
}
