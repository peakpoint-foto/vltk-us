// Local-only preview using the real Worker and an isolated in-memory database.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname,extname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../../backend/src/index.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const sqlite=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql'])sqlite.exec(readFileSync(resolve(root,path),'utf8'));
const statement=(sql,args=[])=>({bind:(...values)=>statement(sql,values),first:async()=>sqlite.prepare(sql).get(...args)||null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
const types={'.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
const env={PORTAL_WIKI_ENABLED:'1',PORTAL_WIKI_SHARED_CLIENT_ENABLED:'1',SESSION_KEY:'local-preview-only-not-production',DB:{prepare:statement},ASSETS:{fetch:async request=>{
  const path=decodeURIComponent(new URL(request.url).pathname),file=resolve(root,'.'+path);
  if(!path.startsWith('/portal/public/')||relative(root,file).startsWith('..')||!existsSync(file))return new Response('Not found',{status:404});
  return new Response(readFileSync(file),{headers:{'Content-Type':types[extname(file)]||'application/octet-stream'}});
}}};
createServer(async(req,res)=>{
  try {
    const request=new Request('http://127.0.0.1:8793'+req.url,{headers:req.headers,method:req.method});
    const response=await worker.fetch(request,env,{waitUntil:p=>p.catch(()=>{})});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  } catch {res.writeHead(500);res.end('Preview error');}
}).listen(8793,'127.0.0.1',()=>console.log('Wiki preview http://127.0.0.1:8793/wiki/'));
