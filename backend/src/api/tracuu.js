// Endpoint /api/tra-cuu, /api/xep-hang  (tách từ index.js)
import { json } from "../util.js";
import TRA_CUU from "../tra-cuu.json";

export async function traCuu(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Hợp đồng lấy từ server tham chiếu: { v, luc, nhom:[{id, ten, muc:[{id,ten,ic,tom,tim,noi}]}] }
    // Nội dung sinh từ dữ liệu của chính web (bản đồ/quái/thuốc/vật phẩm/hướng dẫn).
    const etag = '"' + TRA_CUU.v + '"';
    const inm = (request.headers.get("If-None-Match") || "").replace(/^W\//, "").replace(/"/g, "");
    if (inm && inm === TRA_CUU.v) {
      return new Response(null, { status: 304, headers: { ETag: etag } });
    }
    return json({ v: TRA_CUU.v, luc: TRA_CUU.luc || Date.now(), nhom: TRA_CUU.nhom },
                200, { ETag: etag });
}

export async function xepHang(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    const rows = await env.DB.prepare(
      "SELECT json_extract(data, '$.name') AS n, json_extract(data, '$.lvl') AS lvl, " +
      "json_extract(data, '$.exp') AS exp, json_extract(data, '$.fac') AS fac, " +
      "json_extract(data, '$.gold') AS tien FROM characters ORDER BY lvl DESC, exp DESC LIMIT 50").all();
    return json({ ds: rows.results || [] });
}
