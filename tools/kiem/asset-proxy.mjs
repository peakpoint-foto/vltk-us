import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const UP = "http://localhost:3100";
const OVER = (process.env.ASSET_ROOTS || "").split(path.delimiter).filter(Boolean).map((r) => { try { return fs.realpathSync(path.resolve(r)); } catch { return null; } }).filter(Boolean);
const LOG = path.resolve(process.env.OVERLAY_LOG || "tools/kiem/overlay-hits.json");
const hits = new Map();
const MIME = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".json": "application/json", ".js": "application/javascript", ".css": "text/css" };

const srv = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, "http://x"); }
  catch { res.writeHead(400, { "Content-Type": "text/plain" }); return res.end("400"); }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const reqBody = chunks.length ? Buffer.concat(chunks) : undefined;
  try { decodeURIComponent(url.pathname); }
  catch { res.writeHead(400, { "Content-Type": "text/plain" }); return res.end("400"); }
  let status = 0, headers = {}, body = null;
  try {
    const r = await fetch(UP + req.url, { method: req.method, headers: req.headers, body: reqBody });
    status = r.status; headers = Object.fromEntries(r.headers); body = Buffer.from(await r.arrayBuffer());
  } catch (e) { status = 502; body = Buffer.from("proxy err"); }
  if (status === 404 && req.method === "GET") {
    let rel = "";
    try { rel = decodeURIComponent(url.pathname).replace(/^\//, ""); }
    catch { res.writeHead(400, { "Content-Type": "text/plain" }); return res.end("400"); }
    const cands = [rel, rel.replace(/^assets\//, "")];
    let f = null, root = null;
    for (const r of OVER) for (const c of cands) {
      let g;
      try { g = fs.realpathSync(path.join(r, c)); } catch { continue; }
      const rl = path.relative(r, g);
      if (rl && rl.split(path.sep)[0] !== ".." && !path.isAbsolute(rl) && fs.statSync(g).isFile()) { f = g; root = r; break; }
      if (f) break;
    }
    if (f) {
      hits.set(rel, (hits.get(rel) || 0) + 1);
      fs.writeFileSync(LOG, JSON.stringify({ count: hits.size, files: [...hits.keys()].sort() }, null, 2));
      res.writeHead(200, { "Content-Type": MIME[path.extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
      return fs.createReadStream(f).pipe(res);
    }
    res.writeHead(404, { "Content-Type": "text/plain" });
    return res.end("404");
  }
  delete headers["content-encoding"];
  delete headers["content-length"];
  const ct = String(headers["content-type"] || "");
  const compressible = /json|javascript|css|html|octet-stream|svg/.test(ct);
  if (compressible && /gzip/.test(String(req.headers["accept-encoding"] || ""))) {
    body = zlib.gzipSync(body, { level: 9 });
    headers["content-encoding"] = "gzip";
    headers["content-length"] = body.length;
  }
  res.writeHead(status, headers);
  res.end(body);
});
srv.listen(3101, "127.0.0.1", () => console.log("overlay proxy 127.0.0.1:3101 -> 3100"));
