import assert from "node:assert/strict";
import { dangKy } from "../src/api/taikhoan.js";
import { authPage } from "../../portal/src/view.js";

const request = () => new Request("https://fixture/api/dang-ky", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ten: "khach_moi", mk: "matkhau123" }),
});

const dong = await dangKy({ request: request(), env: { PUBLIC_REGISTRATION: "0" }, url: new URL("https://fixture/api/dang-ky") });
assert.equal(dong.status, 403, "prod đóng đăng ký phải trả 403 trước khi chạm D1");
assert.equal((await dong.json()).ma, "registration-closed");

const mo = authPage(false, { registrationClosed: false });
const dongHtml = authPage(false, { registrationClosed: true });
assert.ok(mo.includes('href="/dang-ky/"'), "form đăng nhập mở phải có link đăng ký");
assert.ok(!dongHtml.includes('href="/dang-ky/"'), "form đăng nhập đóng không được link đăng ký");
assert.ok(dongHtml.includes("đang đóng"), "phải hiện thông báo đăng ký đóng");

console.log("registration-gate: PASS");
