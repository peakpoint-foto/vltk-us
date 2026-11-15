// Xuyên suốt dữ liệu server1 -> danh sách chiêu -> đạn -> sát thương.
import assert from "node:assert/strict";
import { sourceSkills, sourceMissile, IDS } from "../../tools/chuan-hoa/so-nhap-ky-nang.mjs";
import { docJson } from "../../tools/chuan-hoa/lib.mjs";
import { GameWindows } from "../../src/game/windows.js";
import { datLuyen, LUYEN, fixPoints, heroStats, capChieu } from "../../src/game/rules.js";
import { VoCongPack, installVoCong } from "../../src/game/vocong.js";
import { diemKyNang, congLuyen } from "../src/luyen.js";
import { GH } from "../src/gioihan.js";
import { nangChieu } from "../src/api/do.js";
import fs from "node:fs";

const W = docJson("assets/web/skill/skills.json"), V = docJson("assets/web/vocong/vocong.json");
const limits = docJson("backend/src/skill-gioi-han.json");
const icons = docJson("assets/web/icon/skill-icons.json");
assert.equal(sourceSkills().length, 10);
for (const { s, k } of sourceSkills()) {
  assert.deepEqual(W.skills[s.id], s);
  assert.deepEqual(V.sk[s.id], k);
  assert.ok(limits.chieu[s.id], `server nhận diện chiêu ${s.id}`);
  assert.equal(limits.chieu[s.id].req, s.req);
  assert.equal(limits.chieu[s.id].max, s.max);
  assert.ok(icons.skills[s.id]);
  assert.ok(fs.existsSync(new URL(`../../assets/web/icon/${icons.skills[s.id]}`, import.meta.url)));
  const notLearned = { lvl: 30, skills: {}, skMin: {} };
  assert.equal(nangChieu(notLearned, s.id).ok, 0, "không bỏ qua nhiệm vụ để tự học chiêu");
  assert.deepEqual(notLearned.skills, {});
}
assert.deepEqual(V.mi[203], sourceMissile());
datLuyen(W.skills, W.factions);
for (const id of IDS) assert.equal(LUYEN.has(id), id >= 534);
for (const id of IDS) assert.equal(limits.luyen.includes(id), LUYEN.has(id));
const list = (h) => GameWindows.prototype._skillList.call({ api: { P: { skillDb: W.skills, factions: W.factions } } }, h);
assert.deepEqual(list({ lvl: 1, skills: {} }), []);
for (let he = 0; he < 5; he++) {
  const id = 445 + he;
  const h = { lvl: 5, skills: { [id]: 1 }, skMin: { [id]: 1 }, attr: {} };
  assert.deepEqual(list(h), [id], "chưa nhập phái vẫn chọn được quyền pháp");
  const fac = W.factions.find((f) => f.series === he);
  assert.ok(list({ ...h, fac: fac.id, lvl: 20 }).includes(id), "nhập phái vẫn hiện chiêu đã học");
  assert.equal(fixPoints(h).skPts, diemKyNang(h).con);
  assert.equal(nangChieu(h, id).ok, 1, "quyền pháp cơ bản đã học vẫn cộng điểm được");
  assert.equal(h.skills[id], 2);
  const trained = { lvl: 30, skills: { [534 + he]: 1 }, skMin: { [534 + he]: 1 } };
  assert.equal(nangChieu(trained, 534 + he).ok, 0, "không cộng điểm vào chiêu độ luyện");
  assert.equal(trained.skills[534 + he], 1);
  for (const [lvl, before, expected] of [[20, 20, 21], [19, 20, 20], [40, 39, 40], [100, 40, 40]]) {
    const h = { lvl, skills: { [id]: before }, skMin: { [id]: 1 } };
    // Cấp20 có19điểm + một cấp được cho: đã dùng19 thì chưa thể lên21.
    const can = before < Math.min(40, lvl + 1) && before - 1 < lvl - 1;
    const r = nangChieu(h, id);
    assert.equal(r.ok, can ? 1 : 0);
    assert.equal(h.skills[id], can ? expected : before);
    assert.equal(capChieu(h, W.skills[id], id), Math.min(40, lvl + 1));
  }
  const level21 = { lvl: 21, skills: { [id]: 20 }, skMin: { [id]: 1 } };
  assert.equal(nangChieu(level21, id).cap, 21);
  const training = { lvl: 40, skills: { [534 + he]: 39 } };
  assert.equal(congLuyen(training, [[534 + he, GH.luyen.soLan * 40]]), 1);
  assert.equal(training.skills[534 + he], 40);
  assert.equal(congLuyen(training, [[534 + he, 5000]]), 0);
}
for (const [id, g] of Object.entries(limits.chieu)) if (!IDS.includes(+id)) assert.ok(g.max <= 20, `giữ trần chiêu ${id}`);
class Battle {}
installVoCong(Battle);
const vc = new VoCongPack("", V);
const chr = docJson("assets/data/char.json"), random = Math.random;
try {
Math.random = () => 0;
for (const id of IDS) {
  const b = new Battle();
  Object.assign(b, { hero: { skills: { [id]: 1 } }, P: { skillDb: W.skills, vc }, vcOpen: true, wk: -1,
    player: { x: 100, y: 100, cd: {}, mp: 10 }, time: 0, riding: () => false });
  assert.deepEqual(b.skCan(id), { ok: true });
  assert.equal(b.skCan(id === 445 ? 446 : 445).ok, undefined, "không dùng chiêu chưa học");
  const target = { x: 130, y: 100, alive: true };
  b.fire(id, 1, { root: id, x: 100, y: 100, tgt: target, pt: [130, 100] });
  assert.equal(b.mis.length, 1, "ra đạn thật thay vì chỉ đổi động tác");
  assert.equal(b.mis[0].d, V.mi[203]);
  assert.equal(b.mis[0].src.root, id);
  Object.assign(b.player, heroStats({ lvl: 5, series: W.skills[id].series, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 } }, chr));
  Object.assign(target, { hp: 1000, res: {}, def: 0, series: W.skills[id].series });
  b.hit = (_p, e, r) => { assert.ok(Number.isFinite(r.v) && r.v > 0, `chiêu ${id} có sát thương`); e.hp -= r.v; e.alive = false; };
  b.misHit(b.mis[0], target);
  assert.ok(target.hp < 1000, "đạn gây sát thương qua misHit/skDamage thật");
}
} finally { Math.random = random; }
console.log("OK  10 quyền pháp khớp server1, hiện trong bảng võ công và phát đạn 203");
