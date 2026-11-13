// Hệ template cho bộ sinh quái máy chủ; không lấy hệ từ gói client.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { bangPc, docPc, CO, WEB } from "./lib.mjs";
export function sourceNpcSeries() {
  const file = "settings/npcs.txt", values = {};
  bangPc(file).rows.forEach((row, id) => {
    if (!/^-?\d+$/.test(row.Series)) return;
    const series = Number(row.Series);
    // Series5/ô trống không phải template chiến đấu ngũ hành của phạm vi này.
    if (series >= -1 && series <= 4) values[id] = series;
  });
  return { _nguon: "server1/settings/npcs.txt; tools/chuan-hoa/npc-series.mjs --sinh", sha256: createHash("sha256").update(docPc(file), "latin1").digest("hex"), values };
}
if (CO.sinh) {
  const data = sourceNpcSeries();
  fs.writeFileSync(path.join(WEB, "backend/src/npc-series.json"), JSON.stringify(data));
  console.log(`Hệ NPC nguồn: ${Object.keys(data.values).length} template`);
}
