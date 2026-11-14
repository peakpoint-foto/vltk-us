import {Net} from '/src/game/net.js';
import {taoDoi} from '/src/game/vadoi.js';
import {TravelQueue} from '/src/game/travel-queue.js';
import {sendTravel} from '/src/game/travel-client.js';
const controller=taoDoi({vao:'vdVao',dan:'vdd',vt:'vdh',an:'vdAn'}),view=document.querySelector('#state');
let name='',lastPacket=null;
Net.wsNghe('vd',message=>{controller.capNhat(message.p);view.textContent=JSON.stringify(snapshot(),null,2);});
Net.wsNghe('loi',message=>{window.fixtureError=message;});
function snapshot(){const p=controller.p;return p?{epoch:p.epoch,stream:controller.stream,ack:p.ack,hp:p.hp,pending:controller.gui.length,seq:controller.seq,bd:p.bd,sinh:p.sinh,gio:p.gio,ws:Net.wsOk}:null;}
window.audit={
  async login(user){name=user;await Net.login(user,'fixture-password-123');},
  async enter(){const opened=await Net.call('POST','drink-stream',{o:0}),queue=new TravelQueue(sessionStorage);queue.open('vd-fixture:'+name+':'+opened.drinks.cid);if(!queue.bind(opened))throw Error('entry fixture queue unavailable');if(!queue.pending)queue.prepare({kind:'activity-enter',activity:'vd'},opened.nv);await sendTravel(queue,(packet,options)=>Net.travel(0,packet,options));return this.connect();},
  async connect(){if(!name)name=Net.me.ten;controller.w={zone:{id:853},hero:{name},mobs:[],player:{hp:100,target:null},others:new Map()};Net.wsMo({t:'vao',o:0,zone:853});},
  snapshot,
  attack(){const id=controller.p.q[0][0];controller.trung({vaPhong:controller.p.id,vaEpoch:controller.p.epoch,vaDoi:id},0,0);},
  replay(){if(!lastPacket)throw Error('no previous damage packet');const replay=lastPacket;Net.wsGui(replay);const seq=++controller.seq;Net.wsGui({t:'vdd',v:2,epoch:controller.p.epoch,stream:controller.stream,s:seq,d:[]});return seq;},
  disconnect(){Net.wsDong();},
};
const send=Net.wsGui.bind(Net);Net.wsGui=packet=>{if(packet.t==='vdd')lastPacket=structuredClone(packet);return send(packet);};
// ViemDe.tick in the full game requests admission until room state arrives.
setInterval(()=>{if(!controller.p)controller.xin();controller.tick();},25);window.ready=true;
