// Bước giao thư Phó Nam Băng: thực thi Lua nguồn, không chép lại hội thoại.
import fs from "node:fs";
import path from "node:path";
import { Lua } from "./lua.mjs";
import { CO, WEB, docPc, tcvn } from "./lib.mjs";
export function sourceLongKhi() {
  const source = "script/task/newtask/master/zhongli/zhonglitasknpc.lua";
  const L = new Lua(), tasks = { 1002: 10 }, removed = [];
  let text, callback, reward = 0, message;
  const bind = (name, fn) => L.G.set(name, { js: fn });
  bind("Include", () => {}); bind("nt_getTask", (id) => tasks[id] || 0);
  bind("nt_setTask", (id, value) => { tasks[id] = value; }); bind("GetName", () => "{name}");
  L.G.set("DescLink_FuNanBin", "Phó Nam Băng");
  bind("Describe", (value, count, option) => { text = tcvn(value); callback = tcvn(option).split("/").at(-1); });
  bind("DelItem", (id) => removed.push(`qk:${id}`)); bind("AddOwnExp", (value) => { reward += value; });
  bind("Msg2Player", (value) => { message = tcvn(value); });
  L.run(docPc(source)); L.call("funanbing", []);
  if (tasks[1002] !== 20 || callback !== "middlefinish1" || !text) throw new Error("Phó Nam Băng đổi bước mở thư");
  L.call(callback, []);
  if (tasks[1002] !== 30 || reward !== 5000 || removed.join() !== "qk:456") throw new Error("Phó Nam Băng đổi thưởng giao thư");
  return { source, npc: "funanbing", name: "Phó Nam Băng", map: 37, task: 1002, open: 20, finish: tasks[1002], text, reward, remove: removed[0], message };
}
if (CO.sinh) {
  fs.writeFileSync(path.join(WEB, "backend/src/long-khi.json"), JSON.stringify(sourceLongKhi()));
  console.log("Long Khí: giao thư Phó Nam Băng lấy từ Lua nguồn");
}
