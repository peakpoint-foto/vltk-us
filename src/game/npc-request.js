// Keep the exact selected operation until the server acknowledges its commit.
const queues=new WeakMap();
function pendingError(){return new Error('Không lưu được giao dịch NPC đang chờ — hãy kiểm tra bộ nhớ trình duyệt');}
export function npcRequest(net,kind,slot,body={}){
  if(net.server||(kind==='npc-cong-trang'&&!['tin-su','cot-co'].includes(body.npc))){
    if(kind==='cho'){const {selection,...legacy}=body;return net.call('POST',kind,{o:slot,...legacy});}
    return net.call('POST',kind,{o:slot,...body});
  }
  const action=body.viec||(kind==='sat-thu'?'mo':'ds');
  const mutation=kind==='da-tau'?['nhan','tra','xong','huy'].includes(action):kind==='cho'?['dinhGia','mua','thuHoi'].includes(action):kind==='sat-thu'?['nhan','huy'].includes(action):kind==='npc-tay-luyen'?action==='tay':kind==='npc-vang'?['mua','loa','che','nang'].includes(action):kind==='npc-hang'?['mua','ban','ghep','doi'].includes(action):kind==='npc-huyen-tinh'?['antoan','tatca','cap10'].includes(action):kind==='npc-su-kien'?['mua','nau'].includes(action):kind==='npc-cong-trang'?(body.npc==='cot-co'?['bat-dau','tra-loi','bo-do','nhan-moc']:['mua','doi-vat','ban-co']).includes(action):['nang','chetao','phantach'].includes(action);
  const menu=kind==='da-tau'?['mo','ds'].includes(action):kind==='cho'?['ds','toi','xem'].includes(action):kind==='sat-thu'?['mo','xem'].includes(action):action==='ds';
  if(!mutation&&!menu)return net.call('POST',kind,{o:slot,...body});
  const owner=net.me?.ten;
  const session=net.me;
  const isCurrent=()=>net.me===session&&net.me?.ten===owner;
  const assertCurrent=()=>{if(!isCurrent())throw new Error('Phiên đăng nhập đã thay đổi — giao dịch đang chờ được giữ lại');};
  if(typeof owner!=='string'||!owner.length)return Promise.reject(new Error('Hãy đăng nhập lại trước khi giao dịch NPC'));
  const storageKey='vltk:npc-operation:1:'+encodeURIComponent(owner)+':'+slot+':'+kind;
  let queue=queues.get(net);if(!queue){queue=new Map();queues.set(net,queue);}
  const work=(queue.get(storageKey)||Promise.resolve()).catch(()=>{}).then(async()=>{
    assertCurrent();
    const storage=globalThis.sessionStorage;
    if(!storage)throw pendingError();
    let pending;
    try{const saved=storage.getItem(storageKey);pending=saved?JSON.parse(saved):null;}catch{throw pendingError();}
    if(pending&&(pending.v!==1||pending.kind!==kind||pending.slot!==slot||!pending.body||typeof pending.body.npcToken!=='string'||!Number.isSafeInteger(pending.body.cid)))throw pendingError();
    const send=async operation=>{
      assertCurrent();
      let identity;
      try{
        const encoded=operation.body.npcToken.split('.')[0].replaceAll('-','+').replaceAll('_','/');
        identity=JSON.parse(atob(encoded));
      }catch{throw pendingError();}
      const family=kind==='da-tau'?'da-tau':kind==='cho'?'market':kind==='sat-thu'?'sat-thu':kind==='npc-tay-luyen'?'tay-luyen':kind==='npc-vang'?'vang:'+operation.body.npc:kind==='npc-hang'?'hang:'+operation.body.npc:kind==='npc-huyen-tinh'?'huyen-tinh':kind==='npc-su-kien'?'su-kien:thang11':kind==='npc-cong-trang'?'cong-trang:'+operation.body.npc:'kim-hoang';
      if(identity.cid!==operation.body.cid||identity.kind!==family||typeof identity.id!=='string')throw pendingError();
      let reply;
      try{reply=await net.call('POST',kind,{o:slot,...operation.body});assertCurrent();}
      catch(error){
        assertCurrent();
        if([400,409].includes(error.status))try{storage.removeItem(storageKey);}catch{}
        throw error;
      }
      if(reply?.npcAck?.v!==1||reply.npcAck.cid!==operation.body.cid||reply.npcAck.id!==identity.id)throw new Error('Chưa nhận được xác nhận giao dịch NPC');
      try{storage.removeItem(storageKey);}catch{net.onWarn?.('Giao dịch đã lưu, trình duyệt sẽ đối soát lại khi mở NPC');}
      return reply;
    };
    if(pending){
      const reply=await send(pending);
      if(mutation&&JSON.stringify(pending.body)===JSON.stringify(body))return reply;
      if(kind==='cho'&&mutation){
        const logical=value=>JSON.stringify(Object.fromEntries(Object.entries(value).filter(([key])=>!['cid','npcToken'].includes(key)).sort(([a],[b])=>a.localeCompare(b))));
        if(logical(pending.body)===logical(body))return reply;
      }
    }
    if(!mutation){assertCurrent();const reply=await net.call('POST',kind,{o:slot,...body});assertCurrent();return reply;}
    if(kind==='cho'&&body.npcToken==null){
      const menu=await net.call('POST',kind,{o:slot,viec:'toi'});assertCurrent();
      body={...body,cid:menu.npcOp?.cid,npcToken:menu.npcOp?.token};
    }
    if(!Number.isSafeInteger(body.cid)||body.cid<1||typeof body.npcToken!=='string')throw new Error('Hãy mở lại menu NPC trước khi giao dịch');
    const operation={v:1,kind,slot,body:JSON.parse(JSON.stringify(body))};
    try{storage.setItem(storageKey,JSON.stringify(operation));}catch{throw pendingError();}
    return send(operation);
  });
  queue.set(storageKey,work);
  const cleanup=()=>{if(queue.get(storageKey)===work)queue.delete(storageKey);};
  work.then(cleanup,cleanup);return work;
}
