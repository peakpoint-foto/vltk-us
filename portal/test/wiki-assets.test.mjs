import test from 'node:test';
import assert from 'node:assert/strict';
import {collectAssets,checkAssets} from '../../tools/wiki/check-assets.mjs';
test('asset gate includes responsive images and CSS decorations',()=>{
  assert.deepEqual(collectAssets('<img src="/portal/public/a.webp" srcset="/portal/public/a.webp 1x, /portal/public/b.webp 2x"><a href="/play/">Play</a>',"a{background:url('/portal/public/frame.webp')}").sort(),['/portal/public/a.webp','/portal/public/b.webp','/portal/public/frame.webp']);
});
test('asset gate rejects missing files, remote 404 and HTML fallback for images',async()=>{
  assert.equal((await checkAssets(['/portal/public/a.webp'],{exists:()=>false}))[0].ok,false);
  for(const response of [new Response(null,{status:404}),new Response('',{headers:{'Content-Type':'text/html'}})]){
    const result=await checkAssets(['/portal/public/a.webp'],{exists:()=>true,origin:'https://test',fetcher:async()=>response});assert.equal(result[0].ok,false);
  }
});
test('scripts, fonts, manifests and images require correct MIME types',async()=>{
  for(const [file,mime] of [['app.js','application/javascript'],['lora.woff2','font/woff2'],['site.webmanifest','application/manifest+json'],['a.webp','image/webp'],['style.css','text/css']]){
    const check=type=>checkAssets(['/portal/public/'+file],{exists:()=>true,origin:'https://test',fetcher:async()=>new Response('',{headers:{'Content-Type':type}})});
    assert.equal((await check('text/html'))[0].ok,false,file);
    assert.equal((await check(mime+'; charset=utf-8'))[0].ok,true,file);
  }
});
test('CMS module loaded on demand is part of the required asset set',()=>{
  assert.deepEqual(collectAssets('<section data-cms-script="/portal/public/cms.js?v=123"></section>',''),['/portal/public/cms.js']);
});
