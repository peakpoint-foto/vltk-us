// P8 client status: the idle/auto branches explain themselves without side
// effects (no atkPlan call) and without inventing hit/miss data.
import assert from "node:assert/strict";
import {World} from "../../src/game/world.js";

const make = (p = {}, extra = {}) => {
  const w = Object.create(World.prototype);
  w.time = 100;
  w.hero = {auto: {danh: {}}};
  w.auto = true;
  w.player = {hp: 100, act: "stand", atkT: 0, target: null, loot: null, ...p};
  w.nearestMob = () => null;
  w.resting = false;
  w.atkPlan = () => { throw Error("autoStatus must not call atkPlan"); };
  Object.assign(w, extra);
  return w;
};

assert.equal(make({hp: 0}).autoStatus(), "Trọng thương — chờ hồi sinh");
assert.equal(make({}, {hero: {auto: {}, srv: {chet: {}}}}).autoStatus(), "Trọng thương — chờ hồi sinh");
assert.equal(make({act: "hurt"}).autoStatus(), "Đang choáng — chờ hồi");
assert.equal(make({hurtT: 0.4}).autoStatus(), "Đang choáng — chờ hồi");
assert.equal(make({sit: true}).autoStatus(), "Đang nghỉ — chờ hồi sức");
assert.equal(make({}, {resting: true}).autoStatus(), "Đang nghỉ — chờ hồi sức");
assert.equal(make({}, {autoWhy: () => "Thiếu thuốc — về thành"}).autoStatus(), "Thiếu thuốc — về thành");
assert.equal(make({atkT: 0.5}).autoStatus(), "Chờ đòn kế tiếp");
assert.equal(make().autoStatus(), "Hết mục tiêu — chờ quái");
assert.equal(make({target: {}}).autoStatus(), "", "a live target has no idle reason");
assert.equal(make({manual: true}).autoStatus(), "", "manual play never gets an auto reason");
assert.equal(make({atkT: 0.5, target: {}}).autoStatus(), "", "waiting with a target is not an idle state");
// The helper reads state only: atkPlan throws if touched.
assert.doesNotThrow(() => make({atkT: 0.5}).autoStatus());
console.log("PASS auto status: corpse/hurt/rest/town/no-target/waiting reasons, no atkPlan side effect");
