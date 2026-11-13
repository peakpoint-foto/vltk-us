import {Net} from '/src/game/net.js';
import {DrinkQueue} from '/src/game/drink-queue.js';
const queue=new DrinkQueue(sessionStorage);let hero=null,lastError=null;
const remaining=h=>(h?.bag||[]).filter(b=>b.k==='potion:1').reduce((sum,b)=>sum+b.n,0);
function snapshot(){return {pending:queue.size,ready:queue.ready,stream:queue.stream,cid:queue.cid,rows:queue.batch(256),predicted:remaining(hero),lastError};}
function render(){document.querySelector('#state').textContent=JSON.stringify(snapshot());}
function apply(reply){
  if(reply.drinks){if(!queue.accepts(reply.drinks))return;queue.ack(reply.drinks);}
  const value=reply.nv||reply.tui;if(value)Object.assign(hero,value);
  for(const [u,n]of queue){const b=hero.bag.find(b=>b.u===u);if(b)b.n-=n;}
  render();
}
async function enter(){
  queue.open('drinkbrowser:0');const reply=await Net.call('POST','drink-stream',{o:0});hero=reply.nv;queue.bind(reply.drinks);
  for(const [u,n]of queue){const b=hero.bag.find(b=>b.u===u);if(b)b.n-=n;}
  Net.drinkPacket=()=>queue.batch(256);render();return snapshot();
}
async function send(kind){
  lastError=null;
  try{const reply=kind==='sort'?await Net.doItem(0,{act:'xep',kho:'tui'}):await Net.pulse(0,{z:37,x:1,y:1},{uong:queue.batch()});apply(reply);return reply;}
  catch(error){lastError={net:!!error.net,status:error.status};render();return {error:lastError};}
}
window.audit={snapshot,enter,send,async db(){return fetch('/src/drink-fixture-state.js').then(r=>r.json());},drink(){const b=hero?.bag.find(b=>b.k==='potion:1'&&b.n>0);if(!b||!queue.add(b.u))return false;b.n--;render();return true;},async login(){await Net.login('drinkbrowser','fixture-password-123');return enter();}};
document.querySelector('#login').onclick=()=>audit.login();document.querySelector('#drink').onclick=()=>audit.drink();document.querySelector('#pulse').onclick=()=>send('pulse');document.querySelector('#sort').onclick=()=>send('sort');
try{await Net.check();if(Net.me)await enter();}catch{}window.ready=true;render();
