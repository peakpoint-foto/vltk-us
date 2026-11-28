import {readFileSync,existsSync,realpathSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {referenceHome} from '../../portal/src/reference-view.js';
import {portalHome} from '../../portal/src/home-view.js';
import {CMS_JS_V} from '../../portal/src/asset-version.js';
import {DEFAULTS,shell} from '../../portal/src/view.js';
const root=resolve(process.env.PORTAL_ASSET_ROOT||resolve(dirname(fileURLToPath(import.meta.url)),'../..'));
const mimeTypes={png:['image/png'],webp:['image/webp'],jpg:['image/jpeg'],svg:['image/svg+xml'],css:['text/css'],js:['text/javascript','application/javascript'],woff2:['font/woff2','application/font-woff2'],ttf:['font/ttf','application/x-font-ttf'],webmanifest:['application/manifest+json','application/json']};
export function collectAssets(html,css) {
  const found=new Set();
  const add=value=>{
    if(!value.startsWith('/portal/public/'))return;
    const path=value.split(/[?#]/)[0];
    if(!path.includes('..')&&/\.(webp|png|jpg|svg|woff2|ttf|css|js|webmanifest)$/.test(path))found.add(path);
  };
  for(const match of html.matchAll(/(?:src|href|data-cms-script)=["']([^"']+)["']/g))add(match[1]);
  for(const match of html.matchAll(/srcset=["']([^"']+)["']/g))for(const item of match[1].split(','))add(item.trim().split(/\s+/)[0]);
  for(const match of (html+'\n'+css).matchAll(/url\(["']?([^\s)'";]+)["']?\)/g))add(match[1]);
  return [...found].sort();
}
export async function checkAssets(paths,{exists=path=>existsSync(resolve(root,'.'+path)),origin,fetcher=fetch}={}) {
  const results=[];
  for(const path of paths){
    if(!exists(path)){results.push({path,ok:false,error:'missing-local'});continue;}
    if(!origin){results.push({path,ok:true});continue;}
    try {
      const response=await fetcher(new URL(path,origin),{method:'HEAD',signal:AbortSignal.timeout(15000)});
      const type=response.headers.get('content-type')||'';
      const expected=mimeTypes[path.split('.').pop()]||[];
      results.push({path,status:response.status,type,ok:response.ok&&expected.includes(type.split(';')[0].trim().toLowerCase())});
    } catch {results.push({path,ok:false,error:'network-error'});}
  }
  return results;
}
if(process.argv[1]&&pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
  const html=await (shell({title:'Trang chủ',body:referenceHome(DEFAULTS)+portalHome(DEFAULTS,[],{wikiEnabled:true})+`<section data-cms-script="/portal/public/cms.js?v=${CMS_JS_V}"></section>`})).text();
  const paths=collectAssets(html,readFileSync(resolve(root,'portal/public/portal.css'),'utf8'));
  const results=await checkAssets(paths,{origin:process.env.PORTAL_ASSET_ORIGIN});
  console.log(JSON.stringify({ok:results.every(r=>r.ok),count:results.length,results},null,2));
  if(results.some(r=>!r.ok))process.exitCode=1;
}
