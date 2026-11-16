// C4 client artifacts: the three realm pages, their modules and the portal
// migrations must be present and self-consistent.
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";

const root = new URL("../../", import.meta.url);
const read = name => readFileSync(new URL(name, root), "utf8");

for (const [page, mod] of [["luc-chien.html", "src/power-page.js"], ["supporter.html", "src/supporter-page.js"], ["weekly.html", "src/weekly-page.js"]]) {
  const html = read(page), js = read(mod);
  assert.ok(html.includes(`src="/${mod}"`), `${page} loads ${mod}`);
  assert.ok(js.length > 500, `${mod} is not empty`);
  assert.ok(js.includes("/api/"), `${mod} talks to the API`);
  assert.ok(!/C:\\Users\\|localhost:8787/.test(js), `${mod} has no machine-specific endpoint`);
}

const power = read("src/power-page.js");
for (const key of ["luc-chien", "power", "leaderboard"]) assert.ok(power.includes(key), `power page mentions ${key}`);
const weekly = read("src/weekly-page.js");
for (const key of ["weekly", "requestId", "characterId"]) assert.ok(weekly.includes(key), `weekly page mentions ${key}`);
const supporter = read("src/supporter-page.js");
for (const key of ["supporter", "sku", "requestId"]) assert.ok(supporter.includes(key), `supporter page mentions ${key}`);

const migrations = readdirSync(new URL("portal/migrations", root)).filter(n => n.endsWith(".sql")).sort();
const numbers = migrations.map(n => Number(n.slice(0, 4)));
for (let i = 1; i < numbers.length; i++) assert.ok(numbers[i] > numbers[i - 1], `portal migrations are ordered at ${migrations[i]}`);
// 0008 is an existing gap in the candidate portal chain, not introduced here.
assert.deepEqual(numbers.filter(n => n >= 14 && n <= 19), [14, 15, 16, 17, 18, 19]);
for (const name of ["0014_two_realms_economy.sql", "0015_supporter_entitlements.sql", "0016_wallet_journal.sql", "0017_weekly_progress.sql", "0018_pve_runs.sql", "0019_weekly_pve.sql"]) {
  assert.ok(migrations.includes(name), `missing ${name}`);
  assert.ok(read("portal/migrations/" + name).length > 100, `${name} is not empty`);
}
console.log("PASS c4 pages: luc-chien/supporter/weekly load their modules and portal migrations 0014-0019 are present and ordered");
