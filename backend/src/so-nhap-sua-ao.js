// repairitem.lua get_repair_price chất lượng0; chỉ áo Sơ nhập đã xác minh
// bằng corpus ELF. Chưa mở hao mòn/sửa mọi loại đồ bằng công thức phỏng đoán.
import DATA from "./so-nhap-trang-bi.json";
export function thongTinSuaAo(it) {
  if (!it || !["armor:1", "armor:91"].includes(it.k)) return null;
  const pc = it.pcReward, def = DATA.items[it.k];
  if (!pc || pc.version !== 4 || pc.luck !== 255 || !Array.isArray(pc.levels) || pc.levels.length !== 1 || pc.levels[0] !== 7) return null;
  // Cả2áo có durability_v(type31) cố định, không cần gieo lại base.
  const durability = def.base.find(([type]) => type === 31);
  if (!durability || durability[1] !== durability[2]) return null;
  const max = durability[1], current = it.ben;
  if (!Number.isInteger(current) || current < 0 || current >= max || it.benMax != null && it.benMax !== max) return null;
  const { priceScale, magicScale } = DATA.repair;
  // Lua thực hiện phép chia số thực; engine chuyển kết quả về int ở cuối.
  const price = Math.trunc(def.price * priceScale / 100 * (max - current) / max * (magicScale + pc.levels[0]) / magicScale);
  if (!Number.isSafeInteger(price) || price < 0) return null;
  return { price, max, current };
}
