// Túi/thư Sơ nhập: lấy định nghĩa vật phẩm và chạy Lua gốc để lấy hiệu ứng.
import fs from "node:fs";
import path from "node:path";
import { Lua } from "./lua.mjs";
import { bangPc, docPc, docJson, tcvn, WEB, CO } from "./lib.mjs";
export function sourceLetters() {
  const items = {}, branches = [];
  for (const [file, ids, magic] of [["magicscript", [131, 132, 133, 134], true], ["questkey", [455, 456, 506], false]]) {
    const source = `settings/item/004/${file}.txt`, table = bangPc(source);
    for (const id of ids) {
      const row = table.rows.find((r) => +r._c[magic ? 3 : 2] === id), c = row?._c;
      if (!c) throw new Error(`Thiếu thư ${file}/${id}`);
      const script = magic ? c[13] : null;
      const spr = c[magic ? 4 : 3];
      items[`${magic ? "ms" : "qk"}:${id}`] = { n: tcvn(c[0]), intro: tcvn(c[magic ? 8 : 7]).replace(/^"|"$/g, ""),
        c: [+c[magic ? 6 : 5], +c[magic ? 7 : 6]], ic: spr.replace(/^\\spr\\/i, "").replace(/\\/g, "/").replace(/\.spr$/i, ".png"),
        o: +c[magic ? 5 : 4], ktc: 1, source, sourceScript: script, dung: magic ? { loai: "soNhapThu" } : null,
        ...(!magic ? { goiY: "Vật phẩm nhiệm vụ: mang tới người được Long Ngũ giới thiệu." } : {}) };
    }
  }
  for (const [npc, progress, main, letter, event, file] of [
    ["aoyunzong", 183, 1001, 132, 455, "letter.lua"], ["liunanyun", 186, 1002, 133, 456, "letter1.lua"], ["tuoba", 189, 1003, 134, 506, "letter2.lua"],
  ]) {
    const L = new Lua(), tasks = { [progress]: 20 }; let text;
    const bind = (name, fn) => L.G.set(name, { js: fn });
    bind("Include", () => {}); bind("nt_getCamp", () => 0); bind("GetName", () => "{name}");
    bind("nt_getTask", (id) => tasks[id] || 0); bind("nt_setTask", (id, value) => { tasks[id] = value; });
    bind("Describe", (s) => { text = tcvn(s).replace(/<link=[^>]*>|<link>/g, ""); });
    L.run(docPc(`script/item/${file}`)); const result = L.call("main", []);
    if (result !== 0 || tasks[progress] !== 30 || tasks[main] !== 10 || !text) throw new Error(`Thư thay đổi luật: ${file}`);
    branches.push({ npc, progress, main, letter: `ms:${letter}`, event: `qk:${event}`, text });
  }
  return { items, branches };
}
if (CO.sinh) {
  const data = sourceLetters(), ktc = docJson("assets/data/ky-tran-cac.json");
  Object.assign(ktc.items, data.items);
  fs.writeFileSync(path.join(WEB, "assets/data/ky-tran-cac.json"), JSON.stringify(ktc));
  fs.writeFileSync(path.join(WEB, "backend/src/so-nhap-thu.json"), JSON.stringify({ _nguon: "server1 pack.lua/letter*.lua + settings/item/004; tools/chuan-hoa/so-nhap-thu.mjs --sinh", branches: data.branches }));
  console.log("Sơ nhập thư:7vật phẩm/3nhánh lấy từ nguồn");
}
