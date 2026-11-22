// Phiên chơi phía client: mỗi lần rời game (stopGame) tăng số phiên; loadZone cầm số lúc bắt đầu
// và dừng nếu số đã đổi — tránh việc tải bãi đang dở dựng lại `world` / mở lại WS sau khi đã thoát.
export function taoPhienGame() {
  let so = 0;
  return {
    so: () => so,
    moi: () => ++so,
    con: (moc) => moc === so,
  };
}
