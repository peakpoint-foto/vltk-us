// A timeout is an unknown result: abort transport, retain the durable packet,
// and let recovery replay that exact intent instead of spending a new one.
export async function sendTravel(queue,send,{timeoutMs=20000}={}){
  const packet=queue.pending;if(!packet)throw Error('Không có yêu cầu chuyển bãi đang chờ');
  const controller=new AbortController();let timer;
  try{
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Object.assign(Error('Chưa nhận được xác nhận chuyển bãi — hãy thử lại để kiểm tra chuyến cũ'),{net:true}));},timeoutMs);});
    const reply=await Promise.race([send(packet,{signal:controller.signal}),deadline]);
    if(!queue.complete(reply).ok)throw Object.assign(Error('Chưa có xác nhận chuyển bãi hợp lệ — hãy thử lại để kiểm tra chuyến cũ'),{net:true});
    return reply;
  }catch(error){
    if(error.status>=400&&error.status<500&&error.response&&queue.reconcile(error.response).ok)error.reconciled=error.response;
    throw error;
  }finally{clearTimeout(timer);}
}
