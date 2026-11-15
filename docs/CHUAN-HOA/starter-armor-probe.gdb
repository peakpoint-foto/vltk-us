set pagination off
set confirm off
start
call g_SetRootPath("/home/jxser/server1")
set $gen = (KItemGenerator*)malloc(sizeof(KItemGenerator))
call ((void(*)(KItemGenerator*))0x80718d0)($gen)
set $ok = $gen->Init(4)
set $item = (KItem*)malloc(sizeof(KItem))
call ((void(*)(KItem*))0x806f360)($item)
set $levels = (int*)malloc(24)
set {int[6]}$levels = {7,0,0,0,0,0}
set $sex = 0
while $sex < 2
 set $part = 0
 if $sex == 1
  set $part = 9
 end
 set $series = 0
 while $series < 5
  set $seed = 1
  while $seed <= 32
   call g_RandomSeed($seed)
   set $ok = $gen->Gen_Equipment(2,$part,$series,1,$levels,255,$item,1)
   printf "ARMOR %d %d %d %d %d %d %d %d %d %d %d\n", $sex, $series, $seed, $ok, $item->m_aryMagicAttrib[0].nAttribType, $item->m_aryMagicAttrib[0].nValue[0], $item->m_aryMagicAttrib[0].nValue[1], $item->m_aryMagicAttrib[0].nValue[2], $item->m_CommonAttrib.nDetailType, $item->m_CommonAttrib.nParticularType, $item->m_CommonAttrib.nLevel
   set $price = $item->GetPrice()
   set $sum = $item->GetTotalMagicLevel()
   set $orgmax = $item->GetOrgMaxDurability()
   printf "ARMORMETA %d %d %d %d %d %d %d\n", $sex, $series, $seed, $price, $sum, $orgmax, *(int*)((char*)$item+0x21c)
   set $seed = $seed + 1
  end
  set $series = $series + 1
 end
 set $sex = $sex + 1
end
quit
