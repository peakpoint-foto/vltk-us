set pagination off
set confirm off
start
call g_SetRootPath("/home/jxser/server1")
set $gen = (KItemGenerator*)malloc(sizeof(KItemGenerator))
call ((void(*)(KItemGenerator*))0x80718d0)($gen)
set $ok = $gen->Init(4)
set $item = (KItem*)malloc(sizeof(KItem))
call ((void(*)(KItem*))0x806f360)($item)
set $ok = $gen->Gen_Item($item,6,0,1,159,0,1,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 656 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),5000
set $ok = $gen->Gen_Item($item,1,0,0,0,0,1,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 1 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),50
set $ok = $gen->Gen_Item($item,1,0,0,0,0,2,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 2 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),100
set $ok = $gen->Gen_Item($item,1,0,0,0,0,3,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 3 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),250
set $ok = $gen->Gen_Item($item,1,0,0,0,0,4,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 4 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),500
set $ok = $gen->Gen_Item($item,1,0,0,0,0,5,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 5 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),2000
set $ok = $gen->Gen_Item($item,1,0,1,0,0,1,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 6 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),50
set $ok = $gen->Gen_Item($item,1,0,1,0,0,2,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 7 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),100
set $ok = $gen->Gen_Item($item,1,0,1,0,0,3,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 8 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),250
set $ok = $gen->Gen_Item($item,1,0,1,0,0,4,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 9 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),500
set $ok = $gen->Gen_Item($item,1,0,1,0,0,5,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 10 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),2000
set $ok = $gen->Gen_Item($item,1,0,2,0,0,1,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 11 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),80
set $ok = $gen->Gen_Item($item,1,0,2,0,0,2,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 12 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),150
set $ok = $gen->Gen_Item($item,1,0,2,0,0,3,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 13 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),375
set $ok = $gen->Gen_Item($item,1,0,2,0,0,4,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 14 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),750
set $ok = $gen->Gen_Item($item,1,0,2,0,0,5,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 15 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),3000
set $ok = $gen->Gen_Item($item,1,0,4,0,0,1,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 21 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),10
set $ok = $gen->Gen_Item($item,1,0,4,0,0,2,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 22 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),20
set $ok = $gen->Gen_Item($item,1,0,4,0,0,3,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 23 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),50
set $ok = $gen->Gen_Item($item,1,0,4,0,0,4,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 24 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),100
set $ok = $gen->Gen_Item($item,1,0,4,0,0,5,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 25 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),200
set $ok = $gen->Gen_Item($item,1,0,8,0,0,1,0,0,1)
set $value = $item->GetPrice()
printf "SHOP99 2108 %d %d %d %d %d %d\n", $ok,$value,$item->m_CommonAttrib.nPrice,$item->m_nBindState,*(unsigned char*)((char*)$item+0x26f),1
quit
