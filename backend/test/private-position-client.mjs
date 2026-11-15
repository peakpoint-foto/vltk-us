import assert from 'node:assert/strict';
import {PositionCursor} from '../../src/game/private-position.js';
const eventBefore=globalThis.addEventListener;globalThis.addEventListener=()=>{};const {Net}=await import('../../src/game/net.js');globalThis.addEventListener=eventBefore;
const ticket={v:1,cid:10,stream:'11111111-1111-4111-8111-111111111111',seq:0,zone:53,epoch:1};
const c=new PositionCursor(ticket,0);assert.deepEqual(c.next(0),{cid:10,stream:ticket.stream,seq:1});assert.throws(()=>c.next(1),/private-position/);assert.deepEqual(c.next(0).seq,2);
assert.equal(c.accept({...ticket,seq:2,zone:145,epoch:2},2),true);assert.equal(c.accept({...ticket,seq:1},1),false);assert.equal(c.accept({...ticket,seq:2},2),false);assert.equal(c.accept({...ticket,seq:3},3),false,'unissued ACK cannot advance client');
const oldCall=Net.call,oldCursor=Net._privatePosition,oldMe=Net.me,pending=[];Net.call=async(method,path,body)=>new Promise(resolve=>pending.push({body,resolve}));
try{
 Net.usePrivatePosition(null);const unsequenced=Net.pulse(0,{zone:53}),lateLegacy=assert.rejects(unsequenced,/private-position/);Net.usePrivatePosition(ticket,0);pending[0].resolve({tinId:0,online:1});await lateLegacy;pending.length=0;
 Net.usePrivatePosition(ticket,0);const old=Net.pulse(0,{zone:53}),newer=Net.pulse(0,{zone:145});const oldRejected=assert.rejects(old,/private-position/);
 pending[1].resolve({tinId:0,online:1,position:{...ticket,seq:2,zone:145,epoch:2}});await newer;pending[0].resolve({tinId:0,online:1,position:{...ticket,seq:1}});await oldRejected;
 const changed=Net.pulse(0,{zone:145});const rejected=assert.rejects(changed,/private-position/);Net.usePrivatePosition({...ticket,stream:'22222222-2222-4222-8222-222222222222'},0);pending[2].resolve({tinId:0,online:1,position:{...ticket,seq:3,zone:145,epoch:2}});await rejected;
 assert.deepEqual(pending.slice(0,2).map(p=>p.body.position.seq),[1,2]);
 Net.usePrivatePosition(null);const legacy=Net.pulse(0,{zone:53});assert.equal(pending[3].body.position,undefined);pending[3].resolve({tinId:0,online:1});await legacy;
 pending.length=0;Net.me={};Net.usePrivatePosition(ticket,0);const beforeLeave=Net.pulse(0,{zone:53}),lateBeforeLeave=assert.rejects(beforeLeave,/private-position/),leave=Net.leave(0);pending[1].resolve({position:{...ticket,seq:2}});await leave;pending[0].resolve({tinId:0,online:1,position:{...ticket,seq:1}});await lateBeforeLeave;
 console.log('Private position client: slot/CID/nonce cursor, monotonic issuance/ACK, old and replaced-session replies rejected before caller UI, legacy unchanged');
}finally{Net.call=oldCall;Net._privatePosition=oldCursor;Net.me=oldMe;}
