import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';

test('missing project dependencies replace prior game/read-only success evidence before any browser or login',()=>{
  const folder=mkdtempSync(join(tmpdir(),'client-audit-startup-'));
  try{
    mkdirSync(join(folder,'tools/wiki'),{recursive:true});mkdirSync(join(folder,'docs/portal-wiki/evidence'),{recursive:true});
    for(const [tool,args,name] of [['check-game-lookup.mjs',['artifact'],'client-game-artifact.json'],['check-client-readonly.mjs',['staging','shared'],'client-staging-shared.json']]){
      const target=join(folder,'tools/wiki',tool),report=join(folder,'docs/portal-wiki/evidence',name);
      copyFileSync(resolve('tools/wiki',tool),target);writeFileSync(report,JSON.stringify({complete:true}));
      const result=spawnSync(process.execPath,[target,...args],{cwd:folder,encoding:'utf8'});
      assert.notEqual(result.status,0);assert.equal(JSON.parse(readFileSync(report,'utf8')).complete,false);
    }
  }finally{
    assert.ok(folder.startsWith(join(tmpdir(),'client-audit-startup-')));rmSync(folder,{recursive:true,force:true});
  }
});
