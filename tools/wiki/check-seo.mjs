import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {crawlPortal,parseSeoDocument} from './seo-crawl.mjs';
const environment=process.argv[2];if(!['staging','production'].includes(environment))throw Error('Select staging or production');
const phase=process.argv[3]||'final';if(!['baseline','final','ui','client'].includes(phase))throw Error('Select baseline or final');
const origin=environment==='staging'?'https://vltk-web-portal-staging.khoa-vnd92.workers.dev':'https://vltk-web.khoa-vnd92.workers.dev';
const file='docs/portal-wiki/evidence/seo-'+environment+'-'+phase+'.json',checkedAt=new Date().toISOString();let browser,result={complete:false,ok:false,origin,checkedAt,issues:[{kind:'runner-failed'}]};
writeFileSync(file,JSON.stringify(result,null,2)+'\n');
try{
  const {chromium}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.route('**/*',route=>route.abort());result={...await crawlPortal({origin,staging:environment==='staging',parse:(text,mime)=>page.evaluate(parseSeoDocument,{text,mime})}),checkedAt};
  if(environment==='staging'){
    result.htmlAliasProbes=[];
    for(const path of ['/game','/game/','/game.html','/index','/index/','/index.html']){
      const response=await fetch(origin+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000)}),noindex=/\bnoindex\b/i.test(response.headers.get('X-Robots-Tag')||'');await response.arrayBuffer();
      result.htmlAliasProbes.push({path,status:response.status,noindex});if(!noindex||![200,301,302,303,307,308,404].includes(response.status)){result.ok=false;result.issues.push({kind:'staging-alias',url:origin+path});}
    }
  }
}
catch{result.complete=false;result.ok=false;if(!result.issues.some(i=>i.kind==='runner-failed'))result.issues.push({kind:'runner-failed'});console.error('SEO crawl could not complete');}
finally{try{await browser?.close();}catch{result.complete=false;result.ok=false;result.issues.push({kind:'parser-cleanup'});}writeFileSync(file,JSON.stringify(result,null,2)+'\n');}
console.log(JSON.stringify({complete:result.complete,ok:result.ok,pages:result.pages?.length||0,sitemap:result.sitemapUrls?.length||0,issues:result.issues}));if(!result.ok)process.exitCode=1;
