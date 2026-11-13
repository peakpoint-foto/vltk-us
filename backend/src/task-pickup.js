// server1/script/item/collectmeat.lua PickUp: tăng task1065 đúng1 lần,
// return0 để tiêu vật phẩm. Chỉ gọi sau khi máy chủ xác nhận món trên đất.
export function pickTaskItem(hero, item) {
  if (item.k !== "ms:392") return false;
  const tasks = hero.taskPc || (hero.taskPc = {});
  tasks[1065] = Math.max(0, Math.trunc(Number(tasks[1065]) || 0)) + 1;
  return true;
}
