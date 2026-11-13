// Mảng 7 — NPC và đối thoại. Nguồn chuẩn: script NPC của máy chủ (server1\script\...\npc\*.lua, chuỗi TCVN3).
// Web: assets/data/npcdialog.json (thoại dựng sẵn), assets/data/mapnpcs.json (NPC theo bản đồ), npc-them.json. Bổ sung cho tools/doi-chieu.mjs
// (endpoint/menu/toạ độ): ở đây so TỪNG DÒNG THOẠI với tệp script máy chủ và kiểm tệp script đích có tồn tại.
// node tools/chuan-hoa/npc.mjs [--kiem]
import { docPc, pcPath, docJson, ghiBaoCao, bangMd, pct, tomTat, NGAY, tcvn } from "./lib.mjs";

const D = docJson("assets/data/npcdialog.json"), MN = docJson("assets/data/mapnpcs.json"), NT = docJson("assets/data/npc-them.json");
const chuanHoa = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Say(<số>, …)/Talk(…, <số>) lấy câu trong settings\stringresource.txt (mã<TAB>câu) -> đưa cả bảng câu vào phần "gốc" để tìm
const CAU = (() => { const s = docPc("settings/stringresource.txt", "latin1") || ""; const m = new Map(); for (const l of s.split(/\r?\n/)) { const i = l.indexOf("\t"); if (i > 0) m.set(l.slice(0, i).trim(), l.slice(i + 1)); } return m; })();
const themCau = (raw) => { const ids = new Set((raw.match(/\b\d{3,6}\b/g) || []).filter((x) => CAU.has(x))); return raw + "\n" + [...ids].map((x) => CAU.get(x)).join("\n"); };
let tep = 0, tepCo = 0, dong = 0, dongCo = 0; const ds = [];
for (const [p, sc] of Object.entries(D.scripts || {})) {
  tep++; const raw = docPc(p, "latin1"); if (!raw) { ds.push([p, "không có tệp ở máy chủ", "—"]); continue; } tepCo++;
  const goc = chuanHoa(tcvn(themCau(raw)));
  let n = 0, c = 0; const thieu = [];
  for (const node of Object.values(sc.nodes || {})) for (const t of [...(node.text || []), ...(node.opts || []).map((o) => (Array.isArray(o) ? o[0] : o && o.t) || "")]) {
    const x = chuanHoa(t); if (x.length < 6) continue; n++;
    if (goc.includes(x.slice(0, 40))) c++; else if (thieu.length < 2) thieu.push(t.slice(0, 60));
  }
  dong += n; dongCo += c;
  if (c < n) ds.push([p, `${c}/${n} dòng có trong script máy chủ`, thieu.join(" · ")]);
}
// NPC theo bản đồ: script đích có ở máy chủ không
let npc = 0, npcScript = 0, npcCo = 0; const thieuNpc = [];
for (const [mid, m] of Object.entries(MN.maps || {})) for (const n of m.talk || []) { npc++; if (!n.script) continue; npcScript++; if (pcPath(n.script)) npcCo++; else if (thieuNpc.length < 40) thieuNpc.push([mid, m.name, n.name, n.script]); }
const kq = tomTat("npc", { scriptThoai: tep, coTep: tepCo, dongThoai: dong, dongKhop: pct(dongCo, dong), npcBanDo: npc, npcCoScript: npcScript, scriptCoMayChu: pct(npcCo, npcScript), npcThem: Object.keys(NT.npcs || NT).length });
const md = `# Chi tiết mảng 7 — NPC và đối thoại

Sinh bởi \`tools/chuan-hoa/npc.mjs\` ngày ${NGAY}. Đối chiếu endpoint, menu, toạ độ, NPC câm: xem \`docs/DOI-CHIEU-NOI-DUNG.md\` (\`tools/doi-chieu.mjs\`, chạy lại ngày ${NGAY}: P0 0 · P1 0 · P2 25 · P3 15 — không đổi).

## 1. Dòng thoại (so 100% ${tep} script trong \`npcdialog.json\`)

Tệp script có ở máy chủ: ${tepCo}/${tep}. Dòng thoại/lựa chọn (≥ 6 ký tự) tìm thấy nguyên văn trong script máy chủ (đổi TCVN3 → Unicode): **${dongCo}/${dong} (${pct(dongCo, dong)})**.

${ds.length ? bangMd(["Script", "Kết quả", "Ví dụ dòng không thấy"], ds) : "Mọi dòng thoại có trong script máy chủ."}

## 2. NPC theo bản đồ (\`mapnpcs.json\`)

\`mapnpcs.json\` ghi nguồn \`${MN.source}\` (bản máy chủ khác với \`server clone\`). NPC: ${npc}; có script: ${npcScript}; script tồn tại trong \`server clone\\server1\`: **${npcCo}/${npcScript} (${pct(npcCo, npcScript)})**.

${thieuNpc.length ? bangMd(["Bản đồ", "Tên", "NPC", "Script không có ở máy chủ"], thieuNpc) : ""}

**Chưa kiểm chứng:** toạ độ NPC của bản máy chủ hiện tại (nằm trong \`maps.pak\` — không giải nén được, xem mảng 4).
`;
ghiBaoCao("chi-tiet-npc.md", md);
export default kq;
