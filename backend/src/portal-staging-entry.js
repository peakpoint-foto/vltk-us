import worker,{Phong,PveWorld} from './index.js';
export {Phong,PveWorld};
const reads=new Set(['/api/toi','/api/health','/api/tai-nguyen','/api/trang-thai','/api/anh-cho','/api/tra-cuu']);
const authWrites=new Set(['/api/dang-nhap','/api/dang-ky','/api/dang-xuat']);
export default {async fetch(request,env,ctx){
  const p=new URL(request.url).pathname,read=['GET','HEAD'].includes(request.method);
  const allowedApi=p.startsWith('/api/portal/')||(reads.has(p)&&read)||(authWrites.has(p)&&request.method==='POST');
  const response=p==='/ws'||(p.startsWith('/api/')&&!allowedApi)||((p==='/play'||p.startsWith('/play/'))&&!read)?new Response('Portal staging only',{status:503}):await worker.fetch(request,env,ctx);
  const headers=new Headers(response.headers);headers.set('X-Robots-Tag','noindex, nofollow');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}};
