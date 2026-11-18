// Bố cục giao dịch trên điện thoại (V5, màn dọc) — windows.js _gdXep dùng: khung 428 × 376 đổi thành 428 × 480, ba lưới ô đổi thành
// danh sách hàng cao GD_HANG (ảnh + tên), cuộn được; 5 nút và ô tiền cũng rộng / cao GD_HANG. Cửa sổ bị dienthoai.js _xepCuaSo co lại
// (390 × 844, CO_MD 0,8 -> hệ số ≥ 0,89) nên 50 điểm còn ≥ 44 điểm CSS — vùng chạm đủ theo UI-1.
// Hàm thuần (không DOM) để test: hàng của danh sách -> ô của lưới máy chủ, ô trống đầu tiên cho món chiếm nhiều ô.
export const GD_HANG = 54;

export const GD_XEP = {
  Main: [0, 0, 428, 480],
  OtherName: [10, 34, 200, 14],
  OtherMoney: [216, 34, 202, 14],
  InfoText: [8, 52, 412, 18],
  OtherItemsBox: [8, 74, 224, 130],
  SelfItemsBox: [8, 212, 224, 130],
  TakewithItemsBox: [240, 74, 180, 268],
  ReduceMoney: [8, 346, 54, 54],
  AddMoney: [228, 346, 54, 54],
  SelfMoney: [62, 346, 166, 54],
  TakewithMoney: [286, 364, 134, 14],
  OkBtn: [7, 404, 137, 54],
  TradeBtn: [148, 404, 132, 54],
  CancelBtn: [284, 404, 134, 54],
};

export const hangCua = (y, scrollTop = 0, h = GD_HANG) => Math.max(0, Math.floor((y + scrollTop) / h));

export const oTrong = (ds, co, hUnits, vUnits) => {
  const [cw, ch] = co;
  for (let i = 0; i < hUnits * vUnits; i++) {
    const x = i % hUnits, y = (i / hUnits) | 0;
    if (x + cw > hUnits || y + ch > vUnits) continue;
    const de = ds.filter((o) => !(x + cw <= o.x || o.x + o.c[0] <= x || y + ch <= o.y || o.y + o.c[1] <= y));
    if (!de.length) return { x, y };
  }
  return null;
};
