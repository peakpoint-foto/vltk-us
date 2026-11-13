set pagination off
set confirm off
start
call g_SetRootPath("/home/jxser/server1")
set $gen=(KItemGenerator*)malloc(sizeof(KItemGenerator))
call ((void(*)(KItemGenerator*))0x80718d0)($gen)
set $ok=$gen->Init(4)
set $item=(KItem*)malloc(sizeof(KItem))
call ((void(*)(KItem*))0x806f360)($item)
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,0,4,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 26 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,0,4,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 27 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,0,4,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 28 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,0,4,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 29 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,0,4,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 30 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,2,0,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 46 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,2,0,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 47 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,2,0,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 48 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,2,0,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 49 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,2,0,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 50 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,2,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 76 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,2,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 77 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,2,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 78 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,2,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 79 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,2,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 80 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,3,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 584 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,5,0,0,0,0,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 446 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,6,0,1,155,0,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 655 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,6,0,1,401,0,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 748 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 306 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 307 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 308 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 309 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 310 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,6,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 311 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,7,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 312 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,0,3,8,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 313 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 326 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 327 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 328 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 329 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 330 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,6,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 331 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,7,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 332 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,5,2,2,8,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 333 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 346 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 347 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 348 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 349 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 350 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,6,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 351 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,7,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 352 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,1,8,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 353 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 366 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 367 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 368 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 369 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 370 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,6,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 371 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,7,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 372 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,0,0,8,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 373 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,1,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 376 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,2,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 377 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 378 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 379 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 380 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,6,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 381 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,7,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 382 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,0,8,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 383 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,8,1,2,4,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 585 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,0,5,1,3,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 582 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
call g_RandomSeed(1)
set $ok=$gen->Gen_Item($item,0,0,6,0,3,5,0,0,1)
set $price=$item->GetPrice()
printf "CITYSHOP 583 %d %d %d %d %d %d %d %d %d",$ok,$item->m_CommonAttrib.nItemGenre,$item->m_CommonAttrib.nDetailType,$item->m_CommonAttrib.nParticularType,$item->m_CommonAttrib.nSeries,$item->m_CommonAttrib.nLevel,$price,$item->m_nCurrentDur,$item->m_aryMagicAttrib[0].nAttribType
set $a=0
while $a<7
 printf " %d %d %d %d",$item->m_aryBaseAttrib[$a].nAttribType,$item->m_aryBaseAttrib[$a].nValue[0],$item->m_aryBaseAttrib[$a].nValue[1],$item->m_aryBaseAttrib[$a].nValue[2]
 set $a=$a+1
end
printf "\n"
quit
