// Bước giao thư Long Khí: thực thi Lua nguồn, không chép lại hội thoại.
import fs from "node:fs";
import path from "node:path";
import { Lua } from "./lua.mjs";
import { CO, WEB, docPc, tcvn } from "./lib.mjs";
function sourceHandoff({ source, npc, name, map, task, entry, finish, event, desc }) {
  const L = new Lua(), tasks = { [task]: 10 }, removed = [];
  let text, callback, reward = 0, message;
  const bind = (name, fn) => L.G.set(name, { js: fn });
  bind("Include", () => {}); bind("nt_getTask", (id) => tasks[id] || 0);
  bind("nt_setTask", (id, value) => { tasks[id] = value; }); bind("GetName", () => "{name}");
  L.G.set(desc, name);
  bind("Describe", (value, count, option) => { text = tcvn(value); callback = tcvn(option).split("/").at(-1); });
  bind("DelItem", (id) => removed.push(`qk:${id}`)); bind("AddOwnExp", (value) => { reward += value; });
  bind("Msg2Player", (value) => { message = tcvn(value); });
  L.run(docPc(source)); L.call(entry, []);
  if (tasks[task] !== 20 || callback !== finish || !text) throw new Error(`${name} đổi bước mở thư`);
  L.call(callback, []);
  if (tasks[task] !== 30 || reward !== 5000 || removed.join() !== `qk:${event}`) throw new Error(`${name} đổi thưởng giao thư`);
  const openingText = text;
  L.call(entry, []); const idleText = text;
  return { source, npc, name, map, task, open: 20, finish: tasks[task], text: openingText, reward, remove: removed[0], message, idleText };
}
export function sourceLongKhi() {
  return sourceHandoff({ source: "script/task/newtask/master/zhongli/zhonglitasknpc.lua", npc: "funanbing", name: "Phó Nam Băng", map: 37, task: 1002, entry: "funanbing", finish: "middlefinish1", event: 456, desc: "DescLink_FuNanBin" });
}
export function sourceMocSau() {
  return sourceHandoff({ source: "script/task/newtask/master/zhengpai/zhengpaitasknpc.lua", npc: "mochou", name: "Mạc Sầu", map: 162, task: 1001, entry: "mochou", finish: "Uworld1001_finish1", event: 455, desc: "DescLink_MoChou" });
}
if (CO.sinh) {
  fs.writeFileSync(path.join(WEB, "backend/src/long-khi.json"), JSON.stringify(sourceLongKhi()));
  fs.writeFileSync(path.join(WEB, "backend/src/long-khi-dai-ly.json"), JSON.stringify(sourceMocSau()));
  console.log("Long Khí: giao thư Phó Nam Băng/Mạc Sầu lấy từ Lua nguồn");
}
