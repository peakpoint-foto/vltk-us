// Persist intent before local prediction; keep it until a committed server ACK.
// A fresh document gets a new server stream, so cloned tabs never allocate the
// same sequence for two new drinks. Old persisted streams can finish in parallel.
export class DrinkQueue{
  constructor(storage){this.storage=storage;this.key=null;this.rows=[];this.cid=null;this.stream=null;this.seq=0;this.rev=0;this.acks={};this.ready=false;}
  open(key){
    this.key='jx-drinks-v2:'+key;this.rows=[];this.cid=null;this.stream=null;this.seq=0;this.rev=0;this.acks={};this.ready=false;
    if(!this.storage)return false;
    try{
      const data=JSON.parse(this.storage.getItem(this.key)||'[]');
      if(Array.isArray(data)&&data.length<=256)this.rows=data.filter(r=>Array.isArray(r)&&r.length===5&&Number.isSafeInteger(r[0])&&r[0]>0&&r[1]===1&&typeof r[2]==='string'&&Number.isSafeInteger(r[3])&&r[3]>0&&Number.isSafeInteger(r[4])&&r[4]>0);
      return true;
    }catch{return false;}
  }
  save(rows){try{if(!this.storage||!this.key)return false;this.storage.setItem(this.key,JSON.stringify(rows));return true;}catch{return false;}}
  bind(reply){
    if(reply?.v!==2||!Number.isSafeInteger(reply.cid)||!reply.stream||!Object.hasOwn(reply.acks||{},reply.stream))return false;
    this.cid=reply.cid;this.stream=reply.stream;this.seq=reply.acks[reply.stream];this.rev=reply.rev||0;this.acks={...reply.acks};
    const remaining=this.remaining(reply);
    // An incomplete/corrupted persisted stream cannot invent the missing intent.
    // Drop that stream's predictions and reconcile with the server inventory.
    const next=new Map(Object.entries(reply.acks)),bad=new Set();
    for(const r of remaining){const seq=Number(next.get(r[2]));if(r[3]!==seq+1)bad.add(r[2]);next.set(r[2],r[3]);}
    this.rows=remaining.filter(r=>!bad.has(r[2]));
    this.ready=this.save(this.rows);return this.ready;
  }
  remaining(reply){return this.rows.filter(r=>r[4]===reply.cid&&Object.hasOwn(reply.acks||{},r[2])&&Number.isSafeInteger(reply.acks[r[2]])&&r[3]>reply.acks[r[2]]);}
  accepts(reply){
    if(reply?.v!==2||reply.cid!==this.cid||!Number.isSafeInteger(reply.rev)||reply.rev<this.rev||!reply.acks)return false;
    if(Object.values(reply.acks).some(n=>!Number.isSafeInteger(n)||n<0))return false;
    for(const [id,seq]of Object.entries(this.acks)){
      if(Object.hasOwn(reply.acks,id)){if(reply.acks[id]<seq)return false;}
      else if(reply.rev===this.rev)return false;
    }
    return true;
  }
  ack(reply){
    if(!this.accepts(reply))return false;
    const remaining=this.remaining(reply);
    // ACK is already committed server-side. Remove its prediction in RAM even
    // if persistence fails; old on-disk intents remain safe to replay on reload.
    this.rows=remaining;this.rev=reply.rev;this.acks={...reply.acks};
    const persisted=this.save(remaining);if(!persisted)this.ready=false;
    if(!Object.hasOwn(reply.acks||{},this.stream))this.ready=false;
    return persisted;
  }
  add(uid){
    const seq=this.seq+1;
    if(!this.ready||!Number.isSafeInteger(uid)||uid<1||!Number.isSafeInteger(seq)||this.rows.length>=256)return false;
    const rows=[...this.rows,[uid,1,this.stream,seq,this.cid]];
    if(!this.save(rows)){this.ready=false;return false;}
    this.rows=rows;this.seq=seq;return true;
  }
  batch(limit=30){return this.rows.slice(0,Math.min(256,limit)).map(r=>[...r]);}
  get size(){return this.rows.length;}
  *[Symbol.iterator](){
    const counts=new Map();for(const [uid,n]of this.rows)counts.set(uid,(counts.get(uid)||0)+n);
    yield* counts;
  }
}
