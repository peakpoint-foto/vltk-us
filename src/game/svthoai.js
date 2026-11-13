// Hộp thoại NPC lấy từ MÁY CHỦ (chế độ server): không dùng script NPC của client.
// Luồng đã kiểm bằng gói thật trên lab 3.3:
//   c2s 110 <B I I> (110, id NPC, mã ký)  -> KPlayer::DialogNpc
//   s2c  99  lời thoại (chuỗi ở offset 16, TCVN3 + thẻ <color>)  -> hiện trong khung này
//   s2c 100  danh sách đáp án của script                          -> hiện thành nút
//   c2s  95 <B I I> (95, chỉ số đáp án, 0)                        -> KPlayer::ProcessPlayerSelectFromUI
// Gateway đẩy sự kiện mới trong /api/nhip (trường "thoai") và nhận lệnh qua /api/hanh.
const BOX_ID = "sv-thoai";

const MAU = {
  yellow: "#f5d76e", red: "#e06c5a", green: "#7fd07f", blue: "#7fb8e6",
  white: "#f2f2f2", black: "#111", purple: "#c79ae6", orange: "#e6a15a",
};

function lamSach(s) {
  // <color=yellow>..<color> là thẻ của client PC; đổi sang span, chặn mọi HTML khác
  const escaped = String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return escaped
    .replace(/&lt;color=([a-z]+)&gt;/gi, (_, ten) => `<span style="color:${MAU[String(ten).toLowerCase()] || "#f2f2f2"}">`)
    .replace(/&lt;color&gt;/gi, "</span>");
}

const SvThoai = {
  hop: null,         // { id, text, dapAn: [] }
  dangGui: false,

  khung() {
    if (this.hop) return this.hop;
    const box = document.createElement("div");
    box.id = BOX_ID;
    box.style.cssText = [
      "position:fixed", "left:50%", "bottom:150px", "transform:translateX(-50%)",
      "width:min(520px,86vw)", "max-height:44vh", "overflow:auto",
      "background:rgba(18,14,8,.94)", "border:2px solid #8a6d2f", "border-radius:6px",
      "box-shadow:0 6px 22px rgba(0,0,0,.6)", "color:#f0e2c0",
      "font:13px/1.45 var(--font)", "padding:10px 12px 8px", "z-index:60",
      "display:none", "pointer-events:auto",
    ].join(";");
    box.addEventListener("mousedown", (e) => e.stopPropagation());
    box.addEventListener("click", (e) => e.stopPropagation());
    document.body.appendChild(box);
    this.hop = { id: 0, text: "", dapAn: [], box };
    return this.hop;
  },

  ve() {
    const st = this.khung();
    const { box } = st;
    if (!st.text && !st.dapAn.length) { box.style.display = "none"; return; }
    box.style.display = "block";
    const dapAn = st.dapAn.map((t, i) =>
      `<button data-i="${i}" style="display:block;width:100%;margin:3px 0;padding:5px 8px;text-align:left;` +
      `background:rgba(48,38,18,.95);color:#f5d76e;border:1px solid #8a6d2f;border-radius:4px;cursor:pointer">` +
      `${i + 1}. ${lamSach(t)}</button>`).join("");
    box.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">` +
      `<span style="color:#c9a75a;font-size:11px;letter-spacing:.06em">ĐỐI THOẠI (máy chủ)</span>` +
      `<button id="sv-thoai-dong" style="background:none;border:1px solid #6f5a2a;color:#c9a75a;border-radius:3px;cursor:pointer;padding:0 6px">✕</button>` +
      `</div><div style="margin-bottom:6px">${lamSach(st.text)}</div>${dapAn}`;
    box.querySelector("#sv-thoai-dong").onclick = () => this.dong();
    for (const b of box.querySelectorAll("button[data-i]")) {
      b.onclick = () => this.traLoi(Number(b.dataset.i));
    }
  },

  // sự kiện từ /api/nhip
  nhan(ds) {
    if (!Array.isArray(ds)) return;
    for (const ev of ds) {
      if (!ev || !ev.loai) continue;
      if (ev.loai === "noi") {
        this.hop = this.hop || null;
        const st = this.khung();
        st.id = ev.id || 0;
        st.text = ev.text || "";
        st.dapAn = [];           // lời thoại mới thì bỏ đáp án của lượt trước
      } else if (ev.loai === "dapAn") {
        const st = this.khung();
        st.dapAn = (ev.texts || []).slice(0, 8);
      }
    }
    this.ve();
  },

  dong() {
    const st = this.khung();
    st.text = "";
    st.dapAn = [];
    st.box.style.display = "none";
  },

  async traLoi(i) {
    if (this.dangGui) return;
    this.dangGui = true;
    try {
      await fetch("api/hanh", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viec: "traloi", i }),
      });
      const st = this.khung();
      st.dapAn = [];           // chọn xong: ẩn nút, chờ lời thoại tiếp theo của máy chủ
      this.ve();
    } finally {
      this.dangGui = false;
    }
  },
};

// Không sửa main.js: bắt lấy phản hồi /api/nhip ngay trên đường fetch của client.
const fetchGoc = window.fetch.bind(window);
window.fetch = async function (...args) {
  const res = await fetchGoc(...args);
  try {
    const url = typeof args[0] === "string" ? args[0] : (args[0] && args[0].url) || "";
    if (url.includes("api/nhip")) res.clone().json().then((j) => SvThoai.nhan(j && j.thoai)).catch(() => {});
  } catch (_) { /* không được làm hỏng nhịp của client */ }
  return res;
};

window.__p1thoai = SvThoai;
