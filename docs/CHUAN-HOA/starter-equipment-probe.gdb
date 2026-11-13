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
set $type = 0
while $type < 3
 set $detail = 4
 set $part = 0
 set $luck = 60
 set {int[6]}$levels = {2,2,0,0,0,0}
 if $type == 0
  set $detail = 0
  set $luck = 50
  set {int[6]}$levels = {1,2,0,0,0,0}
 end
 if $type == 2
  set $part = 1
 end
 set $series = 0
 while $series < 5
  set $seed = 1
  while $seed <= 16
   call g_RandomSeed($seed)
   set $ok = $gen->Gen_Equipment($detail,$part,$series,1,$levels,$luck,$item,1)
   printf "REF %d %d %d %d %d %d %d %d %d %d %d %d %d %d %d\n", $type, $series, $seed, $ok, $item->m_aryMagicAttrib[0].nAttribType, $item->m_aryMagicAttrib[0].nValue[0], $item->m_aryMagicAttrib[0].nValue[1], $item->m_aryMagicAttrib[0].nValue[2], $item->m_aryMagicAttrib[1].nAttribType, $item->m_aryMagicAttrib[1].nValue[0], $item->m_aryMagicAttrib[1].nValue[1], $item->m_aryMagicAttrib[1].nValue[2], $item->m_CommonAttrib.nDetailType, $item->m_CommonAttrib.nParticularType, $item->m_CommonAttrib.nLevel
   set $seed = $seed + 1
  end
  set $series = $series + 1
 end
 set $type = $type + 1
end
quit
