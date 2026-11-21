// Băm nội dung portal.css / app.js / admin.js thành tham số ?v= (phá cache khi đổi), ghi vào src/asset-version.js.
// Chạy sau mỗi lần sửa CSS/JS của portal: node portal/tools/build-assets.mjs   (thêm --check để chỉ kiểm tra)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const pub = new URL('../public/', import.meta.url);
const hash = file => createHash('sha256').update(readFileSync(new URL(file, pub))).digest('hex').slice(0, 10);
const text = `// Sinh bởi portal/tools/build-assets.mjs — không sửa tay.\nexport const CSS_V = '${hash('portal.css')}';\nexport const JS_V = '${hash('app.js')}';\nexport const ADMIN_V = '${hash('admin.js')}';\n`;
const target = new URL('../src/asset-version.js', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== text) { console.error('asset-version.js đã cũ: chạy node portal/tools/build-assets.mjs'); process.exit(1); }
  console.log('asset-version.js khớp nội dung.');
} else { writeFileSync(target, text); console.log(text.trim()); }
