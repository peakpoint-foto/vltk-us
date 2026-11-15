import {validDrinkStream} from './drink-stream.js';
const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,keys)=>object(o)&&Object.keys(o).sort().join(',')===keys;
export const privatePositionEnabled=h=>object(h?.srv)&&h.srv.privatePosition!==undefined;
export function readPrivatePosition(hero,cid){
 const s=hero.srv?.privatePosition;if(s===undefined)return null;
 if(!exact(s,'cid,epoch,seq,stream,v,zone')||s.v!==1||s.cid!==cid||!validDrinkStream(s.stream)||!integer(s.seq)||!integer(s.epoch,1)||!integer(s.zone)||s.zone>=100000)throw Error('private-position-invalid');
 return s;
}
export function issuePrivatePosition(hero,cid,zone){
 const old=readPrivatePosition(hero,cid),epoch=(old?.epoch||0)+1;
 if(!integer(cid,1)||!integer(zone)||zone>=100000||!integer(epoch,1))throw Error('private-position-invalid');
 if(!object(hero.srv))hero.srv={};
 hero.srv.privatePosition={v:1,cid,stream:crypto.randomUUID(),seq:0,zone,epoch};
 return{...hero.srv.privatePosition};
}
export function advancePrivatePosition(hero,cid,packet,zone){
 const s=readPrivatePosition(hero,cid);
 if(!s){if(packet!==undefined)throw Error('private-position-unbound');return null;}
 if(!exact(packet,'cid,seq,stream')||packet.cid!==cid||packet.stream!==s.stream||!integer(packet.seq,1)||packet.seq<=s.seq)throw Error('private-position-stale');
 if(!integer(zone)||zone>=100000)throw Error('private-position-invalid');
 const epoch=s.epoch+(zone!==s.zone?1:0);if(!integer(epoch,1))throw Error('private-position-invalid');
 Object.assign(s,{seq:packet.seq,zone,epoch});return{...s};
}
export const validPositionBinding=b=>exact(b,'cid,epoch,stream')&&integer(b.cid,1)&&validDrinkStream(b.stream)&&integer(b.epoch,1);
export function privatePositionBinding(hero,cid,zone){
 if(!hero)return null;
 const s=readPrivatePosition(hero,cid);if(!s)return null;
 if(s.zone!==zone)throw Error('private-position-zone');
 return{cid:s.cid,stream:s.stream,epoch:s.epoch};
}
export const samePositionBinding=(a,b)=>a===null&&b===null||validPositionBinding(a)&&validPositionBinding(b)&&a.cid===b.cid&&a.stream===b.stream&&a.epoch===b.epoch;
export function assertPositionBinding(hero,cid,zone,expected){
 if(!samePositionBinding(privatePositionBinding(hero,cid,zone),expected))throw Error('private-position-stale');
}
