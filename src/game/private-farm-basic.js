// Opt-in bridge for ordinary impacts only. Skill/DOT/reflect producers must
// carry their own paid cast identity; never downgrade them to free skill0.
export function attachPrivateBasic(client,{onError}){
 if(typeof onError!=='function')throw Error('private-basic-config');
 const w=client.view.world,previous=w.onPrivateAttack;
 let closed=false,blocked=false;
 const handle=m=>{
  if(closed||blocked||!m?.privateActor||!m.alive||!w.mobs.includes(m)||w.hero!==client.view.hero||w.zone.id!==client.view.owner.zone)return Promise.resolve(false);
  return client.submit({hits:[{id:m.privateActor,skill:0}]}).then(()=>true,error=>{
   if(!closed&&!blocked){const auto=w.auto;blocked=true;w.auto=false;w.player.target=null;w.player.path=null;onError(error,{auto});}
   return false;
  });
 };
 w.onPrivateAttack=handle;
 return{
  async retry(){
   if(closed)throw Error('private-basic-closed');
   try{await client.retry();}catch(error){if(error.message!=='private-client-no-pending')throw error;}
   blocked=false;
  },
  close(){closed=true;if(w.onPrivateAttack===handle)w.onPrivateAttack=previous;}
 };
}
