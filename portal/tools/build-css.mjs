// Gộp CSS portal thành 1 file và ghi phiên bản nội dung để phá cache.
// Thứ tự giữ đúng cascade cũ: style.css -> asset-overrides.css (@import của reference.css
// được hoist lên đầu) -> reference.css -> inner.css.
// Chạy: node portal/tools/build-css.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const portal = new URL('../', import.meta.url);
const pub = new URL('public/', portal);

const parts = ['style.css', 'asset-overrides.css', 'reference.css', 'inner.css', 'wiki.css', 'home.css', 'cms.css', 'ui.css'].map(name => {
  let css = readFileSync(new URL(name, pub), 'utf8');
  if (name === 'reference.css') css = css.replace(/^@import[^;]+;\s*/, '');
  return `/* ${name} */\n${css.trim()}\n`;
});

const bundle = parts.join('\n');
writeFileSync(new URL('portal.css', pub), bundle);

const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 10);
const cssV = hash(bundle);
const jsV = hash(readFileSync(new URL('app.js', pub)));
const cmsV = hash(readFileSync(new URL('cms.js', pub)));
writeFileSync(new URL('asset-version.js', new URL('src/', portal)),
  `// Sinh bởi portal/tools/build-css.mjs — không sửa tay.\nexport const CSS_V = '${cssV}';\nexport const JS_V = '${jsV}';\nexport const CMS_JS_V = '${cmsV}';\n`);

console.log(`portal.css ${(bundle.length / 1024).toFixed(1)} KB · CSS_V=${cssV} · JS_V=${jsV}`);
