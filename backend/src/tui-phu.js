// Vật phẩm hỗ trợ tân thủ: Tân Thủ Đan (túi hồi, ms:5131) và Thần Hành Phù (ms:1266).
// Gốc server1: script/item/tanthudan.lua; script/item/ib/shenxingfu.lua.
import TK from './tong-kim.json';
import PH from './phong-hoa.json';
import {activityZone} from './activity-exit.js';

export const TUI_HOI={k:'ms:5131',capDuoi:60,moiGiay:30};
export const THAN_HANH={k:'ms:1266',capToiThieu:5};
// Mang trong hành trang + cấp < 60: hồi 30 sinh lực và 30 nội lực mỗi giây, không tiêu hao.
export const tuiHoiMoiGiay=hero=>{
  const lvl=Number(hero?.lvl)||1;
  return lvl<TUI_HOI.capDuoi&&Array.isArray(hero?.bag)&&hero.bag.some(b=>b&&b.k===TUI_HOI.k&&Number(b.n)>0)?TUI_HOI.moiGiay:0;
};
// Bản đồ cấm của shenxingfu.lua (mã bản đồ = mã bãi của web) + các hoạt động web có sổ riêng.
const CAM_DAI=[[375,386],[416,511],[213,223],[387,395]],CAM_LE=new Set([44,197,208,209,210,211,212,336,341,342,175,337,338,339]);
export const banDoCamThanHanh=z=>CAM_LE.has(z)||CAM_DAI.some(([a,b])=>z>=a&&z<=b)||z===TK.bai||z===PH.bai||activityZone(z);
export function thanHanhCam(hero,z){
  if((Number(hero?.lvl)||1)<THAN_HANH.capToiThieu)return 'Cần đạt cấp 5 trở lên mới dùng được Thần Hành Phù';
  if(banDoCamThanHanh(z))return 'Bản đồ hiện tại thuộc khu vực đặc thù, không thể sử dụng Thần Hành Phù';
  return null;
}
