export function chonVersion(doc) {
  const ds = Array.isArray(doc) ? doc : Array.isArray(doc?.deployments) ? doc.deployments : [];
  const hopLe = ds
    .filter((d) => d && Array.isArray(d.versions) && d.versions.length)
    .sort((a, b) => Date.parse(b.created_on || b.createdOn || 0) - Date.parse(a.created_on || a.createdOn || 0));
  if (!hopLe.length) throw new Error("không có deployment/version hợp lệ");
  const d = hopLe[0];
  const v = [...d.versions].sort((a, b) => Number(b.percentage || 0) - Number(a.percentage || 0))[0];
  const id = v.version_id || v.versionId || v.id;
  if (!id) throw new Error("deployment mới nhất không có version_id");
  return { id: String(id), deployment: d.id || null, created: d.created_on || d.createdOn || null };
}

if (process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href) {
  const { readFileSync } = await import("node:fs");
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
