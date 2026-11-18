export const JSON_BODY_MAX_BYTES=512*1024;
export const JSON_BODY_MAX_CHARS=130000;
const writes=new Set(['POST','PUT','PATCH','DELETE']);
class InputError extends Error {constructor(status,message){super(message);this.status=status;}}
const reject=(status,message)=>Response.json({loi:message},{status,headers:{'Cache-Control':'no-store'}});
export const mediaType=request=>(request.headers.get('Content-Type')||'').split(';',1)[0].trim().toLowerCase();

export function sameOriginWrite(request){
  if(!writes.has(request.method))return null;
  const url=new URL(request.url),origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site');
  if((origin!==null&&origin!==url.origin)||site==='cross-site')return reject(403,'Nguồn yêu cầu không hợp lệ');
  // Portal mutations require a browser-verifiable origin. Legacy game JSON APIs
  // retain their non-browser contract; their non-simple media type is enforced below.
  if(url.pathname.startsWith('/api/portal/')&&origin===null&&site!=='same-origin')return reject(403,'Cần xác minh nguồn yêu cầu');
  const type=mediaType(request);
  if(url.pathname==='/api/portal/admin/upload'&&type==='multipart/form-data')return null;
  return type==='application/json'?null:reject(415,'Yêu cầu JSON');
}

export async function readJsonObject(request,{maxBytes=JSON_BODY_MAX_BYTES,maxChars=JSON_BODY_MAX_CHARS}={}){
  if(mediaType(request)!=='application/json')throw new InputError(415,'Yêu cầu JSON');
  const length=request.headers.get('Content-Length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes)){
    await request.body?.cancel().catch(()=>{});
    throw new InputError(/^\d+$/.test(length)?413:400,'Kích thước nội dung chưa hợp lệ');
  }
  if(!request.body)throw new InputError(400,'Thiếu nội dung JSON');
  let reader;try{reader=request.body.getReader();}catch{throw new InputError(400,'Không đọc được nội dung JSON');}
  const chunks=[];let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)throw new InputError(413,'Nội dung quá dài');chunks.push(value);}
  }catch(e){await reader.cancel().catch(()=>{});throw e instanceof InputError?e:new InputError(400,'Không đọc được nội dung JSON');}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new InputError(400,'Nội dung cần dùng UTF-8');}
  if(text.length>maxChars)throw new InputError(413,'Nội dung quá dài');
  let body;try{body=JSON.parse(text);}catch{throw new InputError(400,'JSON chưa hợp lệ');}
  if(!body||typeof body!=='object'||Array.isArray(body))throw new InputError(400,'Nội dung JSON cần là đối tượng');
  return body;
}
