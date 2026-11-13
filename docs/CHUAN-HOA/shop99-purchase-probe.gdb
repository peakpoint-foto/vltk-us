set pagination off
set confirm off
start
# Isolated fixture has no network peer: stub transport only, keep economy/inventory functions intact.
set {unsigned char[3]}0x80bfa80 = {0x31,0xc0,0xc3}
call g_SetRootPath("/home/jxser/server1")
set $gen = (KItemGenerator*)malloc(sizeof(KItemGenerator))
call ((void(*)(KItemGenerator*))0x80718d0)($gen)
set $ok = $gen->Init(4)
set $goods = (KGoods*)calloc(1,sizeof(KGoods))
call ((void(*)(KGoods*))0x8204da0)($goods)
set $ok = $gen->Gen_Item((KItem*)$goods,1,0,8,0,0,1,0,0,1)
set Player = (KPlayer*)calloc(2,sizeof(KPlayer))
set Npc = (KNpc*)calloc(2,sizeof(KNpc))
set Player[1].m_nPlayerIndex = 1
set Player[1].m_nIndex = 1
call ((void(*)(KItemList*))0x8079c00)(&Player[1].m_ItemList)
set $ok = Player[1].m_ItemList.Init(1)
set {int}0x82bb4ac = 128
set Item = (KItem*)calloc(128,sizeof(KItem))
set $ix = 0
while $ix < 128
 call ((void(*)(KItem*))0x806f360)(&Item[$ix])
 set $ix = $ix + 1
end
call ItemSet.Init()
printf "INIT %d\n", $ok
set Player[1].m_BuyInfo.m_nScale = 100
set Player[1].m_BuyInfo.m_dwCallBackScriptID = 0
set Player[1].m_BuyInfo.m_nBuyIdx = 98
set Player[1].m_ItemList.m_Room[0].m_nMoney = 1
set $info = (KBUYINF*)calloc(1,sizeof(KBUYINF))
set $info->nPrice = 1
set $info->nPlace = 3
set $info->nBuy = 1
set $money = Player[1].m_ItemList.GetEquipmentMoney()
printf "BEFORE %d\n", $money
set {int[8]}$info = {3,0,0,1,98,0,1,0}
printf "RAW %d %d %d %d %d\n", *(int*)((char*)&Player[1]+0xc0),*(int*)((char*)&Player[1]+0x2523c),*(int*)((char*)&Player[1]+0x25264),$info->nPrice,$info->nItemIdx
set $ok = ((int(*)(void*,KPlayer*,KGoods*,KBUYINF*))0x820aeb0)(0,&Player[1],$goods,$info)
set $money = Player[1].m_ItemList.GetEquipmentMoney()
printf "PURCHASE %d %d %d\n", $ok,$money,$info->nItemIdx
set $idx = $info->nItemIdx
set $value = Item[$idx].GetPrice()
printf "BOUGHT_ITEM %d %d %d %d %d\n", $idx,$value,Item[$idx].m_nBindState,*(unsigned char*)((char*)&Item[$idx]+0x26f),Item[$idx].m_wCurrencyType
# Isolated fixture lacks Lua bootstrap. Post-sale second-hand-store hook is a no-op for quality0 potion (source Lua separately tested).
set {unsigned char[3]}0x80c5f80 = {0x31,0xc0,0xc3}
set $sold = ((KBuySell*)0x949b1a0)->Sell(1,98,$idx)
set $money = Player[1].m_ItemList.GetEquipmentMoney()
printf "SOLD %d %d\n", $sold,$money
quit
