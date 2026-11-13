set pagination off
set confirm off
start
call g_SetRootPath("/home/jxser/server1")
set $gen=(KItemGenerator*)malloc(sizeof(KItemGenerator))
call ((void(*)(KItemGenerator*))0x80718d0)($gen)
set $ok=$gen->Init(4)
set $item=(KItem*)malloc(sizeof(KItem))
call ((void(*)(KItem*))0x806f360)($item)
set Npc=(KNpc*)calloc(2,sizeof(KNpc))
set {int}((char*)&Npc[1]+4)=1
set $level=1
while $level <= 5
 set $ok=$gen->Gen_Item($item,1,0,4,0,0,$level,0,0,1)
 printf "DETOXITEM %d %d %d %d %d %d\n",$level,$ok,$item->m_aryBaseAttrib[0].nAttribType,$item->m_aryBaseAttrib[0].nValue[0],$item->m_aryBaseAttrib[0].nValue[1],$item->m_aryBaseAttrib[0].nValue[2]
 set $damage=0
 while $damage <= 1600
  set {int}((char*)&Npc[1]+0x1b0)=$damage
  set {int}((char*)&Npc[1]+0x1b8)=300
  call $item->ApplyBaseAndMagicAttribToNPC(&Npc[1],3)
  printf "DETOX %d %d %d %d\n",$level,$damage,*(int*)((char*)&Npc[1]+0x1b0),*(int*)((char*)&Npc[1]+0x1b8)
  set $damage=$damage+50
 end
 set $level=$level+1
end
quit
