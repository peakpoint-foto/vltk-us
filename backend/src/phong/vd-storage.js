// Viem De commits actor state and admission together before publishing WS output.
// Per-room/member keys avoid rewriting all historical rooms for every hit.
const MAPS=['hp','vt','tv','cd','optionControl','streams'];
const storageOf=owner=>owner.state?.storage;
function roomsOf(owner,scope){return scope?new Set([scope]):new Set([...(owner.phongVD?.values()||[]),...[...(owner.vdMembers?.values()||[])].map(m=>m.ph)]);}
function roomId(room){return room.vdId||(room.vdId=crypto.randomUUID());}
function pack(room){
  const data={};
  for(const [key,value] of Object.entries(room)) if(key!=='dangChay') data[key]=value instanceof Map?[...value]:value;
  return structuredClone(data);
}
function unpack(data,room={}){
  for(const key of Object.keys(room)) if(key!=='dangChay')delete room[key];
  Object.assign(room,structuredClone(data));
  for(const key of MAPS)room[key]=new Map(room[key]||[]);
  room.dangChay=null;return room;
}
function capture(owner,scope){
  const rooms=new Map();for(const room of roomsOf(owner,scope))rooms.set(roomId(room),{room,data:pack(room),running:!!room.dangChay});
  return {scope,rooms,current:[...(owner.phongVD||[])].filter(([,room])=>!scope||room===scope).map(([key,room])=>[key,roomId(room)]),
    members:[...(owner.vdMembers||[])].filter(([,m])=>!scope||m.ph===scope).map(([key,m])=>[key,{...m,ph:roomId(m.ph)}]),
    sockets:new Map([...(owner.socks||[])].filter(s=>!scope||s.phong===scope).map(s=>[s,{id:s.phong?roomId(s.phong):null,vdThu:s.vdThu,vdStream:s.vdStream,characterId:s.characterId}]))};
}
function restore(owner,before){
  for(const room of new Set([...roomsOf(owner,before.scope),...[...before.rooms.values()].map(r=>r.room)]))if(room.dangChay)clearInterval(room.dangChay);
  const rooms=new Map();for(const [id,saved] of before.rooms)rooms.set(id,unpack(saved.data,saved.room));
  if(before.scope){
    for(const [key,room] of owner.phongVD)if(room===before.scope)owner.phongVD.delete(key);
    for(const [key,m] of owner.vdMembers||[])if(m.ph===before.scope)owner.vdMembers.delete(key);
  }else{owner.phongVD=new Map();owner.vdMembers=new Map();}
  for(const [key,id] of before.current)owner.phongVD.set(key,rooms.get(id));
  if(!owner.vdMembers)owner.vdMembers=new Map();
  for(const [key,m] of before.members)owner.vdMembers.set(key,{...m,ph:rooms.get(m.ph)});
  for(const [s,value] of before.sockets){s.phong=!s.closed&&owner.socks?.has(s)?rooms.get(value.id)||null:null;s.vdThu=value.vdThu;s.vdStream=value.vdStream;s.characterId=value.characterId;}
  // Disconnect cleanup can run while storage is awaited; it must win over
  // rollback. Restore game state without resurrecting a departed participant.
  for(const room of rooms.values()){
    const live=new Set([...(owner.socks||[])].filter(s=>!s.closed&&s.phong===room).map(s=>s.ten));
    for(const name of room.tv.keys())if(!live.has(name))room.tv.delete(name);
    if(!room.tv.has(room.chu))room.chu=room.tv.keys().next().value||'';
  }
  for(const [id,saved] of before.rooms)if(saved.running&&rooms.get(id).tv.size)rooms.get(id).dangChay=startVdTimer(owner,rooms.get(id));
}
function rowsOf(owner,scope){
  const rows=new Map();
  for(const room of roomsOf(owner,scope)){
    const id=roomId(room);
    const data=pack(room);delete data.tv;delete data.chu;delete data.gio;
    rows.set('vd:r:'+id,{v:1,data});
  }
  for(const [key,room] of owner.phongVD||[])if(!scope||room===scope)rows.set('vd:c:'+key,{v:1,id:roomId(room)});
  for(const [key,m] of owner.vdMembers||[])if(!scope||m.ph===scope)rows.set('vd:m:'+key,{v:1,...m,ph:roomId(m.ph)});
  return rows;
}
function cache(owner){return owner.vdStored||(owner.vdStored=new Map());}
function trimCache(owner){
  const sockets=[...(owner.socks||[])].filter(s=>!s.closed&&s.phong);
  const liveRooms=new Set(sockets.map(s=>s.phong));
  const liveMembers=new Set(sockets.map(s=>s.uid+':'+(s.o|0)+':'+roomId(s.phong)));
  for(const [key,m] of owner.vdMembers||[])if(!liveMembers.has(key+':'+roomId(m.ph)))owner.vdMembers.delete(key);
  for(const [key,room] of owner.phongVD||[])if(!liveRooms.has(room)&&!room.tv.size){if(room.dangChay)clearInterval(room.dangChay);owner.phongVD.delete(key);}
  const keep=new Set([...roomsOf(owner)].map(room=>'vd:r:'+roomId(room)));
  for(const key of owner.phongVD.keys())keep.add('vd:c:'+key);
  for(const key of owner.vdMembers?.keys()||[])keep.add('vd:m:'+key);
  for(const key of cache(owner).keys())if(!keep.has(key))cache(owner).delete(key);
}
async function loadRow(owner,key){
  const storage=storageOf(owner);if(!storage)return;
  const value=await storage.get(key);
  if(value!==undefined){if(value.v!==1)throw Error('vd-storage-version');cache(owner).set(key,JSON.stringify(value));}
  return value;
}
async function loadRoom(owner,id){
  for(const room of roomsOf(owner))if(room.vdId===id)return room;
  const value=await loadRow(owner,'vd:r:'+id);
  if(!value||!value.data||value.data.vdId!==id)throw Error('vd-room-snapshot-missing');
  return unpack({...value.data,tv:[],chu:''});
}
export async function loadVdMember(owner,uid,slot){
  const key=uid+':'+slot;
  if(owner.vdMembers?.has(key))return owner.vdMembers.get(key);
  if(!Number.isSafeInteger(uid)||uid<=0||!Number.isInteger(slot)||slot<0||slot>2)return;
  const value=await loadRow(owner,'vd:m:'+key);if(!value)return;
  const member={...value,ph:await loadRoom(owner,value.ph)};delete member.v;
  if(!owner.vdMembers)owner.vdMembers=new Map();owner.vdMembers.set(key,member);return member;
}
export async function loadVdCurrent(owner,key){
  if(owner.phongVD.has(key))return owner.phongVD.get(key);
  const value=await loadRow(owner,'vd:c:'+key);if(!value)return;
  const room=await loadRoom(owner,value.id);owner.phongVD.set(key,room);return room;
}
export function sendVD(owner,sock,message){
  if(owner.vdOutbox){owner.vdOutbox.push([sock,message]);return;}
  sock.ws.send(message);
}
export function startVdTimer(owner,room){
  return setInterval(()=>{
    vdEvent(owner,()=>owner.tickVD(room),room).catch(error=>{
      if(room.dangChay)clearInterval(room.dangChay);room.dangChay=null;
      console.error('vd-tick-storage',String(error?.message||error));
      for(const sock of owner.socks||[])if(sock.phong===room){try{sock.ws.close(1011,'khong luu duoc phong');}catch{}}
    });
  },1000);
}
export function vdEvent(owner,action,scope){
  const work=(owner.vdQueue||Promise.resolve()).catch(()=>{}).then(async()=>{
    const storage=storageOf(owner);
    // Lightweight unit fixtures without a DurableObjectState retain their old
    // in-memory contract. Every deployed Phong has persistent storage.
    if(!storage)return action();
    const before=capture(owner,scope),priorRows=rowsOf(owner,scope);let committed=false;owner.vdOutbox=[];
    try{
      const result=await action(),rows=rowsOf(owner,scope),known=cache(owner);
      const changed=[...rows].filter(([key,value])=>known.get(key)!==JSON.stringify(value));
      // Room snapshots are retained for pending/legacy claims, never deleted
      // merely because the reusable room key has advanced to another run.
      const removed=[...priorRows.keys()].filter(key=>!rows.has(key)&&!key.startsWith('vd:r:'));
      if(changed.length||removed.length)await storage.transaction(async txn=>{
        for(const [key,value] of changed)await txn.put(key,value);
        for(const key of removed)await txn.delete(key);
      });
      committed=true;
      for(const [key,value] of changed)known.set(key,JSON.stringify(value));for(const key of removed)known.delete(key);
      const outbox=owner.vdOutbox;owner.vdOutbox=null;
      for(const [sock,message] of outbox)try{sock.ws.send(message);}catch{}
      trimCache(owner);
      return result;
    }catch(error){owner.vdOutbox=null;if(!committed)restore(owner,before);trimCache(owner);throw error;}
  });
  owner.vdQueue=work;return work;
}
