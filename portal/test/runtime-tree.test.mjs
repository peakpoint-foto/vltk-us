import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,cpSync,rmSync,realpathSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyRuntimeTree} from '../../tools/wiki/verify-runtime-tree.mjs';
function fixture(run){const folder=mkdtempSync(join(tmpdir(),'portal-runtime-')),expectedRoot=join(folder,'baseline'),actualRoot=join(folder,'actual');try{
  for(const p of ['backend/src/index.js','src/game/net.js','assets/data/stats.json','portal/src/view.js','portal/public/app.js','game.html']){mkdirSync(dirname(join(expectedRoot,p)),{recursive:true});writeFileSync(join(expectedRoot,p),p.endsWith('.json')?'{"hp":100}':'original\n');}
  cpSync(expectedRoot,actualRoot,{recursive:true});run({expectedRoot,actualRoot});
}finally{const resolved=realpathSync(folder);if(dirname(resolved)!==realpathSync(tmpdir())||!basename(resolved).startsWith('portal-runtime-'))throw Error('Unsafe fixture cleanup');rmSync(resolved,{recursive:true,force:true});}}
test('runtime gate verifies untouched sources while allowing only declared overlays and media',()=>fixture(paths=>{
  writeFileSync(join(paths.actualRoot,'src/game/net.js'),'reviewed logout fix');writeFileSync(join(paths.actualRoot,'portal/public/banner.png'),'media');
  const result=verifyRuntimeTree({...paths,overlayFiles:['src/game/net.js']});assert.equal(result.verifiedFiles,5);assert.match(result.manifestSha256,/^[a-f0-9]{64}$/);
}));
test('runtime gate catches altered formulas, unexpected source/public/data entries and missing files',()=>{
  for(const change of [p=>writeFileSync(join(p,'assets/data/stats.json'),'{"hp":999}'),p=>writeFileSync(join(p,'assets/injected.js'),'injected'),p=>writeFileSync(join(p,'portal/injected.js'),'injected'),p=>writeFileSync(join(p,'src/game/injected.js'),'injected'),p=>writeFileSync(join(p,'portal/public/credentials.json'),'private'),p=>writeFileSync(join(p,'portal/public/active.svg'),'<svg onload="alert(1)"/>'),p=>writeFileSync(join(p,'secrets.json'),'private'),p=>mkdirSync(join(p,'unreviewed')),p=>unlinkSync(join(p,'portal/src/view.js'))])fixture(paths=>{change(paths.actualRoot);assert.throws(()=>verifyRuntimeTree(paths),/Runtime differs|Unexpected runtime|Unexpected root|Missing baseline/);});
});
test('runtime gate normalizes only BOM/CRLF and does not hide changed UTF-8 bytes',()=>fixture(paths=>{
  writeFileSync(join(paths.actualRoot,'src/game/net.js'),'\ufefforiginal\r\n');assert.ok(verifyRuntimeTree(paths).verifiedFiles>0);
  writeFileSync(join(paths.actualRoot,'src/game/net.js'),Buffer.from([255,10]));assert.throws(()=>verifyRuntimeTree(paths),/differs/);
}));
test('untracked metadata requires exact public production proof and rejects stale or forged proofs',()=>fixture(paths=>{
  const path='assets/atlas.json',data='{"atlas":true}',sha256=createHash('sha256').update(data).digest('hex');writeFileSync(join(paths.actualRoot,path),data);
  assert.throws(()=>verifyRuntimeTree(paths),/Unexpected runtime/);
  assert.equal(verifyRuntimeTree({...paths,retainedPublicFiles:[{path,sha256}]}).verifiedFiles,7);
  assert.throws(()=>verifyRuntimeTree({...paths,retainedPublicFiles:[{path,sha256:'0'.repeat(64)}]}),/Unexpected runtime/);
  assert.throws(()=>verifyRuntimeTree({...paths,retainedPublicFiles:[{path:'src/game/net.js',sha256}]}),/Invalid retained/);
  assert.throws(()=>verifyRuntimeTree({...paths,retainedPublicFiles:[{path,sha256},{path:'assets/missing.json',sha256}]}),/Unused retained/);
}));
test('deployment config drift is rejected even when Worker source is unchanged',()=>fixture(paths=>{
  const file='backend/wrangler.toml';writeFileSync(join(paths.expectedRoot,file),'name = "approved-worker"\n');writeFileSync(join(paths.actualRoot,file),'name = "wrong-worker"\n');
  assert.throws(()=>verifyRuntimeTree(paths),/Runtime differs/);
  writeFileSync(join(paths.actualRoot,file),'name = "approved-worker"\n');assert.equal(verifyRuntimeTree(paths).verifiedFiles,7);
}));
