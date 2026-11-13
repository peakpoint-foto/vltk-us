// Real local workerd D1; no remote account or production service.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {queueRoomReward,flushRoomRewards,claimRoomRewards} from '../src/room-rewards.js';
import {chayCoThu} from '../src/nguyentu.js';
import {tongExp} from '../src/thuong.js';
const runtimePath=process.env.AUDIT_MINIFLARE||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js';
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'receipt-audit',modules:true,script:'export default {fetch(){return new Response("local");}}',d1Databases:{DB:'local-receipts'},compatibilityDate:'2026-11-01'}));
try {
  const DB=await runtime.getD1Database('DB'),env={DB};
  await DB.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,ten TEXT UNIQUE); CREATE TABLE characters(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL); INSERT INTO users VALUES(1,'runtimeowner');");
  const initial={name:'RuntimeActor',lvl:60,exp:0,gold:0,bag:[],equip:{}};
  await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').bind(JSON.stringify(initial)).run();
  const room={env},owner={uid:1,o:0,characterId:1};
  queueRoomReward(room,'snCho','runtimeowner',owner,'snThuong',37,1250000,[],{dem:1,toiDa:3});
  await flushRoomRewards(room,'runtimeowner');
  const claim=()=>chayCoThu({env,request:new Request('https://local.invalid')},c=>claimRoomRewards(c.env,1,0));
  const results=await Promise.all([claim(),claim()]);assert.equal(results.filter(Boolean).length,1);
  const read=async()=>JSON.parse((await DB.prepare('SELECT data FROM characters WHERE id=1').first()).data);
  assert.equal(tongExp(await read())-tongExp(initial),1250000);
  assert.equal(results.find(Boolean).output.snThuong.events[0].dem,1);
  console.log('PASS local workerd D1 competing receipt claims credit full1250000 EXP exactly once');
  queueRoomReward(room,'snCho','runtimeowner',owner,'snThuong',37,77,[],{dem:2,toiDa:3});await flushRoomRewards(room,'runtimeowner');
  const before=await read();
  await DB.exec("CREATE TRIGGER fail_marker BEFORE UPDATE OF claimed ON room_rewards BEGIN SELECT RAISE(ABORT,'runtime marker failure'); END;");
  await assert.rejects(claim,/runtime marker failure/);assert.equal(tongExp(await read()),tongExp(before));
  await DB.exec('DROP TRIGGER fail_marker');await claim();assert.equal(tongExp(await read())-tongExp(before),77);assert.equal(await claim(),null);
  console.log('PASS local workerd D1 receipt-marker failure rolls back EXP and retry grants once');
} finally {await runtime.dispose();}
