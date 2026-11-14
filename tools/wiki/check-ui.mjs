// Read-only viewport and accessibility audit. Authentication uses local fixtures only.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [environment='local',phase='after']=process.argv.slice(2);
const origins={local:'http://127.0.0.1:8794',staging:'https://vltk-web-portal-staging.khoa-vnd92.workers.dev',production:'https://vltk-web.khoa-vnd92.workers.dev'};
if(!origins[environment]||!['before','after'].includes(phase))throw Error('Invalid UI audit target');
const origin=origins[environment],{chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||'_round2_lab/node_modules/playwright/index.mjs')).href);
const browser=await chromium.launch({headless:true}),guest=await browser.newContext({reducedMotion:'reduce'}),admin=await browser.newContext({reducedMotion:'reduce'});
const axe=readFileSync(resolve('backups/portal-wiki/ui-audit-deps/node_modules/axe-core/axe.min.js'),'utf8');
const paths=['/','/wiki/','/wiki/ban-do/?page=3','/wiki/thuoc/potion%3A1/kim-sang-duoc-tieu/','/wiki/ban-do/140/duoc-vuong-coc/','/huong-dan/','/huong-dan/bat-dau-choi/','/dang-nhap/','/dang-ky/','/wiki/hoat-dong/','/dieu-khoan/','/chinh-sach/'];
const report={environment,phase,startedAt:new Date().toISOString(),complete:false,pages:[]};
try{
  if(environment==='local'){
    const login=await admin.request.post(origin+'/api/dang-nhap',{headers:{Origin:origin},data:{ten:'preview_admin',mk:'Local-CMS-Preview-Only-2026'}});if(login.status()!==200)throw Error('Local fixture login failed');
    paths.push('/tai-khoan/','/admin/','/admin/operations/');
  }
  for(const width of [375,390,768,1280,1440]){
    for(const path of paths){
      const page=await (path.startsWith('/admin/')||path==='/tai-khoan/'?admin:guest).newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname);});
      await page.setViewportSize({width,height:900});const response=await page.goto(origin+path,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
      const measurement=await page.evaluate(()=>{
        const visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
        const box=n=>{const r=n.getBoundingClientRect();return {width:Math.round(r.width),height:Math.round(r.height)};};
        const nodes=[...document.querySelectorAll('body *')].filter(visible);
        return {overflow:document.documentElement.scrollWidth>innerWidth+1,overflowNodes:nodes.filter(n=>n.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(n).position!=='fixed').slice(0,8).map(n=>({tag:n.tagName,class:n.className})),smallControls:[...document.querySelectorAll('button, input:not([type=hidden]):not([type=checkbox]):not([type=color]),select,textarea,.header a,.pagination a,.wiki-groups a')].filter(visible).filter(n=>{const r=n.getBoundingClientRect();return r.width<43.5||r.height<43.5;}).map(n=>({tag:n.tagName,label:(n.textContent||n.name).trim().slice(0,60),...box(n)})),brokenImages:[...document.images].filter(n=>!n.complete||!n.naturalWidth).map(n=>n.getAttribute('src'))};
      });
      let accessibility=[];
      if([390,1280].includes(width)){
        await page.addScriptTag({content:axe});
        accessibility=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));});
      }
      report.pages.push({width,path,status:response.status(),...measurement,accessibility,errors});
      if([390,1440].includes(width)&&['/','/wiki/','/wiki/ban-do/140/duoc-vuong-coc/','/admin/','/dang-nhap/'].includes(path)){
        const name=path==='/'?'home':path==='/wiki/'?'wiki':path.includes('/140/')?'map':path==='/admin/'?'admin':'dang-nhap';
        await page.screenshot({path:`docs/portal-wiki/evidence/ui-${phase}-${environment}-${width}-${name}.png`,fullPage:true});
      }
      await page.close();
    }
    console.log('Audited '+environment+' viewport '+width);
  }
  report.complete=true;
}finally{
  await browser.close();report.finishedAt=new Date().toISOString();
  writeFileSync(`docs/portal-wiki/evidence/ui-${environment}-${phase}.json`,JSON.stringify(report,null,2)+'\n');
}
const failures=report.pages.filter(p=>p.status!==200||p.overflow||p.smallControls.length||p.brokenImages.length||p.accessibility.length||p.errors.length);
console.log(JSON.stringify({complete:report.complete,pages:report.pages.length,failedPages:failures.length,accessibilityIssues:[...new Set(failures.flatMap(p=>p.accessibility.map(v=>v.id)))]}));
if(phase==='after'&&failures.length)process.exitCode=1;
