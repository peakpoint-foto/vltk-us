import assert from "node:assert/strict";
import { quanTri } from "../src/api/quantri.js";

const hero = { v: 1, slot: 0, name: "KiemThuUI", lvl: 35, exp: 0, gold: 0, bag: [], srv: { ut: { toc: { 3: [60, 60] } } } };

function envVoi(changes, row) {
  const ghi = [];
  return {
    QUAN_TRI_DEVTOOL: "1",
    ghi,
    DB: {
      prepare(sql) {
        return {
          bind(...a) {
            return {
              first: async () => row,
              run: async () => { ghi.push({ sql: sql.slice(0, 40), a }); return { success: true, meta: { changes } }; },
            };
          },
        };
      },
    },
  };
}

const goi = async (changes) => {
  const env = envVoi(changes, { id: 18, data: JSON.stringify(hero), ver: 11 });
  const request = new Request("https://x/api/quan-tri/uy-thac", { method: "POST", body: JSON.stringify({ o: 0, gio: 1, bai: 3 }) });
  const res = await quanTri({ request, env, nd: { id: 23, ten: "qa", admin: 1 }, goc: "quan-tri/uy-thac", url: new URL("https://x/api/quan-tri/uy-thac") });
  return { status: res.status, body: await res.json(), ghi: env.ghi };
};

const hai = await goi(2);
assert.equal(hai.status, 200, "changes = 2 (trigger) phải coi là đã ghi");
assert.equal(hai.body.ok, true);
assert.ok(hai.body.uyThac, "phải trả kết quả ủy thác");

const khong = await goi(0);
assert.equal(khong.status, 409, "changes = 0 mới là xung đột");
assert.equal(khong.body.ma, "nhan-vat-da-thay-doi");

console.log("uy-thac-dev ok");
