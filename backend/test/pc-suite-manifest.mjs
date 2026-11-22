import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PC_TESTS } from "../../tools/bo-pc.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
assert.equal(PC_TESTS.length, 35, "PC suite phải giữ đủ 35 test");
assert.equal(new Set(PC_TESTS).size, 35, "PC suite không được trùng tên");

for (const ten of PC_TESTS) {
  const file = new URL(`./${ten}.mjs`, import.meta.url);
  const text = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  assert.match(
    text,
    /chuan-hoa|docPc|bangPc|pcPath|sourceShops|sourceVanNhi|Lua/,
    `${ten} không còn phụ thuộc dữ liệu PC — cập nhật lại danh sách`,
  );
}

console.log(`pc-suite-manifest: PASS (${PC_TESTS.length} test, dữ liệu PC ngoài git)`);
