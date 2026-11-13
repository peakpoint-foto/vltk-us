// Cho phép `import X from "./x.json"` (wrangler cho phép, Node cần import attribute)
import { readFileSync } from "node:fs";
export async function load(url, ctx, next) {
  if (url.endsWith(".json") && url.startsWith("file:")) {
    return { format: "module", source: "export default " + readFileSync(new URL(url), "utf8").replace(/^﻿/, ""), shortCircuit: true };
  }
  return next(url, ctx);
}
