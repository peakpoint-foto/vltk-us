// Thanh chieu tho theo may chu (che do server): hien dung cac vo cong may chu bao cho nhan vat (hero.svSkills = [{ id, lvl }], tu op 69 / RoleData),
// khong dung bang vo cong cua client (id nhu 210, 229..232, 53 khong co trong skills.json). Bam mot o -> danh muc tieu hien tai (hoac quai may chu gan nhat)
// bang chieu do: window.__p1danh(idQuai, idChieu) -> POST /api/danh { id, skill } -> op 77. Client khong tu tinh sat thuong.
const BAR_ID = "sv-chieu";

export const SvChieu = {
  // getWorld: () => World dang chay; hero: nhan vat; ten: (id) => ten chieu cua client (neu biet) | null
  mount(getWorld, hero, ten) {
    this.unmount();
    const list = (hero && hero.svSkills) || [];
    if (!list.length) return;
    const bar = document.createElement("div");
    bar.id = BAR_ID;
    bar.style.cssText = "position:fixed;left:50%;bottom:78px;transform:translateX(-50%);display:flex;gap:4px;z-index:40;font:11px/1.2 var(--font);pointer-events:auto";
    for (const s of list) {
      const b = document.createElement("button");
      const name = (ten && ten(s.id)) || "Võ công #" + s.id;
      b.textContent = name + " · " + s.lvl;
      b.title = "Võ công " + s.id + " (cấp " + s.lvl + ") — máy chủ tự quyết sát thương";
      b.style.cssText = "padding:3px 6px;background:rgba(20,16,8,.82);color:#f0d9a0;border:1px solid #8a6d2f;border-radius:3px;cursor:pointer";
      b.onclick = (e) => { e.stopPropagation(); this.dung(getWorld(), s.id); };
      b.onmousedown = (e) => e.stopPropagation();
      bar.appendChild(b);
    }
    document.body.appendChild(bar);
    this.bar = bar;
  },
  unmount() { const o = document.getElementById(BAR_ID); if (o) o.remove(); this.bar = null; },
  // muc tieu: quai may chu dang nham, khong thi quai may chu gan nhat (<= 400)
  muc(w) {
    if (!w) return null;
    const p = w.player, T = p.target;
    if (T && T.sv && T.alive) return T;
    let best = null, bd = 400;
    for (const m of w.mobs) if (m.sv && m.alive) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; best = m; } }
    return best;
  },
  dung(w, id) {
    const m = this.muc(w);
    if (!m) return false;
    if (window.__p1danh) window.__p1danh(m.id, id);
    return true;
  },
};
