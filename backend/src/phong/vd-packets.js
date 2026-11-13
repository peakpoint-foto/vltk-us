// Server-issued streams are scoped to the authenticated character and room.
// Retired IDs are never accepted again: an unknown resume ID gets a new UUID.
const CHANNELS=8;
const ownerKey=sock=>sock.uid+':'+(sock.o|0)+':'+sock.characterId;
export function bindVdStream(room,sock,resume){
  if(!room.streams)room.streams=new Map();
  const key=ownerKey(sock),channels=room.streams.get(key)||[];
  let channel=channels.find(c=>c.id===resume);
  if(!channel&&!resume&&sock.phong===room)channel=channels.find(c=>c.id===sock.vdStream);
  if(!channel){channel={id:crypto.randomUUID(),seq:0};channels.push(channel);while(channels.length>CHANNELS)channels.shift();}
  room.streams.set(key,channels);sock.vdStream=channel.id;return channel;
}
export function vdChannel(room,sock){return room.streams?.get(ownerKey(sock))?.find(c=>c.id===sock.vdStream);}
export function validVdEnvelope(room,sock,message){
  return message?.v===2&&message.epoch===room.vdId&&typeof message.stream==='string'&&message.stream===sock.vdStream&&!!vdChannel(room,sock);
}
