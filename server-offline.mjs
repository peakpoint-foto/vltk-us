import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
// Chỉ nghe trên máy này (trước đây nghe mọi giao diện mạng: máy khác trong LAN vào được và sửa save.json).
const HOST = process.env.HOST || "127.0.0.1";
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const SAVE_FILE = path.join(__dirname, "save.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".spr": "application/octet-stream",
  ".fon": "application/octet-stream",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

const macDinh = () => ({ ten: "NguoiChoi", admin: 1, nv: [null, null, null], sv: 1 });

function loadSave() {
  if (!fs.existsSync(SAVE_FILE)) return macDinh();
  try {
    const d = JSON.parse(fs.readFileSync(SAVE_FILE, "utf8"));
    if (d && typeof d === "object" && !Array.isArray(d) && Array.isArray(d.nv)) return d;
    throw new Error("save.json sai cấu trúc (thiếu mảng nv)");
  } catch (e) {
    console.error("Lỗi đọc save.json:", e.message);
    // Không để lần ghi kế tiếp đè bản hỏng bằng dữ liệu rỗng: giữ lại để khôi phục tay.
    const hong = `${SAVE_FILE}.${Date.now()}.damaged`;
    try {
      fs.renameSync(SAVE_FILE, hong);
      console.error("Đã giữ bản hỏng tại:", hong);
    } catch (e2) {
      console.error("Không giữ được bản hỏng, dừng để khỏi mất dữ liệu:", e2.message);
      process.exit(1);
    }
  }
  return macDinh();
}

// Ghi tạm (tên riêng theo pid) + fsync rồi đổi tên: mất điện/kill giữa chừng không để save.json cụt. Lỗi thì giữ bản cũ và ném lỗi lên để route trả 500.
// Tên tạm kết thúc .bak để .gitignore/.assetsignore (*.bak*) đã phủ.
function writeSave(data) {
  const tam = `${SAVE_FILE}.${process.pid}.tam.bak`;
  let fd = null;
  try {
    fd = fs.openSync(tam, "w");
    fs.writeFileSync(fd, JSON.stringify(data, null, 2), "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tam, SAVE_FILE);
  } catch (e) {
    console.error("Lỗi ghi save.json:", e.message);
    if (fd !== null) { try { fs.closeSync(fd); } catch {} }
    try { fs.rmSync(tam, { force: true }); } catch {}
    throw e;
  }
}

let db = loadSave();

const BODY_MAX = 1024 * 1024;
class BodyQuaLon extends Error {}
const laDoiTuong = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const docSlot = (s) => (/^[0-2]$/.test(s) ? Number(s) : -1);

// File lưu không được lộ qua web: so tên (Windows bỏ dấu chấm/khoảng trắng cuối: "save.json.", "save.json%20") và so realpath (tên 8.3, symlink).
function laFileLuu(filePath, rel) {
  if (rel.split(path.sep).some((p) => /^save\.json/i.test(p))) return true;
  try { return fs.realpathSync.native(filePath).toLowerCase() === fs.realpathSync.native(SAVE_FILE).toLowerCase(); } catch { return false; }
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0, qua = false;
    req.on("data", (chunk) => {
      n += chunk.length;
      if (n > BODY_MAX) { qua = true; chunks.length = 0; } else if (!qua) chunks.push(chunk);
    });
    req.on("end", () => {
      if (qua) return reject(new BodyQuaLon());
      try {
        const b = n ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
        resolve(laDoiTuong(b) ? b : {});
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(data));
}

async function xuLy(req, res) {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  let pathname;
  try { pathname = decodeURIComponent(parsedUrl.pathname); }
  catch { res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("400 URL hỏng"); }

  // Audit 22/11/2026 (F07): chỉ phục vụ chính trang game ở máy này.
  // Không CORS; chặn DNS rebinding (Host lạ) và request ghi từ website khác (Origin lạ).
  if (!LOCAL_HOST.test(String(req.headers.host || ""))) {
    res.writeHead(403); return res.end("Forbidden");
  }
  const origin = req.headers.origin;
  if (req.method !== "GET" && req.method !== "HEAD" && origin && !LOCAL_ORIGIN.test(origin)) {
    res.writeHead(403); return res.end("Forbidden");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  // API MOCK FOR OFFLINE PLAY
  if (pathname.startsWith("/api/")) {
    const apiPath = pathname.slice(5);
    console.log(`[API ${req.method}] ${apiPath}`);

    if (apiPath === "toi" && req.method === "GET") {
      return sendJson(res, 200, db);
    }

    if (apiPath === "dang-nhap" && req.method === "POST") {
      const b = await parseBody(req);
      db.ten = b.ten || db.ten || "NguoiChoi";
      writeSave(db);
      return sendJson(res, 200, db);
    }

    if (apiPath === "dang-xuat" && req.method === "POST") {
      return sendJson(res, 200, { ok: true });
    }

    // QA UI V5: hợp đồng drink-stream hiện tại (v2 + character frame) để vào game offline.
    if (apiPath === "drink-stream" && req.method === "POST") {
      const b = await parseBody(req);
      const slot = Number(b.o) | 0, h = db.nv[slot];
      if (!h) return sendJson(res, 409, { loi: "Chưa có nhân vật ở ô này" });
      const stream = db.__stream || (db.__stream = crypto.randomUUID());
      return sendJson(res, 200, {
        nv: h,
        drinks: { v: 2, cid: 1, stream, acks: { [stream]: 0 }, rev: 0 },
        character: { cid: 1, ver: 1, epoch: 0 },
        travel: null
      });
    }

    if (apiPath.startsWith("nv/") && req.method === "POST") {
      const slot = docSlot(apiPath.slice(3));
      if (slot < 0) return sendJson(res, 400, { loi: "Ô nhân vật không hợp lệ" });
      const b = await parseBody(req);
      if (!laDoiTuong(b.hero)) return sendJson(res, 400, { loi: "hero phải là đối tượng" });
      db.nv[slot] = b.hero;
      writeSave(db);
      return sendJson(res, 200, { hero: b.hero });
    }

    if (apiPath.startsWith("nv/") && req.method === "PUT") {
      const slot = docSlot(apiPath.slice(3));
      if (slot < 0) return sendJson(res, 400, { loi: "Ô nhân vật không hợp lệ" });
      const b = await parseBody(req);
      if (!laDoiTuong(b.hero)) return sendJson(res, 400, { loi: "hero phải là đối tượng" });
      db.nv[slot] = b.hero;
      writeSave(db);
      return sendJson(res, 200, { ok: true, online: 1 });
    }

    // M3: hàng 4 NPC Tương Dương — bản offline giả lập cùng luật với backend/src/api/npchang.js
    if (apiPath === "npc-hang" && req.method === "POST") {
      const b = await parseBody(req);
      const slot = Number(b.o) | 0, h = db.nv[slot];
      if (!h) return sendJson(res, 409, { loi: "Chưa có nhân vật ở ô này" });
      const HANG = JSON.parse(fs.readFileSync(new URL("./backend/src/npc-hang.json", import.meta.url), "utf8"));
      const CAT = JSON.parse(fs.readFileSync(new URL("./backend/src/item-catalog.json", import.meta.url), "utf8"));
      const ten = (k) => CAT[String(k).replace(/^ms:/, "")] || String(k);
      const cfg = HANG[b.npc];
      if (!cfg || String(b.npc).startsWith("_")) return sendJson(res, 400, { loi: "NPC không có bảng hàng" });
      const z = Number((h.srv && h.srv.vt && h.srv.vt.z) || (h.viTri && h.viTri.z) || 0) | 0;
      if (z !== (cfg.map | 0)) return sendJson(res, 409, { loi: `Phải tới ${cfg.ten} mới giao dịch được`, ma: "sai-ban-do" });
      const bag = () => (Array.isArray(h.bag) ? h.bag : (h.bag = []));
      const co = (k) => { const x = bag().find((y) => y && y.k === k); return x ? Number(x.n) || 0 : 0; };
      const tru = (k, n) => { const i = bag().findIndex((y) => y && y.k === k); if (i < 0 || (Number(bag()[i].n) || 0) < n) return false; bag()[i].n -= n; if (bag()[i].n <= 0) bag().splice(i, 1); return true; };
      const them = (k, n) => { const x = bag().find((y) => y && y.k === k); if (x) x.n = (Number(x.n) || 0) + n; else bag().push({ u: 1 + bag().reduce((m, y) => Math.max(m, Number(y.u) || 0), 999999), n, k }); };
      const gold = () => Math.max(0, Number(h.gold) || 0);
      const diem = () => cfg.diem === "pd" ? Math.max(0, Number(h.pd && h.pd.diem) || 0) : 500;   // offline: điểm Tống Kim giả lập 500
      const viec = String(b.viec || "ds");
      if (viec === "ds") {
        writeSave(db);
        return sendJson(res, 200, { npc: b.npc, ten: cfg.ten, gold: gold(), diem: cfg.diem ? diem() : null, donViDiem: cfg.diem || null,
          ban: (cfg.ban || []).map((x) => ({ k: x.k, ten: ten(x.k), gia: x.gia, webChon: !!x.webChon })),
          mua: (cfg.mua || []).map((x) => ({ k: x.k, ten: ten(x.k), gia: x.gia })),
          ghep: (cfg.ghep || []).map((x) => ({ id: x.id, ten: x.ten, ra: x.ra, n: x.n, can: x.can.map((y) => ({ k: y.k, ten: ten(y.k), n: y.n })) })),
          doi: (cfg.doi || []).map((x) => ({ ra: x.ra, ten: ten(x.ra), n: x.n, diem: x.diem })) });
      }
      if (viec === "mua") {
        const muc = (cfg.ban || []).find((x) => x.k === b.k);
        if (!muc) return sendJson(res, 409, { loi: "NPC không bán món này" });
        const n = Math.max(1, Math.min(999, Number(b.n) | 0 || 1)), tong = muc.gia * n;
        if (gold() < tong) return sendJson(res, 409, { loi: `Không đủ ngôn lượng (cần ${tong})`, ma: "thieu-tien" });
        h.gold = gold() - tong; them(b.k, n); writeSave(db);
        return sendJson(res, 200, { ok: true, msg: `Mua ${n} ${ten(b.k)} — trả ${tong} lượng`, gold: h.gold, nv: { bag: h.bag, gold: h.gold } });
      }
      if (viec === "ban") {
        const muc = (cfg.mua || []).find((x) => x.k === b.k);
        if (!muc) return sendJson(res, 409, { loi: "NPC không thu mua món này" });
        const n = Math.min(Math.max(1, Number(b.n) | 0 || 1), co(b.k));
        if (n < 1) return sendJson(res, 409, { loi: "Trong hành trang không có món này", ma: "khong-co-mon" });
        tru(b.k, n); h.gold = gold() + muc.gia * n; writeSave(db);
        return sendJson(res, 200, { ok: true, msg: `Bán ${n} ${ten(b.k)} — nhận ${muc.gia * n} lượng`, gold: h.gold, nv: { bag: h.bag, gold: h.gold } });
      }
      if (viec === "ghep") {
        const ct = (cfg.ghep || []).find((x) => x.id === b.id);
        if (!ct) return sendJson(res, 409, { loi: "Không có công thức này" });
        for (const y of ct.can) if (co(y.k) < y.n) return sendJson(res, 409, { loi: `Thiếu ${ten(y.k)} (cần ${y.n})`, ma: "thieu-nguyen-lieu" });
        for (const y of ct.can) tru(y.k, y.n);
        them(ct.ra, ct.n); writeSave(db);
        return sendJson(res, 200, { ok: true, msg: `Ghép xong ${ct.ten}`, nv: { bag: h.bag } });
      }
      if (viec === "doi") {
        const muc = (cfg.doi || []).find((x) => x.ra === b.ra);
        if (!muc) return sendJson(res, 409, { loi: "Không có mức đổi này" });
        if (cfg.diem === "pd") {
          h.pd = h.pd || {};
          const cur = Math.max(0, Number(h.pd.diem) || 0);
          if (cur < muc.diem) return sendJson(res, 409, { loi: `Không đủ điểm Phúc Duyên (cần ${muc.diem})`, ma: "thieu-diem" });
          h.pd.diem = cur - muc.diem; them(muc.ra, muc.n); writeSave(db);
          return sendJson(res, 200, { ok: true, msg: `Đổi ${muc.n} ${ten(muc.ra)} — trả ${muc.diem} điểm Phúc Duyên`, diem: h.pd.diem, nv: { bag: h.bag, pd: h.pd } });
        }
        them(muc.ra, muc.n); writeSave(db);   // offline: điểm Tống Kim giả lập, không trừ
        return sendJson(res, 200, { ok: true, msg: `Đổi ${muc.n} ${ten(muc.ra)} — trả ${muc.diem} điểm Tống Kim`, nv: { bag: h.bag } });
      }
      return sendJson(res, 400, { loi: "việc chưa hỗ trợ: " + viec });
    }

    // cụm 1: trang bị vàng — luật thật ở backend/src/api/npcvang.js (cần D1); bản offline không giả lập
    if (apiPath === "npc-su-kien" && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập NPC sự kiện tháng (xem backend/test/sukien.mjs)" });
    if ((apiPath === "bang" || apiPath === "cong-thanh") && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập bang hội / Công Thành (xem backend/test/bang.mjs)" });
    if (apiPath === "npc-cong-trang" && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập Công Trạng Quan / Cột Cờ (xem backend/test/npccongtrang.mjs)" });
    if (apiPath === "npc-kim-hoang" && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập Thợ Kim Hoàng (xem backend/test/npckimhoang.mjs)" });
    if (apiPath === "npc-tay-luyen" && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập hệ tẩy luyện (xem backend/test/npctayluyen.mjs)" });
    if (apiPath === "npc-huyen-tinh" && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập hệ Huyền Tinh (xem backend/test/npchuyentinh.mjs)" });
    if (apiPath === "npc-vang" && req.method === "POST") return sendJson(res, 501, { loi: "Bản offline chưa giả lập hệ trang bị vàng (chạy bằng máy chủ thật / backend/test/npcvang.mjs)" });

    if (apiPath.startsWith("nv/") && req.method === "DELETE") {
      const slot = docSlot(apiPath.slice(3));
      if (slot < 0) return sendJson(res, 400, { loi: "Ô nhân vật không hợp lệ" });
      db.nv[slot] = null;
      writeSave(db);
      return sendJson(res, 200, { ok: true });
    }

    if (apiPath === "nhip" && req.method === "POST") {
      return sendJson(res, 200, {
        tinId: Date.now(),
        online: 1,
        ai: [],
        tin: []
      });
    }

    if (apiPath === "tai-truoc") {
      return sendJson(res, 200, { khoa: "offline", ds: [] });
    }

    if (apiPath === "tai-nguyen") {
      return sendJson(res, 200, { thu: {} });
    }

    if (apiPath === "trang-thai") {
      return sendJson(res, 200, { baoTri: null });
    }

    if (apiPath === "xep-hang") {
      return sendJson(res, 200, { ds: [] });
    }

    if (apiPath === "tra-cuu") {
      return sendJson(res, 200, {});
    }

    // Dã Tẩu Dialogue
    if (apiPath === "da-tau") {
      const b = await parseBody(req);
      const slot = b.o ?? 0;
      const h = db.nv[slot] || {};
      if (b.viec === "thuong") {
        if (db.nv[slot]) {
          db.nv[slot].exp = (db.nv[slot].exp || 0) + 10000;
          db.nv[slot].gold = (db.nv[slot].gold || 0) + 10000;
          writeSave(db);
        }
        return sendJson(res, 200, {
          tin: ["Nhận 10,000 EXP và 10,000 lượng từ Dã Tẩu!"],
          hero: db.nv[slot],
          say: {
            text: "Dã Tẩu: Đại hiệp làm rất tốt! Hãy tiếp tục rèn luyện trừ gian diệt bạo.",
            opts: [["Đa tạ Dã Tẩu!", null]]
          }
        });
      }
      return sendJson(res, 200, {
        say: {
          text: `Dã Tẩu: Chào mừng đại hiệp <color=yellow>${h.name || "ngươi"}<color>! Lão phu ngao du giang hồ đã lâu, thấy ngươi cốt cách phi thường. Hãy cố gắng luyện công nhé!`,
          opts: [
            ["Nhận thưởng khích lệ tân thủ (10,000 EXP + 10,000 Lượng)", "thuong"],
            ["Kết thúc đối thoại", null]
          ]
        }
      });
    }

    // Phong Lăng Độ Thuyền Phu Dialogue
    if (apiPath === "pld") {
      return sendJson(res, 200, {
        say: {
          text: "Thuyền phu: Bến thuyền Phong Lăng Độ sóng gió ngút ngàn, đại hiệp muốn qua sông hay chỉ ngắm cảnh?",
          opts: [
            ["Ta chỉ ghé qua thôi", null]
          ]
        }
      });
    }

    // Boss Sát Thủ - Nhiếp Thí Trần Dialogue
    if (apiPath === "sat-thu") {
      return sendJson(res, 200, {
        say: {
          text: "Nhiếp Thí Trần: Thiên hạ đại loạn, ác đồ nổi lên khắp nơi. Muốn nhận nhiệm vụ Sát Thủ thì cần phải đạt đẳng cấp cao hơn!",
          opts: [
            ["Để ta chuẩn bị thêm", null]
          ]
        }
      });
    }

    // Thần Tài Dialogue
    if (apiPath === "phu-quy") {
      return sendJson(res, 200, {
        say: {
          text: "Thần Tài: Chào đại hiệp! Phú quý tại thiên, cần cù bù thông minh.",
          opts: [
            ["Đa tạ", null]
          ]
        }
      });
    }

    // Đảo Tẩy Tủy - Thích Minh Dialogue
    if (apiPath === "tay-tuy") {
      return sendJson(res, 200, {
        say: {
          text: "Thích Minh: Đại hiệp muốn gột rửa tâm can, quay về xuất phát điểm?",
          opts: [
            ["Ta chỉ xem qua", null]
          ]
        }
      });
    }

    // Võ Lâm Minh Chủ Dialogue
    if (apiPath === "minh-chu") {
      return sendJson(res, 200, {
        say: {
          text: "Sứ giả: Danh xưng Võ Lâm Minh Chủ đang chờ anh hào khắp nơi đoạt lấy!",
          opts: [["Đã rõ", null]]
        }
      });
    }

    // Do / Mua bán / Sử dụng vật phẩm
    if (apiPath === "do") {
      const b = await parseBody(req);
      const slot = b.o ?? 0;
      const h = db.nv[slot];
      if (!h) return sendJson(res, 200, { ok: true });

      if (b.act === "mua") {
        h.bag = h.bag || [];
        const n = b.n || 1;
        h.bag.push({ u: Date.now() + Math.random(), k: b.k, n });
        writeSave(db);
        return sendJson(res, 200, { ok: true, msg: "Mua thành công", hero: h });
      }

      if (b.act === "ban") {
        h.bag = (h.bag || []).filter((item) => item.u !== b.u);
        writeSave(db);
        return sendJson(res, 200, { ok: true, msg: "Bán thành công", hero: h });
      }

      if (b.act === "dung") {
        // K1: trước đây trả ok mà không làm gì, nên thử ở offline trông như dùng được. Công dụng thật chỉ có ở Worker (backend/src/vat-dung.js).
        return sendJson(res, 409, { loi: "Bản offline không giả lập công dụng vật phẩm — thử trên máy chủ thật (Worker)", ma: "offline-khong-ho-tro" });
      }
      if (b.act === "xep") {
        return sendJson(res, 200, { ok: true, hero: h });
      }

      return sendJson(res, 200, { ok: true, hero: h });
    }

    // Mã quà / Giftcode
    if (apiPath === "ma-qua" || apiPath === "giftcode") {
      const b = await parseBody(req);
      const slot = b.o ?? 0;
      if (db.nv[slot]) {
        db.nv[slot].gold = (db.nv[slot].gold || 0) + 100000;
        db.nv[slot].xu = (db.nv[slot].xu || 0) + 100;
        writeSave(db);
      }
      return sendJson(res, 200, {
        ok: true,
        msg: "Nhập mã thành công! Nhận 100,000 lượng và 100 Xu.",
        hero: db.nv[slot]
      });
    }

    // Default mock response for game actions
    return sendJson(res, 200, { ok: true });
  }

  // STATIC FILE SERVING
  if (pathname === "/" || pathname === "") pathname = "/index.html";
  const filePath = path.join(__dirname, pathname.replace(/\//g, path.sep));

  // Security: prevent path traversal (so bằng path.relative, không so tiền tố chuỗi) và không lộ file lưu / file ẩn.
  const rel = path.relative(__dirname, filePath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || rel.split(path.sep).some((p) => p.startsWith(".")) || laFileLuu(filePath, rel)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("404 Not Found");
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";

    const headers = {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "Cache-Control": "no-cache"
    };
    if (pathname.endsWith("/sw.js")) headers["Service-Worker-Allowed"] = "/"; // QA: SW phục vụ phạm vi gốc
    res.writeHead(200, headers);

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  xuLy(req, res).catch((e) => {
    if (!(e instanceof BodyQuaLon)) console.error("Lỗi xử lý request:", e);
    if (res.headersSent) return res.destroy();
    const qua = e instanceof BodyQuaLon;
    res.writeHead(qua ? 413 : 500, { "Content-Type": "application/json; charset=utf-8", Connection: "close" });
    res.end(JSON.stringify({ loi: qua ? "Nội dung gửi lên quá lớn" : "Lỗi máy chủ" }));
  });
});

server.listen(PORT, HOST, () => {
  console.log(`========================================`);
  console.log(` VÕ LÂM IDLE (OFFLINE SERVER)`);
  console.log(` Server đang chạy tại: http://localhost:${server.address().port}`);
  console.log(` Mở trình duyệt và truy cập link trên để chơi.`);
  console.log(` Dữ liệu nhân vật lưu tại: save.json`);
  console.log(`========================================`);
});

// QA offline: bắt tay WebSocket tối thiểu để client không báo lỗi kết nối.
server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) return socket.destroy();
  const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
  socket.on("error", () => {});
  socket.on("data", () => {});
  socket.on("close", () => {});
  socket.on("end", () => socket.end());
});
