set pagination off
set confirm off
start
set $rate = (KItemDropRate*)calloc(1,sizeof(KItemDropRate))
set $rate->nCount = 1
set $rate->nMaxRandRate = 1
set $rate->nMinItemLevelScale = 20
set $rate->nMaxItemLevelScale = 10
set $rate->nMinItemLevel = 1
set $rate->nMaxItemLevel = 10
set $rate->pItemParam = (KItemDropRate::KItemParam*)calloc(1,sizeof(KItemDropRate::KItemParam))
set $rate->pItemParam->nRate = 1
set $rate->pItemParam->nMinItemLevel = -1
set $rate->pItemParam->nMaxItemLevel = -1
set $rate->pItemParam->nSeries = -1
set $rate->pItemParam->nEnchasableRate = -1
set $rate->pItemParam->nMinSocket = -1
set $rate->pItemParam->nMaxSocket = -1
# Isolated inferior: encode slots3/4/5 as decimal digits, then return.
set {unsigned char}0x8094f39 = 139
set {unsigned char}0x8094f3a = 69
set {unsigned char}0x8094f3b = 240
set {unsigned char}0x8094f3c = 107
set {unsigned char}0x8094f3d = 192
set {unsigned char}0x8094f3e = 100
set {unsigned char}0x8094f3f = 139
set {unsigned char}0x8094f40 = 85
set {unsigned char}0x8094f41 = 236
set {unsigned char}0x8094f42 = 107
set {unsigned char}0x8094f43 = 210
set {unsigned char}0x8094f44 = 10
set {unsigned char}0x8094f45 = 1
set {unsigned char}0x8094f46 = 208
set {unsigned char}0x8094f47 = 3
set {unsigned char}0x8094f48 = 69
set {unsigned char}0x8094f49 = 232
set {unsigned char}0x8094f4a = 233
set {int}0x8094f4b = -750
set $mode = 0
while $mode < 1
 if $mode == 1
  set $rate->pItemParam->nMinItemLevel = 3
  set $rate->pItemParam->nMaxItemLevel = 8
 end
 set $mob = 1
 while $mob <= 150
  set $seed = 1
  while $seed <= 8
   call g_RandomSeed($seed)
   set $result = gGenRandomItem(0,$rate,$mob,1,2)
   printf "DROPMAG %d %d %d %d\n", $mode, $mob, $seed, $result
   set $seed = $seed + 1
  end
  set $mob = $mob + 1
 end
 set $mode = $mode + 1
end
quit
