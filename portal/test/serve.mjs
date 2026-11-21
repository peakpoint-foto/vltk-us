// Máy chủ xem thử portal: node --import ./backend/test/register.mjs portal/test/serve.mjs [cổng]
// In ra cookie của tài khoản quản trị / người chơi mẫu để chụp màn hình khi đã đăng nhập.
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { makeEnv, worker, addUser, cookieFor, addPost } from './harness.mjs';

const port = Number(process.argv[2] || 8787);
const env = await makeEnv({ schemaLevel: process.env.SCHEMA || 'v2' });
const w = await worker();
const v2 = process.env.SCHEMA !== 'v1';
const adminId = await addUser(env, 'quantri', { admin: true });
const playerId = await addUser(env, 'tieudao');
const sample = [
  { type: 'news', title: 'Khai mở máy chủ Công Thành Chiến', slug: 'khai-mo-may-chu-cong-thanh-chien', excerpt: 'Máy chủ mới chính thức đón anh hùng từ 10:00 ngày 01/12.', content: '## Thời gian\n\nMáy chủ mở lúc **10:00 ngày 01/12/2026**.\n\n## Quà tân thủ\n\n- Bộ trang bị khởi đầu\n- 50 bình hồi phục\n- Ngựa tạm thời 7 ngày\n\n> Chơi điều độ, giữ gìn sức khoẻ.\n\n## Lưu ý\n\nĐọc thêm tại [Cẩm nang tân thủ](/huong-dan/nhap-mon-tan-thu/).', published_at: '2026-11-20 03:00:00', ...(v2 ? { pinned: 1, tags: 'Máy chủ,Ra mắt' } : {}) },
  { type: 'event', title: 'Tống Kim đại chiến cuối tuần', slug: 'tong-kim-dai-chien-cuoi-tuan', excerpt: 'Hai phe Tống – Kim tranh hùng mỗi tối thứ Bảy.', content: 'Chiến trường mở lúc 20:00.', published_at: '2026-11-18 03:00:00', ...(v2 ? { starts_at: '2026-11-15 13:00:00', ends_at: '2026-12-31 15:00:00', tags: 'Tống Kim' } : {}) },
  { type: 'event', title: 'Vượt Ải mùa đông', slug: 'vuot-ai-mua-dong', excerpt: 'Thử thách tổ đội nhận dấu Hành trình tuần.', content: 'Sự kiện sắp diễn ra.', published_at: '2026-11-17 03:00:00', ...(v2 ? { starts_at: '2026-12-05 12:00:00', ends_at: '2026-12-20 15:00:00' } : {}) },
  { type: 'event', title: 'Lễ hội Trung Thu', slug: 'le-hoi-trung-thu', excerpt: 'Đã khép lại, cảm ơn chư vị đã tham gia.', content: 'Đã kết thúc.', published_at: '2026-09-10 03:00:00', ...(v2 ? { starts_at: '2026-09-15 00:00:00', ends_at: '2026-09-30 15:00:00' } : {}) },
  { type: 'guide', title: 'Nhập môn tân thủ', slug: 'nhap-mon-tan-thu', excerpt: 'Mười bước đầu tiên khi bước vào giang hồ.', content: '## Tạo nhân vật\n\nChọn ngũ hành phù hợp lối chơi.\n\n## Nhiệm vụ Sơ nhập\n\nTheo chỉ dẫn của Mạc Sầu.\n\n## Luyện cấp\n\n1. Đánh quái quanh thành\n2. Nhận dấu Hành trình tuần\n3. Tham gia Vượt Ải', published_at: '2026-11-16 03:00:00', ...(v2 ? { category: 'tan-thu', tags: 'Tân thủ' } : {}) },
  { type: 'guide', title: 'Ngũ hành tương sinh tương khắc', slug: 'ngu-hanh-tuong-sinh', excerpt: 'Kim – Mộc – Thủy – Hỏa – Thổ và cách kích hệ.', content: 'Nội dung cẩm nang.', published_at: '2026-11-15 03:00:00', ...(v2 ? { category: 'mon-phai' } : {}) },
  { type: 'news', title: 'Bảo trì định kỳ thứ Hai', slug: 'bao-tri-dinh-ky', excerpt: 'Máy chủ tạm dừng 30 phút để cập nhật.', content: 'Bảo trì từ 06:00 đến 06:30.', published_at: '2026-11-14 03:00:00' },
  { type: 'news', title: 'Bản nháp chưa đăng', slug: 'ban-nhap', excerpt: '', content: 'Nháp.', status: 'draft', published_at: '2026-11-14 03:00:00' },
];
for (const p of sample) await addPost(env, p);
const cookies = { admin: await cookieFor(env, adminId), player: await cookieFor(env, playerId) };
writeFileSync(new URL('./.cookies.json', import.meta.url), JSON.stringify(cookies));

const fixtures = {
  '/api/weekly': { realm: 'ctc', accountId: playerId, week: '2026-W47', total: 6, complete: false, killMarks: 4, npcMarks: 2, pveMarks: 0, availableKills: 130, characters: [{ id: 11, slot: 0, name: 'TiêuDao', meat: 7 }, { id: 12, slot: 1, name: 'BạchVân', meat: 0 }], pveRuns: [] },
  '/api/supporter': { owned: false, cost: 500, sku: 'badge', characters: [{ id: 11, slot: 0, name: 'TiêuDao', xu: 1200 }] },
  '/api/luc-chien': { realm: 'ctc', version: 3, characters: [{ id: 11, name: 'TiêuDao', power: 18450, rank: 12, items: [{ key: 'meleeweapon:1', level: 6, total: 2400, base: 600, options: 1800, slot: 'Weapon', itemId: 1 }, { key: 'armor:1', level: 5, total: 1500, base: 500, options: 1000, slot: 'Cloth', itemId: 2 }], equipped: [{ slot: 'Weapon', itemId: 1 }, { slot: 'Cloth', itemId: 2 }] }], leaderboard: [{ rank: 1, name: 'KiếmThánh', lvl: 92, power: 58210 }, { rank: 2, name: 'HồngNhan', lvl: 90, power: 51004 }, { rank: 12, name: 'TiêuDao', lvl: 61, power: 18450 }] },
};
createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const url = 'http://localhost:' + port + req.url;
  if (fixtures[new URL(url).pathname] && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(fixtures[new URL(url).pathname])); return; }
  const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const request = new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), duplex: 'half' });
  try {
    const out = await w.fetch(request, env, { waitUntil() {} });
    const h = {}; out.headers.forEach((v, k) => { if (k !== 'strict-transport-security') h[k] = v; });
    if (h['set-cookie']) h['set-cookie'] = h['set-cookie'].replace(/; Secure/g, '');
    res.writeHead(out.status, h); res.end(Buffer.from(await out.arrayBuffer()));
  } catch (e) { res.writeHead(500); res.end(String(e.stack)); }
}).listen(port, () => console.log('portal xem thử: http://localhost:' + port));
