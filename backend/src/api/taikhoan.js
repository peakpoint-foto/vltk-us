// Endpoint /api/dang-nhap, /api/dang-ky, /api/tai-nguyen, /api/trang-thai, /api/anh-cho, /api/dang-xuat, /api/toi  (tách từ index.js)
import { b64u, unb64u, json, loi, bamMatKhau, ky, docCookie, danhSachNv, svInfo, lenhThuHoiPhien } from "../util.js";
import { baoTriDangMo } from "../cauhinh.js";
import { uiV5Bat } from "../ui-v5-switch.js";
import { ghiIp, ipCua } from "../ip.js";
import { stagingRegisterAccess } from "../staging-access.js";
import { reviveDeadOnLogin } from "../death-relog.js";
import { readJsonObject } from "../../../portal/src/request-policy.js";

async function credentialBody(request) {
  try {
    return { value: await readJsonObject(request, { maxBytes: 16 * 1024, maxChars: 8192 }) };
  } catch (e) {
    const expected = [400, 413, 415].includes(e.status);
    return { error: loi(expected ? e.status : 503, expected ? e.message : "Không đọc được yêu cầu đăng nhập") };
  }
}

export async function dangNhap(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
  // ---- tài khoản
    const parsed = await credentialBody(request); if (parsed.error) return parsed.error;
    const { ten, mk } = parsed.value;
    if (typeof ten !== 'string' || typeof mk !== 'string' || ten.length>64 || mk.length>64) return loi(400, 'Thông tin đăng nhập chưa hợp lệ');
    if (!ten || !mk) return loi(400, "Thiếu tên hoặc mật khẩu");
    // Chặn dò mật khẩu theo từng tài khoản (IP đã bị giới hạn riêng ở authRateLimit).
    // Khoá băm tên tài khoản để bảng giới hạn không lưu tên dạng đọc được.
    // Audit 22/11/2026 (F12): hai tầng giới hạn. Theo (tên, IP) chặn dò từ một nơi; trần theo tên cao hơn
    // nên kẻ xấu không khoá được tài khoản người khác chỉ với vài lần nhập sai.
    const maxFail = Number(env.LOGIN_FAIL_MAX || 10), maxFailUser = Number(env.LOGIN_FAIL_USER_MAX || 50);
    const nowSec = Math.floor(Date.now() / 1000), window = Math.floor(nowSec / 900);
    const digest = async (s) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
    const nameHash = await digest(String(ten).toLowerCase());
    const ipHash = (await digest(request.headers.get('CF-Connecting-IP') || 'local')).slice(0, 16);
    const failKey = 'loginfail:' + nameHash + ':' + ipHash + ':' + window;
    const userKey = 'loginfail-user:' + nameHash + ':' + window;
    const okKey = 'loginok:' + nameHash + ':' + ipHash;
    const okTtl = Number(env.LOGIN_OK_TTL || 7 * 86400);
    // Giữ chỗ nguyên tử trước khi so mật khẩu: mỗi lượt thử tăng bộ đếm bằng một câu UPSERT ... RETURNING,
    // nên N request song song chỉ có tối đa maxFail lượt được so. Không ghi được bộ đếm → từ chối (fail closed).
    const tang = (k) => env.DB.prepare('INSERT INTO portal_rate_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count')
      .bind(k, nowSec + 900).first().then((r) => r?.count);
    const tuChoi = () => loi(429, 'Nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.', 'qua-nhieu-lan');
    try {
      if (Number(await tang(failKey)) > maxFail) return tuChoi();
      if (Number(await tang(userKey)) > maxFailUser) {
        // Chỉ vượt trần theo tên (dò phân tán): vẫn cho (tên, IP) từng đăng nhập thành công gần đây, vẫn chịu trần theo (tên, IP).
        const ok = await env.DB.prepare('SELECT 1 AS ok FROM portal_rate_limits WHERE key=? AND expires_at>?').bind(okKey, nowSec).first();
        if (!ok) return tuChoi();
      }
    } catch (e) {
      console.error('login rate limit write failed', e);
      return loi(503, 'Tạm thời chưa đăng nhập được. Vui lòng thử lại sau.', 'gioi-han-loi');
    }
    // Snapshot credentials and version together so a concurrent password reset
    // cannot lend its new session version to a login using the old password.
    const row = await env.DB.prepare("SELECT u.id, u.ten, u.admin, u.muoi, u.bam, COALESCE(v.version,0) AS phien_version FROM users u LEFT JOIN portal_account_versions v ON v.user_id=u.id WHERE u.ten = ?").bind(String(ten)).first();
    // Sai tên vẫn băm một lần để thời gian phản hồi không lộ tài khoản nào tồn tại.
    const bam = await bamMatKhau(String(mk), row ? unb64u(row.muoi) : new Uint8Array(16));
    if (!row || bam !== row.bam) return loi(401, "Sai tên hoặc mật khẩu");
    try {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM portal_rate_limits WHERE key=?').bind(failKey),
        env.DB.prepare('UPDATE portal_rate_limits SET count=MAX(count-1,0) WHERE key=?').bind(userKey),
        env.DB.prepare('INSERT INTO portal_rate_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET expires_at=excluded.expires_at').bind(okKey, nowSec + okTtl),
      ]);
    } catch (e) { console.error('login rate limit reset failed', e); }
    // bảo trì: chỉ tài khoản quản trị vào được
    if (!row.admin) { const bt = await baoTriDangMo(env); if (bt) return loi(503, bt.cau, "bao-tri"); }
    // tài khoản bị khoá (bảng khoa_tk do quản trị đặt)
    const khoa = await env.DB.prepare("SELECT den, ly_do FROM khoa_tk WHERE user_id = ?").bind(row.id).first();
    if (khoa) {
      const now = new Date().toISOString().slice(0, 19).replace("T", " ");
      if (!khoa.den || String(khoa.den) > now) {
        return loi(403, "Tài khoản đang bị khoá" + (khoa.den ? " tới " + khoa.den : " vĩnh viễn") +
                        (khoa.ly_do ? ": " + khoa.ly_do : ""), "bi-khoa");
      }
      await env.DB.prepare("DELETE FROM khoa_tk WHERE user_id = ?").bind(row.id).run();
    }
    const cookie = await ky(env, { u: row.id, t: Date.now() + Number(env.SESSION_TTL || 604800) * 1000, v: row.phien_version });
    await ghiIp(env, row.ten, ipCua(request));   // G6: IP băm (chỉ khi bật `luu_ip`)
    return json({ ten: row.ten, admin: !!row.admin, nv: (await reviveDeadOnLogin(env, row.id), await danhSachNv(env, row.id)), sv: { ...svInfo(env), uiV5: await uiV5Bat(env) } },
                200, { "Set-Cookie": docCookie(cookie) });
}

