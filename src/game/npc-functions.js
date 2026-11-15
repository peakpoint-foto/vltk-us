// Visibility follows implemented actions, not the mere presence of dialogue.
const FUNCTIONS=new Set(['WayPointFun','StationFun','TownPortalFun','TkBaoDanh','GotoClearSkillMap','BanDoSatThu','KhuLuyenCong','tboss','zboss','yboss','education_collectmeat','education_wushi','soNhapLongNgu','soNhapBank','soNhapCitySmith','thuongCap','phucDuyenShop','npcKimHoang','npcTayLuyen','npcHuyenTinh','npcTinSu','npcBang','npcCongThanh','npcCotCo','NhapMaKichHoat','HuyVatPham','buy_addibox','tienTrang','choTroi']);
function implemented(id){return typeof id==='string'&&(FUNCTIONS.has(id)||/^(npcHang\||npcHangAct\||npcSuKien\|thang11$|npcVang\||soNhapGuide:|MoPassRuong(:|$)|KhuLuyenCong:\d+$|BanBai:\d+$|TkBd[01]$)/.test(id));}
export function npcFunction(n,dialogs,zone){
 if(n.viec==='ruong')return 'storage';
 if(n.tkHau||n.tk||n.ph||n.sap)return 'activity';
 if(n.pld||n.sat||n.pq||n.vd||n.rtb||n.mc||n.tay)return 'activity';
 if(dialogs?.npcs?.[n.dlg||n.key])return 'faction';
 const script=n.script||'';
 if(/seasonnpc\.lua$/i.test(script))return 'da-tau';
 if(/[\\/](song|jin)_(signup|shop)\.lua$/.test(script))return 'activity';
 if(n.name==='Vệ binh Thành môn'&&zone===37)return 'activity';
 if(['s1:passerby_liunanyun','s1:passerby_aoyunzong','s1:passerby_tuoba'].includes(script))return 'quest';
 if((zone===176&&script==='s1:thai-cong-cong')||(zone===100&&script==='s1:van-nhi')||(zone===162&&script==='s1:mochou')||(zone===37&&script.endsWith('汴京_路人11傅南冰对话.lua'))||script.endsWith('路人_武林盟传人.lua'))return 'quest';
 if((zone===80&&script==='s1:duong-chau-pharmacy')||(zone===162&&script==='s1:dai-ly-pharmacy'))return 'shop';
 const graph=dialogs?.scripts?.[script];if(!graph)return null;
 const seen=new Set();
 function visit(id){
  if(!id||seen.has(id))return null;seen.add(id);
  if(implemented(id))return 'function';
  return node(graph.nodes?.[id]);
 }
 function node(n){
  if(!n)return null;
  if((n.acts||[]).some(a=>a[0]==='Sale'&&Number.isInteger(a[1])&&a[1]>0))return 'shop';
  for(const alt of n.alts||[]){const reason=node(alt);if(reason)return reason;}
  for(const[,id]of n.opts||[]){const reason=visit(id);if(reason)return reason;}
  return visit(n.next);
 }
 return visit(graph.entry);
}
export const filterFunctionalNpcs=(rows,dialogs,zone)=>rows.filter(n=>npcFunction(n,dialogs,zone)!==null);
