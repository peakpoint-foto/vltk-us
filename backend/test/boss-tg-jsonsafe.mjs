// B5 — bảng boss thế giới không được hiện NaN/undefined khi bản ghi thiếu số.
// Test hàm thuần nhanBoss() mà bosstg.ve() dùng để dựng chuỗi.
import assert from "node:assert/strict";
import { soBoss, nhanBoss } from "../../src/game/bosstg.js";

const xau = (s) => /NaN|undefined|Infinity/.test(String(s));
const kiem = (b, phanDoan) => {
  const n = nhanBoss(b, phanDoan, 1700000000000);
  for (const v of [n.mauText, n.cuaText, n.gio, n.pct, n.minhPct, n.mau, n.mauMax]) {
    assert.ok(!xau(v), "không được NaN/undefined: " + v);
  }
  assert.ok(!Number.isNaN(Number(n.pct)) && !Number.isNaN(Number(n.minhPct)));
  return n;
};

// Bản ghi thiếu/mất trường (đúng ca B5 trên staging: undefined/undefined · còn NaN:NaN:NaN)
const rong = kiem({});
assert.equal(rong.coMau, false);
assert.equal(rong.gio, "không rõ");
assert.equal(rong.mauText, "—");
assert.equal(rong.mau, null);
assert.ok(rong.cuaText.includes("0 người đánh"));

kiem({ mau: null, mauMax: undefined, het: null, cua: undefined, so: null });
kiem({ mau: "abc", mauMax: 0, het: "x" });
kiem({ mau: -5, mauMax: -1, het: Infinity, cua: NaN });
kiem({ mau: 100, mauMax: 0, het: 0 }, 50);
kiem({ mau: 100, mauMax: Number.POSITIVE_INFINITY, het: 1e18 });
kiem({ mau: 10, mauMax: 100, het: 1700000000000 }, -50);

// Bản ghi hợp lệ: số và thời gian hiển thị đúng như cũ.
const ok = kiem({ mau: 500, mauMax: 1000, het: 1700000000000 + 3661000, cua: 250, so: 3 });
assert.equal(ok.coMau, true);
assert.equal(ok.pct, 50);
assert.equal(ok.gio, "1:01:01");
assert.equal(ok.mauText, "500 / 1.000 (50,0%)");
assert.equal(ok.cuaText, "Bạn: 25,0% · 3 người đánh");

// Phần mình đánh chưa được máy chủ nhận được trừ khỏi máu hiển thị (đoán trước như cũ).
const doan = kiem({ mau: 500, mauMax: 1000, het: 1700000000000, cua: 250, so: 3 }, 100);
assert.equal(doan.mau, 400);
assert.equal(doan.pct, 40);
assert.equal(doan.minhPct, 35);

// Boss đã chết: máu về 0, không âm.
const chet = kiem({ ket: "chet", mau: 500, mauMax: 1000, het: 1700000000000, cua: 250 });
assert.equal(chet.mau, 0);
assert.equal(chet.pct, 0);

// soBoss không mutate bản ghi gốc.
const goc = { mau: 500, mauMax: 1000, het: 1700000000000, cua: 250, so: 3 };
soBoss(goc, 1700000000000);
assert.deepEqual(goc, { mau: 500, mauMax: 1000, het: 1700000000000, cua: 250, so: 3 });
console.log("PASS boss-tg-jsonsafe: thiếu mau/mauMax/het không sinh NaN/undefined");
