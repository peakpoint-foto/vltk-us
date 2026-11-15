import fs from 'node:fs';
import path from 'node:path';
import {docJson,WEB} from './lib.mjs';
const source=docJson('assets/data/da-tau.json').nv[1],flat=docJson('backend/src/da-tau.json').nv[1];
if(source.length!==35||flat.length!==35)throw Error('Delivery catalog changed');
const items={};for(const q of source){if(flat.find(t=>t.id===q.id)?.ten!==q.k||!Number.isInteger(q.s)||q.s<0||q.s>4)throw Error('Invalid source delivery '+q.id);items[q.id]={k:q.k,s:q.s};}
const data={source:'assets/data/da-tau.json; source tasklink_buygoods GoodsFive, with item key encoding native item row',items};
const file=path.join(WEB,'backend/src/da-tau-delivery.json'),text=JSON.stringify(data);
if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==text)throw Error('Delivery publication differs');}else fs.writeFileSync(file,text);
console.log('35 source buy/deliver item identities and series verified');
