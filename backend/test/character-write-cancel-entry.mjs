import {queueCharacterWrite} from '../src/character-write-batch.js';
const wrappers=new WeakMap();
const owners=new WeakMap();
function heldDatabase(env){
  let wrapped=wrappers.get(env.DB);
  if(!wrapped){
    wrapped={
      prepare(sql){
        const statement=env.DB.prepare(sql);
        return {bind(...args){const bound=statement.bind(...args);owners.set(bound,args[1]);return bound;}};
      },
      async batch(statements){
        const held=await env.GATE.fetch('https://gate/batch',{method:'POST',body:JSON.stringify(statements.map(statement=>owners.get(statement)))});
        await held.arrayBuffer();
        return env.DB.batch(statements);
      },
    };
    wrappers.set(env.DB,wrapped);
  }
  return wrapped;
}
export default {async fetch(request,env,ctx){
  try{
    const id=Number(new URL(request.url).searchParams.get('id'));
    const row=await env.DB.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=0').bind(id).first();
    const ready=await env.GATE.fetch('https://gate/ready/'+id);await ready.arrayBuffer();
    await queueCharacterWrite(heldDatabase(env),id,0,JSON.stringify({name:'CancelHero'+id,saved:42}),row,ctx);
    return Response.json({id});
  }catch(error){return Response.json({error:String(error)}, {status:500});}
}};
