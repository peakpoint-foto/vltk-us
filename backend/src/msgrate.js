// G6: giới hạn số tin WebSocket mỗi kết nối (mỗi giây) — chống bot spam làm tăng hoá đơn DO.
// Cửa sổ 1 giây; vượt ngưỡng thì phòng đóng kết nối (mã 1008).
export const MSG_TOI_DA = 20;   // tin/giây/kết nối (client thật gửi ~10 tin/giây khi chơi)

export function quaNhanh(sock, now = Date.now()) {
  if (!sock || typeof sock !== "object") return false;
  if (!sock.msgT || now - sock.msgT >= 1000) { sock.msgT = now; sock.msgN = 0; }
  sock.msgN = (Number(sock.msgN) || 0) + 1;
  return sock.msgN > MSG_TOI_DA;
}
