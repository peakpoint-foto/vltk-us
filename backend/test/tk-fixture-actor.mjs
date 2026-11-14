// Unit-only actor setup. Native tests obtain these fields through real D1/WS.
import assert from 'node:assert/strict';
import {projectTkActor} from '../src/tongkim-actor.js';
export function tkActorFixture(sock,x=2000,y=2000){
  sock.o??=0;sock.characterId??=sock.uid;sock.zone=380;sock.roomZone=380;
  const ver=(sock.tkActor?.ver??0)+1,epoch=sock.tkActor?.epoch??0;
  const hero={name:sock.ten,viTri:{z:380,x,y},srv:{travelEpoch:epoch,vt:{z:380,x,y,t:Date.now(),credit:0},mau:{hp:1}}};
  assert.equal(projectTkActor(sock,{id:sock.characterId,ver},hero),true);
  return sock;
}
export function tkPacket(sock,message){
  assert.ok(sock.tkActor,'install a trusted unit actor explicitly before sending');
  return {...message,...(message.d?{d:message.d.map(row=>row.length<3?[...row,'']:row)}:{}),frame:{cid:sock.characterId,epoch:sock.tkActor.epoch}};
}
