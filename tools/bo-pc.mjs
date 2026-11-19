// Các test cần dữ liệu máy chủ PC (`../server clone/server1`) — không có trong git.
// CI chỉ chạy core suite; release gate phải chạy thêm 35 test này trên máy có dữ liệu.
export const PC_TESTS = [
  "private-spawn-source", "qc-native-elites", "native-boss-spawns", "city-storage", "horse-vendors",
  "legacy-city-services", "city-service-sprites", "three-city-services", "lam-an-services", "chu-tien-services",
  "tieu-ky-nhi", "van-nhi", "van-nhi-api", "cua-hang-thanh", "duoc-diem-nhiem-vu", "cua-hang-mua",
  "cua-hang-nguon", "so-nhap-skill", "so-nhap-sua-ao", "npc-luck", "so-nhap-thu", "long-khi",
  "long-khi-dai-ly", "dai-ly", "duong-chau", "long-khi-quai", "quai-sinh-nguon", "quai-chung-he",
  "quai-chung-cap", "map-cap-nguon", "nhapphai", "so-nhap-thanh", "drop-cap-do", "trang-bi-native",
  "drop-catalog",
];
