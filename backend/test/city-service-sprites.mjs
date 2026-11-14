import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {WEB,docJson} from '../../tools/chuan-hoa/lib.mjs';
import {decodeSpr} from '../../src/jx/spr.js';
const pack=docJson('assets/web/npc/npc.json');
for(const[type,count]of [['hoangbaocau',96],['didung',144],['tieudaotusocap',80]]){
 const t=pack.types[type];assert.ok(t,`Missing source service NPC graphics: ${type}`);
 assert.equal(t.kind,'NormalNpc');
 for(const act of ['fightStand','stand1','stand2']){
  const a=t.acts[act];assert.equal(a.ms,60);
  const bytes=fs.readFileSync(path.join(WEB,'assets/web/npc',a.file));
  assert.ok(bytes.equals(fs.readFileSync(path.join(WEB,'../Client_VLTK',t.dir,type+'.spr'))));
  const s=decodeSpr(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  assert.equal(s.frames.length,count);assert.equal(s.h.dirs,type==='tieudaotusocap'?0:8);
  const meta=pack.files[a.file];assert.equal(meta.dirs,8);assert.equal(meta.per,count/8);assert.deepEqual(meta.anchor,[s.h.cx,s.h.cy]);
 }
 console.log('OK native service NPC sprite/frame/direction/anchor fidelity',type);
}