export async function dangKy(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    const parsed = await credentialBody(request); if (parsed.error) return parsed.error;
    const { ten, mk } = parsed.value;
    if (typeof ten !== 'string' || !/^[A-Za-z0-9_]{3,20}$/.test(ten) || typeof mk !== 'string' || mk.length < 6 || mk.length > 64) return loi(400, "Tên cần 3–20 chữ/số/gạch dưới, mật khẩu cần 6–64 ký tự");
    { const sd = stagingRegisterAccess(env, ten); if (sd) return sd; }   // F4: staging đóng đăng ký công khai
    if (env.PUBLIC_REGISTRATION === '0') return loi(403, "Đăng ký công khai đang đóng.", "registration-closed");
    { const bt = await baoTriDangMo(env); if (bt) return loi(503, bt.cau, "bao-tri"); }
    const da = await env.DB.prepare("SELECT id FROM users WHERE ten = ?").bind(String(ten)).first();
    if (da) return loi(409, "Tên đã dùng");
    const muoi = crypto.getRandomValues(new Uint8Array(16));
    const bam = await bamMatKhau(String(mk), muoi);
    try {
      await env.DB.prepare("INSERT INTO users (ten, muoi, bam, admin) VALUES (?, ?, ?, 0)")
        .bind(String(ten), b64u(muoi), bam).run();
    } catch(e) { if (String(e.message).includes('UNIQUE')) return loi(409, 'Tên đã dùng'); throw e; }
    const row = await env.DB.prepare("SELECT id, ten, admin FROM users WHERE ten = ?").bind(String(ten)).first();
    const cookie = await ky(env, { u: row.id, t: Date.now() + 604800000 });
    await ghiIp(env, row.ten, ipCua(request));   // G6: IP băm khi đăng ký (nếu bật)
    return json({ ten: row.ten, admin: false, nv: [null, null, null], sv: { ...svInfo(env), uiV5: await uiV5Bat(env) } }, 200, { "Set-Cookie": docCookie(cookie) });
}

export async function taiNguyen(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
  // ---- endpoint công khai (client gọi trước khi đăng nhập)
    // Phiên bản thư mục assets cho service worker (src/sw.js hỏi mỗi lần mở trang).
    // Bản tự chủ: mọi tệp assets/ đều mới khi deploy -> dùng mốc deploy cố định trong ngày.
    return json({ thu: "2026-11-12c", ds: [] });
}

export async function trangThai(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    const bt = await baoTriDangMo(env);
    return json({ baoTri: bt ? { den: bt.den, cau: bt.cau } : false, ok: true, phienBan: "cloudflare-1" });
}

export async function anhCho(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    return json({ anh: [] });   // danh sách ảnh tải trước (client tự dùng ảnh mặc định nếu rỗng)
}

export async function dangXuat(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    await lenhThuHoiPhien(env, nd.id).run();
    return json({ ok: true }, 200, { "Set-Cookie": docCookie("", 0) });
}

export async function toi(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    return json({ ten: nd.ten, admin: !!nd.admin, nv: (await reviveDeadOnLogin(env, nd.id), await danhSachNv(env, nd.id)),
      // B2(a): công tắc từ xa tắt UI V5, không cần deploy (client đọc sv.uiV5).
      sv: { ...svInfo(env), uiV5: await uiV5Bat(env) } });
}
