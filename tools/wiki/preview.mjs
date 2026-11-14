// Local-only preview using the real Worker and an isolated in-memory database.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,realpathSync,statSync} from 'node:fs';
import {resolve,dirname,extname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../../backend/src/index.js';
import {bamMatKhau,b64u} from '../../backend/src/util.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const assetRoot=resolve(process.env.PORTAL_ASSET_ROOT||root),port=Number(process.env.PORTAL_PREVIEW_PORT||8793);
if(!Number.isSafeInteger(port)||port<1024||port>65535)throw Error('Invalid preview port');
const sqlite=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0014_cms_revisions.sql'])sqlite.exec(readFileSync(resolve(root,path),'utf8'));
// Fixtures are isolated to this in-memory preview; never seeded into a remote DB.
sqlite.exec("INSERT INTO users(id,ten,muoi,bam,admin) VALUES (1,'preview_fixture','unused','unused',1)");
for(const [id,name,admin] of [[2,'preview_editor',0],[3,'preview_admin',1],[4,'preview_long_account',0]]){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  sqlite.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES (?,?,?,?,?)').run(id,name,b64u(salt),await bamMatKhau('Local-CMS-Preview-Only-2026',salt),admin);
}
sqlite.exec("INSERT INTO portal_roles(user_id,role) VALUES(2,'editor')");
const insertPost=sqlite.prepare("INSERT INTO portal_posts(type,title,slug,excerpt,content,status,published_at,author_id) VALUES (?,?,?,?,?,'published','2026-11-10 00:00:00',1)");
insertPost.run('news','Cẩm nang nhập môn: chuẩn bị tài khoản và tìm hiểu cách chơi trước khi bước vào giang hồ','preview-nhap-mon','Bài mẫu của bản xem trước.','Đây là nội dung mẫu chỉ có trong bản xem trước local.');
insertPost.run('event','Cùng tìm hiểu hoạt động trong thế giới võ lâm','preview-hoat-dong','Bài mẫu của bản xem trước.','Không phải thông báo sự kiện trên máy chủ đang vận hành.');
const guides=JSON.parse(readFileSync(resolve(root,'portal/docs/cam-nang-v2.json'),'utf8'));
for(const guide of guides.guides)insertPost.run('guide',guide.title,guide.slug,guide.excerpt,guide.content);
const statement=(sql,args=[])=>({bind:(...values)=>statement(sql,values),first:async()=>sqlite.prepare(sql).get(...args)||null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
const types={'.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
let batchQueue=Promise.resolve();
const DB={prepare:statement,batch:queries=>{
  const task=batchQueue.then(async()=>{sqlite.exec('BEGIN');try{const results=[];for(const q of queries)results.push(await q.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}});
  batchQueue=task.catch(()=>{}); // release the queue; the caller still receives the rejected task
  return task;
}};
const images=new Map();
const MEDIA={put:async(key,bytes,options)=>{images.set(key,{bytes,options});},get:async key=>{const image=images.get(key);return image?{body:image.bytes,httpEtag:'"preview"',writeHttpMetadata:headers=>headers.set('Content-Type',image.options.httpMetadata.contentType)}:null;}};
const env={PORTAL_CMS_V2_ENABLED:'1',PORTAL_V2_ENABLED:'1',PORTAL_WIKI_ENABLED:'1',PORTAL_WIKI_SHARED_CLIENT_ENABLED:'1',SESSION_KEY:'local-preview-only-not-production',DB,MEDIA,ASSETS:{fetch:async request=>{
  let path;try{path=decodeURIComponent(new URL(request.url).pathname);}catch{return new Response('Not found',{status:404});}
  if(!path.startsWith('/portal/public/'))return new Response('Not found',{status:404});
  for(const base of [root,assetRoot]){
    const publicRoot=realpathSync(resolve(base,'portal/public')),candidate=resolve(publicRoot,path.slice('/portal/public/'.length));
    if(!existsSync(candidate))continue;
    const file=realpathSync(candidate),rel=relative(publicRoot,file);
    if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep)||!statSync(file).isFile())return new Response('Not found',{status:404});
    return new Response(readFileSync(file),{headers:{'Content-Type':types[extname(file)]||'application/octet-stream'}});
  }
  return new Response('Not found',{status:404});
}}};
createServer(async(req,res)=>{
  try {
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>9*1024*1024){res.writeHead(413);res.end('Request too large');return;}chunks.push(chunk);}
    const request=new Request('http://127.0.0.1:'+port+req.url,{headers:req.headers,method:req.method,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
    const response=await worker.fetch(request,env,{waitUntil:p=>p.catch(()=>{})});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  } catch {res.writeHead(500);res.end('Preview error');}
}).listen(port,'127.0.0.1',()=>console.log('Wiki preview http://127.0.0.1:'+port+'/wiki/'));
