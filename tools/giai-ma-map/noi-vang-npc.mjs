// Nối 3 NPC Tương Dương vào hệ trang bị vàng (route npc-vang): sửa hội thoại trong assets/data/npc-them.json.
// Chạy sau tools/giai-ma-map/sinh-npc-thanh.mjs (sinh lại sẽ ghi đè về bản "chưa mở"): node tools/giai-ma-map/noi-vang-npc.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const F = join(dirname(fileURLToPath(import.meta.url)), "../../assets/data/npc-them.json");
const them = JSON.parse(readFileSync(F, "utf8"));
const NOI = {
  "s1:npcvodanh": { npc: "vo-danh", text: ["Ta là Sứ Giả Vinh Dự. Ngươi là bậc anh hùng trọng nghĩa chốn võ lâm, có muốn dùng điểm Vinh Dự để đổi lấy các kỳ trân dị bảo này không?"], opt: "Xem hàng" },
  "s1:npcvosong": { npc: "vo-song", text: ["Ta nắm giữ bí quyết nâng cấp thần binh lợi khí hạng cao nhất võ lâm. Ngươi muốn gì?"], opt: "Nâng bậc trang bị (Vô Danh → Càn Khôn → Vô Song)" },
  "s1:npcphangiai": { npc: "truyen-thuyet", text: ["Ta là bậc thầy rèn đúc. Ngươi muốn dùng dịch vụ gì?", "Lưu ý: Hoàng Kim Môn Phái (hệ mới) chỉ rèn tại ta, dùng làm phôi nâng cấp Vô Danh."], opt: "Chế tạo Hoàng Kim Môn Phái / trang bị Vô Danh" },
};
for (const [k, v] of Object.entries(NOI)) {
  them.scripts[k] = { entry: "main", nodes: { main: { t: "say", text: v.text, opts: [[v.opt, `npcVang|${v.npc}`], ["Kết thúc", null]] } } };
}
// cụm 2: Thợ Rèn Huyền Tinh (route npc-huyen-tinh)
them.scripts["s1:npcghephuyentin"] = { entry: "main", nodes: { main: { t: "say", text: ["Ta ghép 2 viên Huyền Tinh cùng cấp thành 1 viên cấp cao hơn (cấp 10: 35%)."], opts: [["Ghép Huyền Tinh", "npcHuyenTinh"], ["Kết thúc", null]] } } };
them.scripts["s1:npc_tho_luyen_doxanh"] = { entry: "main", nodes: { main: { t: "say", text: ["Ta có thể giúp ngươi Tẩy Luyện Trang Bị Xanh, thay đổi các dòng thuộc tính và giữ tối đa 3 dòng bằng Đá Giữ Dòng."], opts: [["Tẩy Luyện Trang Bị Xanh", "npcTayLuyen"], ["Kết thúc", null]] } } };
them.scripts["s1:thorensieunhan"] = { entry: "main", nodes: { main: { t: "say", text: ["Ta có thể giúp đại hiệp chế tạo và nâng cấp các loại trang sức tuyệt đỉnh, và rã trang bị Hoàng Kim."], opts: [["Trang sức Vô Danh / Càn Khôn / Vô Song và phân tách", "npcKimHoang"], ["Kết thúc", null]] } } };
them.scripts["s1:npctinsu"] = { entry: "main", nodes: { main: { t: "say", text: ["Ta ghi công trạng của ngươi và đổi điểm Tín Sứ lấy vật phẩm quý."], opts: [["Công trạng / Đổi điểm Tín Sứ", "npcTinSu"], ["Kết thúc", null]] } } };
them.scripts["s1:chaoco"] = { entry: "main", nodes: { main: { t: "say", text: ["Cột cờ — nơi hành lễ Chào Cờ và Hạ Cờ mỗi ngày."], opts: [["Hành lễ / Năng Động", "npcCotCo"], ["Kết thúc", null]] } } };
them.scripts["s1:dialog_npc"] = { entry: "main", nodes: { main: { t: "say", text: ["Công Thành Quan: chọn chức năng."], opts: [["Mở Công Thành Quan", "npcCongThanh"], ["Kết thúc", null]] } } };
them.scripts["s1:npc_thang9"] = { entry: "main", nodes: { main: { t: "say", text: ["Sự kiện Quốc Khánh (tháng 9)."], opts: [["Xem sự kiện", "npcSuKien|thang9"], ["Kết thúc", null]] } } };
them.scripts["s1:npc_thang10"] = { entry: "main", nodes: { main: { t: "say", text: ["Sự kiện Trung Thu (tháng 10)."], opts: [["Xem sự kiện", "npcSuKien|thang10"], ["Kết thúc", null]] } } };
them.scripts["s1:npc_thang11"] = { entry: "main", nodes: { main: { t: "say", text: ["Sự kiện tháng 11 - Tôn vinh nhà giáo."], opts: [["Xem sự kiện", "npcSuKien|thang11"], ["Kết thúc", null]] } } };
them.scripts["s1:npc_thang12"] = { entry: "main", nodes: { main: { t: "say", text: ["Sự kiện Giáng Sinh (tháng 12)."], opts: [["Xem sự kiện", "npcSuKien|thang12"], ["Kết thúc", null]] } } };
them.scripts["s1:°ï»á½óòýèë"] = { entry: "main", nodes: { main: { t: "say", text: ["Bang hội — nơi quy tụ huynh đệ."], opts: [["Về bang hội", "npcBang"], ["Kết thúc", null]] } } };
writeFileSync(F, JSON.stringify(them), "utf8");
console.log("nối", Object.keys(NOI).length, "NPC vào hệ trang bị vàng");
