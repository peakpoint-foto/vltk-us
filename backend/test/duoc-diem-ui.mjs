import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const start = source.indexOf("async function duocDiemGoi("), code = source.slice(start, source.indexOf("\n}\n", start) + 3);
const calls = [], applied = [], dialogs = [], messages = [], actor = { slot: 0 };
let finish;
const context = vm.createContext({ hero: actor, world: null, Net: { duocDiem: (slot, body) => { calls.push([slot, body]); return new Promise(r => { finish = r; }); } },
  applyServer: j => applied.push(j), NPCD: { choose: (...args) => dialogs.push(args) }, P: { hud: { msg: text => messages.push(text) } } });
vm.runInContext(code, context);
context.Net.flush = async () => {}; context.GW={openShop:()=>{},refresh:()=>{}}; context.NPCD.close=()=>{};
const response = { text: "Mua Xạ hương", options: [["Mua Xạ hương", "muaXaHuong"]], buoc:10250, nv: { taskPc: { 10: 10250 } } };
vm.runInContext('duocDiemGoi()', context); await new Promise(r => setImmediate(r)); context.hero = { slot: 1 }; finish(response);
await new Promise(r => setImmediate(r)); assert.equal(applied.length, 0); assert.equal(dialogs.length, 0);
context.hero = actor; vm.runInContext('duocDiemGoi()', context); await new Promise(r => setImmediate(r)); finish(response); await new Promise(r => setImmediate(r));
assert.equal(applied.length, 1); assert.equal(dialogs.length, 1);
const before = calls.length; context.hero = { slot: 1 }; dialogs[0][3][0][1](); assert.equal(calls.length, before, "callback hội thoại cũ không thao tác lên nhân vật mới");
let rejectNow; context.hero = actor; context.Net.duocDiem = () => new Promise((r,reject)=>{rejectNow=reject;});
vm.runInContext('duocDiemGoi()', context); await new Promise(r=>setImmediate(r)); context.hero = { slot: 1 }; rejectNow(new Error('old-error')); await new Promise(r => setImmediate(r)); assert.equal(messages.length, 0);
console.log("Dược điếm UI: bỏ response/callback/lỗi cũ sau đổi nhân vật, đúng nhân vật vẫn mở thoại đạt");

const sends=[],opened=[];context.hero=actor;context.Net.duocDiem=async(slot,b)=>{sends.push([slot,b]);return response;};dialogs[0][3][0][1]();await new Promise(r=>setImmediate(r));assert.deepEqual(JSON.parse(JSON.stringify(sends)),[[0,{viec:'muaXaHuong',buoc:10250}]]);
context.Net.duocDiem=async()=>({...response,options:[['Giao dịch','shop99']]});context.GW.openShop=id=>opened.push(id);await vm.runInContext('duocDiemGoi()',context);dialogs.at(-1)[3][0][1]();assert.deepEqual(opened,[99]);context.hero={slot:1};dialogs.at(-1)[3][0][1]();assert.deepEqual(opened,[99]);
const hook=source.split('\n').find(l=>l.includes('n.script === "s1:duong-chau-pharmacy"'));assert.ok(hook);for(const[z,script,expected]of [[80,'s1:duong-chau-pharmacy',1],[162,'s1:dai-ly-pharmacy',1],[37,'s1:duong-chau-pharmacy',0],[80,'s1:dai-ly-pharmacy',0]]){let n=0;vm.runInNewContext('(function(){'+hook+'})();',{zone:{id:z},n:{script},duocDiemGoi:()=>{n++;}});assert.equal(n,expected);}
console.log('OK NPCmap/script đúng, callback mua giữbuoc vàactor, shop99đúng vàbỏcallbackcũ');
