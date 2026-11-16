import assert from 'node:assert/strict';
import test from 'node:test';

test('room messages explicitly allow reviewed presence/shared/town/VA only',async()=>{
  const {roomMessageAllowed,roomActivityAllowed}=await import('../src/room-policy.js');
  for(const REALM_ID of ['ctc','phlt']) {
    const env={REALM_COMPAT:'1',REALM_ID};
    for(const type of ['vao','qcVao','qcSinh','qcBo','qcd','mcv','vaVao','vad','vah','vaAn'])assert.equal(roomMessageAllowed(env,type),true,type);
    for(const type of ['vdVao','vdQaWave','vdd','vdh','vdAn','tkVao','tkn','tkh','tkd','phVao','phd','phn','phAn','phh','bst','nst','vaQaWave','vaSpawn','unknown',null,['qcVao']])assert.equal(roomMessageAllowed(env,type),false,String(type));
    for(const activity of ['viem-de','tong-kim','phong-hoa','world-boss','san-nhim'])assert.equal(roomActivityAllowed(env,activity),false);
  }
  assert.throws(()=>roomMessageAllowed({},'vao'),/realm-config/);
});
test('Durable Object refuses unreviewed result routes and missing realm before storage access',async()=>{
  const {Phong}=await import('../src/phong/index.js');
  const DB={prepare(){throw Error('storage accessed before gate');}};
  for(const REALM_ID of ['ctc','phlt']) {
    const room=new Phong({}, {REALM_ID,DB});
    const response=await room.fetch(new Request('https://local.invalid/vd-ket',{method:'POST',body:'{}'}));
    assert.equal(response.status,503);assert.equal((await response.json()).ma,'activity-disabled');
  }
  const response=await new Phong({}, {DB}).fetch(new Request('https://local.invalid/nhip',{method:'POST',body:'{}'}));
  assert.equal(response.status,503);assert.equal((await response.json()).ma,'realm-config');
});

test('presence join in a legacy battlefield cannot auto-start its old combat room',async()=>{
  const {Phong}=await import('../src/phong/index.js');
  const room=new Phong({}, {REALM_ID:'ctc',DB:{prepare:()=>({bind:()=>({first:async()=>({id:1,data:JSON.stringify({name:'Fixture',lvl:60,equip:{},skills:{},viTri:{z:380}})})})})}});
  let starts=0;room.vaoPhongTK=async()=>{starts++;};
  assert.equal(await room.vaoWS({uid:1,roomZone:380},{o:0,zone:380}),true);
  assert.equal(starts,0);
});

test('room alarm with missing realm fails before storage or reward publication',async()=>{
  const {Phong}=await import('../src/phong/index.js');let touched=false;
  const room=new Phong({storage:{get:async()=>{touched=true;throw Error('storage-before-policy');}}},{});
  await assert.rejects(()=>room.alarm(),/realm-config/);assert.equal(touched,false);
});
