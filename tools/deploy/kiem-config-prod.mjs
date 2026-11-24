import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const BAT_BUOC = [
  'name = "vltk-web"',
  '"/ws"',
  '"/wiki"',
  'REALM_COMPAT = "1"',
  'PUBLIC_REGISTRATION = "0"',
  "PVE_WORLDS",
  'tag = "v2-pve-world"',
  'PORTAL_CMS_V2_ENABLED = "1"',
  'PORTAL_HTML_CACHE_ENABLED = "1"',
  'PORTAL_V2_ENABLED = "1"',
  'PORTAL_WIKI_ENABLED = "1"',
  'PORTAL_WIKI_SHARED_CLIENT_ENABLED = "1"',
];

export const CAM = ["PVE_ACTOR_PREVIEW", "STAGING_", "TEST_MODE", "REALM_ID", "ROOM_REWARD_RETENTION_ENABLED", "QUAN_TRI_DEVTOOL", "[triggers]"];

export function kiemConfig(text) {
  const code = String(text).split(/\r?\n/).filter((l) => !l.trim().startsWith("#")).join("\n");
  const loi = [];
  for (const muc of BAT_BUOC) if (!code.includes(muc)) loi.push(`thiếu ${muc}`);
  for (const muc of CAM) if (code.includes(muc)) loi.push(`cấm ${muc}`);
  if (text.startsWith("\uFEFF")) loi.push("còn BOM");
  if (!/name = "PVE_WORLDS"\s*\nclass_name = "PveWorld"/.test(code)) loi.push('thiếu binding PVE_WORLDS -> PveWorld');
  if (!/tag = "v2-pve-world"\s*\nnew_sqlite_classes = \["PveWorld"\]/.test(code)) loi.push('thiếu migration v2-pve-world -> PveWorld');
  return loi;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2] || "backend/wrangler.toml";
  const loi = kiemConfig(readFileSync(file, "utf8"));
  if (loi.length) {
    console.error(`STOP: ${file} không hợp lệ cho production:\n- ${loi.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`OK: ${file} hợp lệ cho production`);
}
