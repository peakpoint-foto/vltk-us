// Publish missing service NPC graphics byte-for-byte from the native client.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {WEB} from '../chuan-hoa/lib.mjs';
import {decodeSpr} from '../../src/jx/spr.js';
const client=path.resolve(WEB,'../Client_VLTK'),folder=path.join(client,'settings/npcres');
const gbk=new TextDecoder('gbk');
function table(title){
 const name=fs.readdirSync(folder).find(n=>n===title||gbk.decode(Buffer.from(n,'latin1'))===title);
 if(!name)throw Error('Missing native resource table '+title);
 return new Map(fs.readFileSync(path.join(folder,name),'latin1').split(/\r?\n/).filter(Boolean).slice(1).map(l=>{const row=l.split('\t');return[row[0],row];}));
}
const defs=table('人物类型.txt'),resources=table('普通npc资源.txt'),timing=table('普通npc资源信息.txt');
const out=path.join(WEB,'assets/web/npc'),file=path.join(out,'npc.json'),current=fs.readFileSync(file,'utf8'),pack=JSON.parse(current),check=!process.argv.includes('--sinh');
for(const type of ['hoangbaocau','didung','tieudaotusocap']){
 const def=defs.get(type),res=resources.get(type),info=timing.get(type);
 if(!def||def[1]!=='NormalNpc'||!res||!info)throw Error('Missing native NPC definition '+type);
 const dir=def[2].replaceAll('\\','/');
 if(!/^spr\/npcres\/[\w/]+$/.test(dir))throw Error('Unexpected native resource path '+dir);
 const acts={};
 for(const[index,act]of ['fightStand','stand1','stand2'].entries()){
  const name=res[index+1],values=info[index+1].replaceAll('"','').split(',').map(Number);
  if(!/^[\w-]+\.spr$/.test(name)||values.length!==3||!values.every(Number.isSafeInteger))throw Error('Invalid native action '+type);
  const key=dir+'/'+name,bytes=fs.readFileSync(path.join(client,key));
  const decoded=decodeSpr(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),h=decoded.h;
  // Some native SPR headers omit direction count; the resource table supplies it.
  if(h.frames!==values[0]||(h.dirs!==0&&h.dirs!==values[1])||values[1]<=0||h.frames%values[1]||values[2]<=0)throw Error('Native frame/timing mismatch '+type);
  if(!(h.cx||h.cy))throw Error('Native NPC requires an explicit anchor '+type);
  const frames=decoded.frames.filter(f=>f.w&&f.h),hash=createHash('md5').update(bytes).digest('hex');
  pack.files[key]={path:key,src:'loose:'+key,bytes:bytes.length,md5:hash,...h,dirs:values[1],per:h.frames/values[1],extra:0,
   bbox:[Math.min(...frames.map(f=>f.ox)),Math.min(...frames.map(f=>f.oy)),Math.max(...frames.map(f=>f.ox+f.w)),Math.max(...frames.map(f=>f.oy+f.h))],
   anchor:[h.cx,h.cy],anchorRule:'tâm',srcMd5:hash};
  acts[act]={file:key,ms:values[2]};
  const target=path.join(out,key);
  if(check){if(!fs.existsSync(target)||!fs.readFileSync(target).equals(bytes))throw Error('NPC sprite differs from source '+key);}
  else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}
 }
 pack.types[type]={dir,kind:def[1],acts,missing:[]};
}
const expected=JSON.stringify(pack);
if(check){if(current!==expected)throw Error('NPC service metadata differs from native source');}
else fs.writeFileSync(file,expected);
console.log('Native service sprites hoangbaocau/didung/tieudaotusocap: '+(check?'verified':'published'));
