// Web delivery policy, separate from combat tokens and immutable earned loot.
export const PRIVATE_RETRY_KEY='pve:v2:retry';
export const PRIVATE_RETRY=Object.freeze({baseMs:5000,maxMs:300000,maxAttempt:16});
const integer=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function deadline(now,delay){if(!integer(now,1)||!Number.isSafeInteger(now+delay))throw Error('private-retry-clock');return now+delay;}
export const freshPrivateRetry=(now=Date.now())=>({v:1,attempt:0,at:deadline(now,PRIVATE_RETRY.baseMs)});
export function validatePrivateRetry(budget,deaths,retry){
 if(budget.v===1){if(retry!==null)throw Error('private-retry-legacy-invalid');return;}
 if(!deaths.length){if(retry!==null)throw Error('private-retry-orphan');return;}
 if(!retry||Object.keys(retry).sort().join(',')!=='at,attempt,v'||retry.v!==1||!integer(retry.attempt,0,PRIVATE_RETRY.maxAttempt)||!integer(retry.at,1))throw Error('private-retry-invalid');
}
export function nextPrivateRetry(retry,now=Date.now()){
 const attempt=Math.min(retry.attempt+1,PRIVATE_RETRY.maxAttempt);
 return{v:1,attempt,at:deadline(now,Math.min(PRIVATE_RETRY.maxMs,PRIVATE_RETRY.baseMs*2**attempt))};
}
