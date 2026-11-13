# Chi tiết mảng 2 — Kỹ năng và môn phái

Sinh bởi `tools/chuan-hoa/ky-nang.mjs` ngày 2026-11-11. So **100%** 301 chiêu của `assets/web/skill/skills.json` với `settings\skills.txt` (cột tĩnh) và dữ liệu theo cấp chạy thẳng `LvlSetScript` của máy chủ (`GetSkillLevelData`, trình Lua `lua.mjs`), cấp 1 → MaxLevel+1.

## 1. Chiêu

| Thuộc tính | Khớp | Tổng | Tỉ lệ |
|---|---|---|---|
| có trong skills.txt | 301 | 301 | 100.0% |
| tên | 289 | 301 | 96.0% |
| ReqLevel | 301 | 301 | 100.0% |
| MaxLevel | 301 | 301 | 100.0% |
| Series | 301 | 301 | 100.0% |
| SkillStyle | 301 | 301 | 100.0% |
| Attrib | 301 | 301 | 100.0% |
| EqtLimit | 301 | 301 | 100.0% |
| HorseLimit | 301 | 301 | 100.0% |
| IsMelee | 301 | 301 | 100.0% |
| IsPhysical | 301 | 301 | 100.0% |
| IsAura | 301 | 301 | 100.0% |
| AttackRadius | 301 | 301 | 100.0% |
| WaitTime | 301 | 301 | 100.0% |
| ChildSkillNum | 301 | 301 | 100.0% |
| BaseSkill | 301 | 301 | 100.0% |
| IsExpSkill | 301 | 301 | 100.0% |
| SkillCostType/CostValue | 301 | 301 | 100.0% |
| dữ liệu theo cấp | 1954 | 1958 | 99.8% |
| ChildSkillId (chiêu con) | 28 | 28 | 100.0% |

Mọi LvlSetScript chạy được.

| Mã | Tên PC | Lệch |
|---|---|---|
| 203 | Vô Hình Độc (Debuff) | tên web "Vô Hình Độc" |
| 712 | Bế Nguyệt Phất Trần | skill_appendskill: cấp 1: PC 86,1,0 / web 332,1,0 |
| 712 | Bế Nguyệt Phất Trần | skill_appendskill: cấp 1: PC 89,1,0 / web 332,1,0 |
| 712 | Bế Nguyệt Phất Trần | skill_appendskill: cấp 1: PC 92,1,0 / web 332,1,0 |
| 712 | Bế Nguyệt Phất Trần | skill_appendskill: cấp 1: PC 282,1,0 / web 332,1,0 |
| 1084 | ºÀéÛếảìểà¯ | tên web "豪雄斩子弹" |
| 1085 | ÍũÚéạộềằìểà¯ | tên web "万谛归一子弹" |
| 1086 | ºÀéÛếảẫÂ¿ê | tên web "豪雄斩散开" |
| 1087 | ìíºỏ°ậằÄẫậºƯ | tên web "纵横八荒伤害" |
| 1088 | °ễÍừửẫẵðẫậºƯ | tên web "霸王錾金伤害" |
| 1091 | Áữãỗằỉẹâ±ựệự | tên web "流风回雪冰柱" |
| 1094 | éẻẽỳạầÁÂẫậºƯ | tên web "形销骨立伤害" |
| 1096 | éẻẽỳạầÁÂẫậºƯ2 | tên web "形销骨立伤害2" |
| 1101 | ấ±³ậÁựÁỳáẵấụ | tên web "时乘六龙附属" |
| 1102 | ằăìễặđÁóáẵấụ | tên web "花自飘零附属" |
| 1201 | ẻÔÍểằÔãă | tên web "Vi Đà Hộ Pháp" |

## 2. Mốc chiêu của 10 phái (`faction_def.lua` tbSkillID so `skills.json factions[].tiers + books`)



| Phái | Khoá | Số mục | Khớp | Tỉ lệ | Lệch | Chiêu PC không có trong char.json skills |
|---|---|---|---|---|---|---|
| 0 | shaolin | 21 | 21 | 100.0% |  |  |
| 1 | tianwang | 24 | 24 | 100.0% |  |  |
| 2 | tangmen | 24 | 24 | 100.0% |  |  |
| 3 | wudu | 24 | 24 | 100.0% |  |  |
| 4 | emei | 22 | 22 | 100.0% |  |  |
| 5 | cuiyan | 18 | 18 | 100.0% |  |  |
| 6 | gaibang | 18 | 18 | 100.0% |  |  |
| 7 | tianren | 21 | 21 | 100.0% |  |  |
| 8 | wudang | 18 | 18 | 100.0% |  |  |
| 9 | kunlun | 25 | 25 | 100.0% |  |  |
