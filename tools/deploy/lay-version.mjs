import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function chonVersion(doc) {
  const ds = Array.isArray(doc) ? doc : Array.isArray(doc?.deployments) ? doc.deployments : [];
  const hopLe = ds
    .filter((d) => d && Array.isArray(d.versions) && d.versions.length)
    .filter((d) => Number.isFinite(Date.parse(d.created_on || d.createdOn || "")))
    .sort((a, b) => Date.parse(b.created_on || b.createdOn || 0) - Date.parse(a.created_on || a.createdOn || 0));
  if (!hopLe.length) throw new Error("không có deployment/version hợp lệ");
  const d = hopLe[0];
  const full = d.versions.filter((v) => Number(v.percentage) === 100);
  if (full.length !== 1) throw new Error(`deployment mới nhất có ${full.length} version 100% traffic; cần đúng 1`);
  const id = full[0].version_id || full[0].versionId || full[0].id;
  if (!UUID.test(String(id || ""))) throw new Error(`version_id không hợp lệ: ${id}`);
  return { id: String(id), deployment: d.id || null, created: d.created_on || d.createdOn || null };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!file) {
    console.error("dùng: node tools/deploy/lay-version.mjs <deployments.json>");
    process.exit(2);
  }
  try {
    const { id } = chonVersion(JSON.parse(readFileSync(file, "utf8")));
    process.stdout.write(id + "\n");
  } catch (e) {
    console.error(`STOP: ${e.message}`);
    process.exit(1);
  }
}
