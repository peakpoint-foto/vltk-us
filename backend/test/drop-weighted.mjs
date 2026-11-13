import assert from "node:assert/strict";
import { selectDropRow, normalDropRows, normalDropRewards, eliteDropRewards, dropItemKey } from "../src/drop-weighted.js";
import SOURCE from "../src/drops-source.json" with { type: "json" };

// Kiểm hai biên của từng khoảng trọng số và phần không rơi.
// Biên0, biên chuyển dòng và section trống đều được xét.
let tested = 0;
for (const table of Object.values(SOURCE.tables)) {
  const range = Number(table.main.RandRange);
  let offset = 0;
  for (const row of table.rows) {
    if (!row || !row[3]) continue;
    const end = Math.min(range, offset + row[3]);
    if (offset < range) {
      assert.equal(selectDropRow(table, offset), row);
      assert.equal(selectDropRow(table, end - 1), row);
    }
    offset += row[3];
    tested++;
  }
  if (offset < range) {
    assert.equal(selectDropRow(table, offset), null);
    assert.equal(selectDropRow(table, range - 1), null);
  }
  assert.equal(selectDropRow(table, range), null);
}
assert.deepEqual(normalDropRows(2, 543, () => { throw new Error("Treasure0 không gọi RNG"); }), []);
assert.equal(normalDropRows(999999, 11), null);
assert.equal(normalDropRows(19, 11, () => 0).length, SOURCE.maps[19][11].rolls);
console.log(`drop-weighted: ${tested} dòng kiểm biên đạt; giữ phần không rơi, Treasure0 và nguồn thiếu`);
assert.deepEqual(normalDropRewards(19, 12, 25, 0, () => 0), { rows: [], money: 118 });
assert.deepEqual(normalDropRewards(2, 543, 25, 0, () => { throw new Error("Treasure0 không gọi RNG"); }), { rows: [], money: 0 });
let calls = 0;
const itemOnly = normalDropRewards(19, 11, 25, 0, () => ++calls === 1 ? 0.99 : 0);
assert.equal(itemOnly.money, 0); assert.equal(itemOnly.rows.length, 1); assert.equal(calls, 2);
assert.equal(normalDropRewards(19, 11, 25, 0, () => 0.1).money, 0, "vé10 không thuộc MoneyRate10");
console.log("drop-weighted: tiền/vật phẩm loại trừ nhau; map19 tiền118 và biên10% đạt");
assert.equal(SOURCE.elites[19].type, 13);
assert.equal(SOURCE.elites[19].rolls, 9);
assert.equal(SOURCE.elites[319].rolls, 16);
const eliteItems = eliteDropRewards(19, 11, 25, 0, () => 0.99);
assert.equal(eliteItems.money, 0);
assert.equal(eliteItems.rows.length, 9);
assert.ok(eliteItems.rows.every((r) => r[0] === 6 && r[1] === 1 && r[2] === 213));
assert.equal(eliteDropRewards(19, 11, 25, 0, () => 0).money, 2142);
assert.equal(eliteDropRewards(999999, 11, 25, 0), null);
console.log("drop-weighted: tinh anh map19 dùng9 lượt bảng Hoàng Kim, tiền2142 khi9 lượt tiền");
assert.equal(dropItemKey(6, 1, 99999999), null, "không cấp món client chưa biết");
assert.equal(dropItemKey(6, 1, 12), "ms:12", "Bàn Nhược Tâm Kinh đã có định nghĩa nguồn");
assert.equal(dropItemKey(6, 1, 213), "ms:213");
