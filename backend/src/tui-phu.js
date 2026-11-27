// Vật phẩm hỗ trợ tân thủ: Tân Thủ Đan (túi hồi, ms:5131) và Thần Hành Phù (ms:1266).
// Gốc server1: script/item/tanthudan.lua; script/item/ib/shenxingfu.lua.
import TK from './tong-kim.json';
import PH from './phong-hoa.json';
import {activityZone} from './activity-exit.js';
import {khuCam} from './than-hanh.js';

export const TUI_HOI={k:'ms:5131',capDuoi:60,moiGiay:30};
export const THAN_HANH={k:'ms:1266',capToiThieu:5};
// Mang trong hành trang + cấp < 60: hồi 30 sinh lực và 30 nội lực mỗi giây, không tiêu hao.
export const tuiHoiMoiGiay=hero=>{
  const lvl=Number(hero?.lvl)||1;
  return lvl<TUI_HOI.capDuoi&&Array.isArray(hero?.bag)&&hero.bag.some(b=>b&&b.k===TUI_HOI.k&&Number(b.n)>0)?TUI_HOI.moiGiay:0;
};
// Bản đồ cấm của shenxingfu.lua + các hoạt động web có sổ riêng. Danh sách bản đồ cấm CHỈ có một nguồn: `khuCam` của than-hanh.js
// (đường đi lại /api/travel và menu dùng chung). Trước 27/11/2026 đây là bản sao riêng còn cấm 341/342 dù chủ dự án đã mở hai bãi đó (17/11): GO-C3.
export const banDoCamThanHanh=z=>khuCam(z)||z===TK.bai||z===PH.bai||activityZone(z);
export function thanHanhCam(hero,z){
  if((Number(hero?.lvl)||1)<THAN_HANH.capToiThieu)return 'Cần đạt cấp 5 trở lên mới dùng được Thần Hành Phù';
  if(banDoCamThanHanh(z))return 'Bản đồ hiện tại thuộc khu vực đặc thù, không thể sử dụng Thần Hành Phù';
  return null;
}
