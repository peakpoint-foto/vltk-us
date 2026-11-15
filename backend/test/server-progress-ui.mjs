import assert from 'node:assert/strict';
import fs from 'node:fs';
import {World} from '../../src/game/world.js';
import {syncServerLevel} from '../../src/game/server-progress.js';
const hero={lvl:40},calls=[],world={hero,levelUp:n=>calls.push(n)};
hero.lvl=41;assert.equal(syncServerLevel(hero,world,40),1);assert.deepEqual(calls,[1],'tui level change triggers native stat/level notification once');
assert.equal(syncServerLevel(hero,world,41),0);assert.deepEqual(calls,[1],'same snapshot cannot award another level transition');
hero.lvl=39;assert.equal(syncServerLevel(hero,world,41),-2);assert.deepEqual(calls,[1],'level loss uses existing lower-level cleanup');
assert.equal(syncServerLevel(hero,{hero:{}},40),0);assert.equal(syncServerLevel(hero,null,40),0);
for(const value of [undefined,0,NaN,201,'40'])assert.equal(syncServerLevel(hero,world,value),0);
for(const [hp,managed]of [[0,false],[0,true],[50,true]]){const h={lvl:41,srv:managed?{privateMana:{cid:10}}:{}},p={hp,hpMax:100,mp:18.25,mpMax:100},w={hero:h,player:p,text(){},refreshStats(full){p.hpMax=120;p.mpMax=120;if(full){p.hp=120;p.mp=120;}else if(p.hp>0){p.hp=Math.round(p.hp*1.2);p.mp=Math.round(p.mp*1.2);}},levelUp:World.prototype.levelUp};syncServerLevel(h,w,40);if(hp===0)assert.equal(p.hp,0,'late reward never revives a dead World');if(managed)assert.equal(p.mp,18.25,'level notification cannot invent managed mana');}
const main=fs.readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8'),block=main.slice(main.indexOf('function applyServer(j, at)'),main.indexOf('function nhanThuong()'));
assert.ok(block.indexOf('const previousLevel=hero.lvl;')<block.indexOf('if (j.tui)'),'capture level before either authoritative snapshot mutates hero');
assert.ok(block.indexOf('syncServerLevel(hero,world,previousLevel)')>block.indexOf('Object.assign(hero, j.nv)'),'both tui and nv updates must precede one level transition');
assert.ok(block.includes('j.pveKq?.tin'),'show server private reward notices alongside existing rewards');
console.log('Server progress UI: tui/nv level transition once, lower-level cleanup, World identity, and private reward notices wired');
