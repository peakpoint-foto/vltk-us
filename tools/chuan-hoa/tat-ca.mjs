// Chạy mọi công cụ đo (chỉ --kiem) và ghi docs/CHUAN-HOA/tom-tat.json. node tools/chuan-hoa/tat-ca.mjs
import { ghiBaoCao, NGAY } from "./lib.mjs";
if (process.argv.includes("--sinh")) { console.error("tat-ca.mjs chỉ đo; sinh dữ liệu: chạy từng công cụ với --sinh"); process.exit(2); }
const DS = ["kinh-nghiem", "quai", "roi", "vat-pham", "ky-nang", "chien-dau", "npc", "tinh-nang"];
const out = { ngay: NGAY };
for (const t of DS) { const t0 = Date.now(); out[t] = (await import(`./${t}.mjs`)).default; out[t]._giay = ((Date.now() - t0) / 1000).toFixed(1); }
ghiBaoCao("tom-tat.json", JSON.stringify(out, null, 1));
console.log("đã ghi docs/CHUAN-HOA/tom-tat.json");
