import assert from "node:assert/strict";
import { dangKy } from "../src/api/taikhoan.js";

const request = () => new Request("https://fixture/api/dang-ky", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ten: "khach_moi", mk: "matkhau123" }),
});

const dong = await dangKy({ request: request(), env: { PUBLIC_REGISTRATION: "0" }, url: new URL("https://fixture/api/dang-ky") });
assert.equal(dong.status, 403, "prod đóng đăng ký phải trả 403 trước khi chạm D1");
assert.equal((await dong.json()).ma, "registration-closed");

console.log("registration-gate: PASS");
