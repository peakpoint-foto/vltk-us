import worker,{Phong,PveWorld} from './index.js';
export {Phong,PveWorld};
export default {fetch(request,env,ctx){const p=new URL(request.url).pathname;if((p.startsWith('/api/')&&!p.startsWith('/api/portal/')&&!['/api/dang-nhap','/api/dang-ky','/api/dang-xuat','/api/toi','/api/health'].includes(p))||p==='/play'||p.startsWith('/play/'))return new Response('Portal staging only',{status:503});return worker.fetch(request,env,ctx);}};
