import {readFileSync} from 'node:fs';
import {PveWorld} from '../src/phong/pve-world.js';

const root=new URL('../../',import.meta.url);
export const nativeAssets={fetch:async request=>{
  const url=new URL(request.url??request);
  if(!/^\/assets\/data\/pve-native\/\d+\.json$/.test(url.pathname))return new Response('',{status:404});
  return new Response(readFileSync(new URL('.'+url.pathname,root)));
}};
export function memoryStorage(){
  return {rows:new Map(),async list({prefix}){
    return new Map([...this.rows].filter(([k])=>k.startsWith(prefix)).map(([k,v])=>[k,structuredClone(v)]));
  },async transaction(work){
    const next=structuredClone(this.rows),txn={put:async(k,v)=>{next.set(k,structuredClone(v));},delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}};
    const result=await work(txn);this.rows=next;return result;
  }};
}
export function nativeNamespace(env){
  const worlds=new Map(),stores=new Map();
  const namespace={worlds,stores,idFromName:name=>({toString:()=>name}),get(id){
    const name=id.toString();
    if(!worlds.has(name)){const storage=stores.get(name)||memoryStorage();stores.set(name,storage);worlds.set(name,new PveWorld({id,storage},env));}
    return {fetch:async(input,init)=>{
      const response=await worlds.get(name).fetch(new Request(input,init));
      await namespace.onResponse?.();return response;
    }};
  }};
  return namespace;
}
