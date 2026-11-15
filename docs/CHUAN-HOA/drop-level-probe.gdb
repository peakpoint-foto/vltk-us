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
# Return the computed item level immediately after the native1..10 clamp.
# Patch only this isolated inferior; never attach to the running server.
set {unsigned short}0x8094e8c = 0xf889
set {unsigned char}0x8094e8e = 0xe9
set {int}0x8094e8f = 0x8094c61 - (0x8094e8e + 5)
set $mode = 0
while $mode < 2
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
   printf "DROPLV %d %d %d %d\n", $mode, $mob, $seed, $result
   set $seed = $seed + 1
  end
  set $mob = $mob + 1
 end
 set $mode = $mode + 1
end
quit
