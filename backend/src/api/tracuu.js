// Endpoint /api/tra-cuu, /api/xep-hang  (tách từ index.js)
import { json } from "../util.js";
import TRA_CUU from "../tra-cuu.json";
import { wikiCatalog } from "../wiki/catalog.js";
import { toLegacyCatalog } from "../wiki/legacy.js";
const sharedCatalog = toLegacyCatalog(wikiCatalog, TRA_CUU);

export async function traCuu(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Hợp đồng lấy từ server tham chiếu: { v, luc, nhom:[{id, ten, muc:[{id,ten,ic,tom,tim,noi}]}] }
    // Nội dung sinh từ dữ liệu của chính web (bản đồ/quái/thuốc/vật phẩm/hướng dẫn).
    const data = env.PORTAL_WIKI_SHARED_CLIENT_ENABLED === '1' ? sharedCatalog : TRA_CUU;
    const etag = '"' + data.v + '"';
    const inm = (request.headers.get("If-None-Match") || "").replace(/^W\//, "").replace(/"/g, "");
    if (inm && inm === data.v) {
      return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'private, no-store' } });
    }
    return json({ v: data.v, luc: data.luc, nhom: data.nhom },
                200, { ETag: etag, 'Cache-Control': 'private, no-store' });
}

export async function xepHang(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    const rows = await env.DB.prepare(
      "SELECT json_extract(data, '$.name') AS n, json_extract(data, '$.lvl') AS lvl, " +
      "json_extract(data, '$.exp') AS exp, json_extract(data, '$.fac') AS fac, " +
      "json_extract(data, '$.gold') AS tien FROM characters ORDER BY lvl DESC, exp DESC LIMIT 50").all();
    return json({ ds: rows.results || [] });
}
