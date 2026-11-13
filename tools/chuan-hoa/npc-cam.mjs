// Bổ sung hội thoại cho 5 NPC "câm" (bấm vào không mở gì) vào assets/data/npcdialog.json.
// Nguồn lời: script máy chủ PC —
//   script\global\路人_武林盟传人.lua        (Võ Lâm Truyền Nhân, Biện Kinh)
//   script\battles\battlejoin.lua            (Mộ Binh Quan: số lần tham gia, cấp tối thiểu 40)
//   script\global\特殊用地\宋金报名点\npc\jin_shop.lua / song_shop.lua  (Quân Nhu Quan: đổi chiến tích)
// Bốn NPC Tống Kim chỉ nói (client chưa có hành động đăng ký/đổi điểm qua hội thoại — bảng Tống Kim
// và cửa hàng quân nhu 98 do main.js lo), nên node ở đây là "say" + lựa chọn đóng.
//
//   node tools/chuan-hoa/npc-cam.mjs --sinh      ghi vào npcdialog.json (chỉ thêm, không sửa mục có sẵn)
//   node tools/chuan-hoa/npc-cam.mjs             chỉ kiểm tra đã có chưa
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const DS = {
  "\\script\\global\\路人_武林盟传人.lua": {
    entry: "main",
    nodes: {
      main: {
        t: "say",
        text: ["Võ Lâm Truyền Nhân: Thời thế loạn lạc, chư vị nên giữ đạo chính phái, tạo phúc cho chúng sinh. Có như vậy mới mong trở thành một đại hiệp được mọi người kính trọng."],
        opts: [["Ta muốn hỏi về phúc duyên", "phuc"], ["Kết thúc", null]],
      },
      phuc: {
        t: "say",
        text: ["Võ Lâm Truyền Nhân: Phúc duyên tích lũy theo thời gian online và hoạt động trong ngày, dùng để đổi vật phẩm ở Thần bí Thương Nhân."],
        opts: [["Kết thúc", null]],
      },
    },
  },
  "\\script\\global\\特殊用地\\宋金报名点\\npc\\jin_signup.lua": {
    entry: "main",
    nodes: {
      main: {
        t: "say",
        text: ["Mộ Binh Quan: Đội quân của ta vẫn chưa xuất phát! Hãy tạm nghỉ ngơi đợi tin nhắn triệu tập."],
        opts: [["Chiến trường cần cấp bao nhiêu?", "cap"], ["Kết thúc", null]],
      },
      cap: {
        t: "say",
        text: ["Mộ Binh Quan: Chiến trường chỉ dành cho người từ cấp 40 trở lên, người chưa đủ điều kiện hãy cố gắng tập luyện thêm!"],
        opts: [["Kết thúc", null]],
      },
    },
  },
  "\\script\\global\\特殊用地\\宋金报名点\\npc\\song_signup.lua": {
    entry: "main",
    nodes: {
      main: {
        t: "say",
        text: ["Mộ Binh Quan: Đội quân của ta vẫn chưa xuất phát! Hãy tạm nghỉ ngơi đợi tin nhắn triệu tập."],
        opts: [["Chiến trường cần cấp bao nhiêu?", "cap"], ["Kết thúc", null]],
      },
      cap: {
        t: "say",
        text: ["Mộ Binh Quan: Chiến trường chỉ dành cho người từ cấp 40 trở lên, người chưa đủ điều kiện hãy cố gắng tập luyện thêm!"],
        opts: [["Kết thúc", null]],
      },
    },
  },
  "\\script\\global\\特殊用地\\宋金报名点\\npc\\jin_shop.lua": {
    entry: "main",
    nodes: {
      main: {
        t: "say",
        text: ["Quân Nhu Quan: Tiêu diệt càng nhiều địch, chiến tích càng nhiều — hãy dùng điểm Tống Kim tại đây để đổi lấy đạo cụ và kinh nghiệm."],
        opts: [["Kết thúc", null]],
      },
    },
  },
  "\\script\\global\\特殊用地\\宋金报名点\\npc\\song_shop.lua": {
    entry: "main",
    nodes: {
      main: {
        t: "say",
        text: ["Quân Nhu Quan: Tiêu diệt càng nhiều địch, chiến tích càng nhiều — hãy dùng điểm Tống Kim tại đây để đổi lấy đạo cụ và kinh nghiệm."],
        opts: [["Kết thúc", null]],
      },
    },
  },
};

const D = docJson("assets/data/npcdialog.json");
const thieu = Object.keys(DS).filter((p) => !D.scripts[p]);
console.log(`[npc-cam] ${Object.keys(DS).length} NPC, thiếu ${thieu.length}: ${thieu.map((p) => p.split("\\").pop()).join(", ") || "không"}`);

if (CO.sinh && thieu.length) {
  for (const p of thieu) D.scripts[p] = DS[p];
  D._npcCam = { ngay: NGAY, ds: thieu, nguon: "script PC: 路人_武林盟传人.lua, battlejoin.lua, jin/song_shop.lua" };
  const f = path.join(WEB, "assets/data/npcdialog.json");
  if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
  fs.writeFileSync(f, JSON.stringify(D));
  console.log(`[npc-cam] --sinh: đã thêm ${thieu.length} hội thoại vào npcdialog.json; bản cũ: npcdialog.json.bak_chuanhoa`);
} else if (CO.sinh) {
  console.log("[npc-cam] --sinh: không có gì để thêm");
}
