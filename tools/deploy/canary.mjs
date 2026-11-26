#!/usr/bin/env node
// B2(c) — canary production: đo 5xx/đăng nhập//play/ trong cửa sổ ngắn, vượt ngưỡng thì
// chạy tat-nhanh.sh (nếu --auto + CONFIRM) rồi in lệnh rollback. KHÔNG tự chạy khi thiếu xác nhận.
//
// Dùng:
//   node tools/deploy/canary.mjs --url=https://vltk-web.khoa-vnd92.workers.dev --phut=15
//   node tools/deploy/canary.mjs --auto --baseline-login=3      # tự tắt nhanh khi vượt ngưỡng
//
// Ngưỡng (kế hoạch mục 6): 5xx > 1% request /api/* khi đã có ≥100 mẫu; mẫu nhỏ hơn thì cần ≥3 lỗi
// (một lỗi trên vài request không đủ kết luận). Đăng nhập lỗi > 3× nền 24h, /play/ khác 200.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";

export const NGUONG = Object.freeze({
  tiLe5xx: 0.01,      // chỉ áp dụng khi tổng request ≥ toiThieuMau
  toiThieuMau: 100,   // dưới ngưỡng này chưa đủ mẫu để nói 1% (1 lỗi / 5 request = 20%)
  loi5xxTuyetDoi: 3,  // mẫu nhỏ: cần ít nhất 3 lỗi 5xx (mất toàn bộ lượt dò) mới báo
  heSoDangNhap: 3, play: 200, cuaSoPhut: 15,
});

export function danhGia({ tong = 0, loi5xx = 0, play = 0, dangNhapLoi = 0, nenDangNhap = null }, nguong = NGUONG) {
  const tiLe = tong > 0 ? loi5xx / tong : 0;
  const lyDo = [];
  if (play !== nguong.play) lyDo.push(`/play/ trả ${play} (cần ${nguong.play})`);
  const duMau = tong >= nguong.toiThieuMau;
  if (duMau ? tiLe > nguong.tiLe5xx : loi5xx >= nguong.loi5xxTuyetDoi)
    lyDo.push(duMau
      ? `5xx ${(tiLe * 100).toFixed(2)}% > ${nguong.tiLe5xx * 100}% (mẫu ${tong})`
      : `5xx ${loi5xx} ≥ ${nguong.loi5xxTuyetDoi} (mẫu ${tong} < ${nguong.toiThieuMau}, chưa dùng tỉ lệ)`);
  if (nenDangNhap !== null && nenDangNhap > 0 && dangNhapLoi > nenDangNhap * nguong.heSoDangNhap)
    lyDo.push(`đăng nhập lỗi ${dangNhapLoi} > ${nguong.heSoDangNhap}× nền ${nenDangNhap}`);
  return { dat: lyDo.length === 0, tiLe, lyDo };
}

const thamSo = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  return [k, v === undefined ? true : v];
}));
if (process.argv[1] && process.argv[1].endsWith("canary.mjs")) {
  const url = String(thamSo.url || process.env.PROD_URL || "https://vltk-web.khoa-vnd92.workers.dev").replace(/\/$/, "");
  const phut = Math.max(1, Math.min(60, Number(thamSo.phut) || NGUONG.cuaSoPhut));
  const moc = Date.now(), gocNha = homedir(), log = `${gocNha}/vltk-canary-${new Date(moc).toISOString().replace(/[:.]/g, "-")}.jsonl`;
  const nenFile = `${gocNha}/vltk-canary-baseline.json`;
  let nenDangNhap = thamSo["baseline-login"] != null ? Number(thamSo["baseline-login"]) : null;
  if (nenDangNhap === null && existsSync(nenFile)) {
    try { nenDangNhap = Number(JSON.parse(readFileSync(nenFile, "utf8")).dangNhapLoi24h) || null; } catch { /* bỏ */ }
  }
  if (nenDangNhap === null) console.error("canary: THIẾU nền đăng nhập 24h (--baseline-login hoặc ~/vltk-canary-baseline.json) — chỉ kiểm 5xx và /play/");
  let tong = 0, loi5xx = 0, play = 0, dangNhapLoi = 0;
  const gon = (u, opt) => fetch(u, { ...opt, signal: AbortSignal.timeout(10000) });
  while (Date.now() - moc < phut * 60000) {
    try {
      const r = await gon(url + "/play/");
      play = r.status;
      const a = await gon(url + "/api/nv/0");
      tong++; if (a.status >= 500) loi5xx++;
      const b = await gon(url + "/api/toi");
      tong++; if (b.status >= 500) loi5xx++;
      const c = await gon(url + "/api/dang-nhap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ten: "canary-khong-ton-tai", mk: "sai" }) });
      // Chỉ 5xx mới tính vào tỉ lệ lỗi; mã khác (401/400/403/429…) là kết quả kiểm thử bình thường.
      tong++;
      if (c.status >= 500) { loi5xx++; dangNhapLoi++; }
      else if (![400, 401, 403, 429].includes(c.status)) console.error("canary: /api/dang-nhap trả mã lạ", c.status);
    } catch (e) {
      tong++; loi5xx++; // không kết nối được = coi như lỗi
    }
    const kq = danhGia({ tong, loi5xx, play, dangNhapLoi, nenDangNhap });
    appendFileSync(log, JSON.stringify({ t: Date.now(), tong, loi5xx, play, dangNhapLoi, ...kq }) + "\n");
    if (!kq.dat) {
      console.error("CANARY VƯỢT NGƯỠNG:", kq.lyDo.join("; "));
      if (thamSo.auto) {
        if (process.env.CONFIRM === "tat-nhanh") {
          const r = spawnSync("bash", ["tools/deploy/tat-nhanh.sh"], { stdio: "inherit", env: process.env });
          console.error("tat-nhanh.sh exit", r.status);
        } else console.error("Cần CONFIRM=tat-nhanh để tự tắt; in lệnh thủ công bên dưới.");
      }
      console.error("CẢNH BÁO: KHÔNG rollback về bản trước T09 nếu bản T09 đã phục vụ production (dù chỉ một phút): grant có thể còn trong outbox DO/đang publish nên chưa thấy ở D1; Q1-Q5 sạch KHÔNG mở khóa rollback. Dùng roll-forward/contain (claude/T09-ROLLBACK-GATE-20261126.md mục 0).");
      console.error("Rollback (≤30 phút, CHỈ khi lịch sử deployments xác nhận CHƯA TỪNG có bản T09 phục vụ production, không xét theo bản đang chạy): cd $HOME/vltk-deploy-prod-*/deploy-src/backend && npx --yes wrangler@4.162.0 rollback <version-truoc> --config wrangler.toml");
      console.error("Sau 30 phút: bash tools/deploy/prod-contain.sh");
      console.error("Log:", log);
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 15000));
  }
  console.log("CANARY ĐẠT trong", phut, "phút — log:", log);
}
