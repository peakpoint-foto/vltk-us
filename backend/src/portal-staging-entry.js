import worker,{Phong,PveWorld} from './index.js';
export {Phong,PveWorld};
const reads=new Set(['/api/toi','/api/health','/api/tai-nguyen','/api/trang-thai','/api/anh-cho']);
const authWrites=new Set(['/api/dang-nhap','/api/dang-ky','/api/dang-xuat']);
export default {fetch(request,env,ctx){
  const p=new URL(request.url).pathname,read=['GET','HEAD'].includes(request.method);
  const allowedApi=p.startsWith('/api/portal/')||(reads.has(p)&&read)||(authWrites.has(p)&&request.method==='POST');
  if(p==='/ws'||(p.startsWith('/api/')&&!allowedApi)||((p==='/play'||p.startsWith('/play/'))&&!read))return new Response('Portal staging only',{status:503});
  return worker.fetch(request,env,ctx);
}};
