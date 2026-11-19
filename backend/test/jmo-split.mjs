import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => readFileSync(root + p, "utf8");
const index = JSON.parse(read("assets/web/map/full/index.json"));
const files = Object.keys(index.maps).map((k) => index.maps[k].jmo).filter(Boolean);
assert.equal(files.length, 17, "17 bãi phải có jmo");
assert.deepEqual([...index.jmoFiles].sort(), [...new Set(files)].sort(), "jmoFiles phải khớp maps.jmo");
assert.equal(Object.keys(index.jmo || {}).length, 0, "index không còn jmo inline");

const pop = (n) => { let c = 0; for (; n; n >>= 1) c += n & 1; return c; };
for (const k of index.jmoFiles) {
  const j = JSON.parse(read(`assets/web/map/full/jmo/${k}.json`));
  for (const f of ["w", "h", "gw", "gh", "cw", "ch", "regions", "blocked"]) assert.ok(Number.isInteger(j[f]) && j[f] >= 0, `${k}.${f}`);
  assert.equal(j.gw * j.cw, j.w, `${k} width`);
  assert.equal(j.gh * j.ch, j.h, `${k} height`);
  assert.ok(/^[A-Za-z0-9+/]+={0,2}$/.test(j.obs) && j.obs.length % 4 === 0, `${k}.obs base64`);
  const b = Buffer.from(j.obs, "base64");
  assert.ok(b.length >= Math.ceil((j.gw * j.gh) / 8), `${k}.obs ngắn`);
  let bits = 0;
  for (const x of b) bits += pop(x);
  assert.equal(bits, j.blocked, `${k}.obs bits`);
}

const sw = read("src/sw.js"), tai = read("src/game/tai-truoc.js"), map = read("src/game/map.js");
assert.match(sw, /const KHO = "vl-tn-2"/, "SW phải vl-tn-2");
assert.match(tai, /const KHO = "vl-tn-2"/, "tai-truoc phải vl-tn-2");
assert.ok(!/vl-tn-1/.test(sw + tai + map), "không còn vl-tn-1");
assert.match(map, /meta\.jmoFiles \|\| \[\]\)\.includes\(m\.jmo\)/, "map phải lazy jmoFiles");
assert.match(map, /base \+ "full\/jmo\/" \+ m\.jmo \+ "\.json"/, "map phải tải jmo theo bãi");
assert.match(map, /throw new Error\(`Không tải được lưới vật cản/, "fail jmo phải throw, không collision rỗng");
assert.match(map, /const hopLeJmo = /, "thiếu kiểm hình dạng jmo");
assert.match(map, /if \(!hopLeJmo\(j, m\)\) throw/, "jmo sai hình dạng phải throw để retry");
assert.match(map, /lan \? `\?l=\$\{Date\.now\(\)\}` : ""/, "retry phải cache-bust");
assert.match(map, /layCoHan\(u, lan \? "no-store" : ""\)/, "retry phải no-store");
assert.match(map, /caches\.open\("vl-tn-2"\)\.then\(\(c\) => c\.delete/, "retry phải xoá cache jmo cũ");

const main = read("src/game/main.js");
assert.match(main, /function taiAnhTaoNv\(\)/, "thiếu taiAnhTaoNv");
assert.equal((main.match(/newchar\.webp/g) || []).length, 1, "newchar chỉ tải khi mở màn");
assert.ok(!main.includes('for (const u of ["chon-may-chu/selectsever.webp", "entry-redesign/character-courtyard.webp", "tao_nv/newchar.webp"'), "không preload newchar lúc boot");
assert.match(read("tools/chuan-hoa/lib.mjs"), /jmoFiles/, "docFull phải đọc jmoFiles");
assert.match(read("CONTEXT.md"), /8,72/, "CONTEXT thiếu wire TM-14");
assert.match(read("CONTEXT.md"), /15,84/, "CONTEXT thiếu decoded TM-14");

for (const f of ["src/game/main.js", "src/game/map.js", "src/sw.js", "src/game/tai-truoc.js", "tools/chuan-hoa/lib.mjs", "assets/web/map/full/index.json"]) {
  assert.ok(!read(f).includes("\uFFFD"), `U+FFFD trong ${f}`);
}

console.log("jmo-split: ok");
