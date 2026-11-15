const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
export class PositionCursor{
 #issued=0;#ack=0;#epoch;
 constructor(ticket,slot){
  if(ticket?.v!==1||!integer(ticket.cid,1)||!uuid(ticket.stream)||ticket.seq!==0||!integer(ticket.epoch,1)||!integer(ticket.zone)||ticket.zone>=100000||!integer(slot)||slot>2)throw Error('private-position-ticket');
  this.cid=ticket.cid;this.stream=ticket.stream;this.slot=slot;this.#epoch=ticket.epoch;
 }
 next(slot){
  if(slot!==this.slot||!integer(this.#issued+1,1))throw Error('private-position-slot');
  return{cid:this.cid,stream:this.stream,seq:++this.#issued};
 }
 accept(s,seq){
  if(s?.v!==1||s.cid!==this.cid||s.stream!==this.stream||s.seq!==seq||!integer(seq,1)||seq<=this.#ack||seq>this.#issued||!integer(s.epoch,this.#epoch)||!integer(s.zone)||s.zone>=100000)return false;
  this.#ack=seq;this.#epoch=s.epoch;return true;
 }
}
