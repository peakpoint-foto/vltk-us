import fs from 'node:fs';import path from 'node:path';import {Lua} from './lua.mjs';import {bangPc,docPc,docJson,tcvn,WEB} from './lib.mjs';
export function sourcePharmacy(){
 const scripts={80:'script/中原南区/扬州/npc/扬州_药店老板对话.lua',162:'script/西南南区/大理府/大理府/npc/职能_药店老板.lua'};
 function dialog(map,stage=0,owned=0){const L=new Lua();let say;L.G.set('Include',{js:()=>{}});L.G.set('GetTask',{js:()=>stage});L.G.set('HaveItem',{js:()=>owned});L.G.set('Say',{js:(text,n,opts)=>{say={text:tcvn(text),options:Array.from({length:n},(_,i)=>tcvn(opts.get(i+1))).map(v=>v.split('/'))};}});L.run(docPc(scripts[map]));L.call('main',[]);return say;}
 const L=new Lua(),award={};L.G.set('Include',{js:()=>{}});L.G.set('GetCash',{js:()=>500});L.G.set('Pay',{js:n=>{award.cost=n;}});L.G.set('AddEventItem',{js:n=>{award.item='qk:'+n;}});L.G.set('AddNote',{js:()=>{}});L.G.set('Msg2Player',{js:t=>{award.message=tcvn(t);}});L.run(docPc(scripts[80]));L.call('L40_buy_yes',[]);let failure;L.G.set('GetCash',{js:()=>499});L.G.set('Talk',{js:(n,next,text)=>{failure=tcvn(text);}});L.call('L40_buy_yes',[]);
 const row=bangPc('settings/item/004/questkey.txt').rows.find(r=>Number(r._c[2])===142)?._c;if(!row)throw Error('Thiếu Xạhương142');
 const item={n:tcvn(row[0]),intro:tcvn(row[7]),ic:row[3].replace(/^\\spr\\/i,'').replaceAll('\\','/').replace(/\.spr$/i,'.png'),c:[+row[5],+row[6]],gia:0,dung:null};
 return {scripts,task:10,stage:40*256+10,eligible:dialog(80,40*256+10,0),regular:{80:dialog(80),162:dialog(162)},award,failure,items:{[award.item]:item}};
}
const source=sourcePharmacy(),out=path.join(WEB,'backend/src/duoc-diem-nhiem-vu.json'),catalog=docJson('assets/data/ky-tran-cac.json');
if(process.argv.includes('--sinh')){Object.assign(catalog.items,source.items);fs.writeFileSync(out,JSON.stringify(source));fs.writeFileSync(path.join(WEB,'assets/data/ky-tran-cac.json'),JSON.stringify(catalog));console.log('Sinh Xạhương142 + thoại native2dượcđiếm');}
if(process.argv.includes('--kiem')){if(fs.readFileSync(out,'utf8')!==JSON.stringify(source))throw Error('Pharmacy quest catalog lệch');for(const[k,v]of Object.entries(source.items))if(JSON.stringify(catalog.items[k])!==JSON.stringify(v))throw Error('Quest item lệch');console.log('Kiểm Xạhương native đạt');}
