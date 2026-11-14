import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {join,resolve} from 'node:path';
const repo='E:/ALL JX/NEWEST/WEB VERSION',directory='E:/ALL JX/NEWEST/.audit-release/tk-integration-audit-620eb97';
const base='620eb97a4b53c7d531db9f73e5ea92085bb3a0f5';
mkdirSync(directory,{recursive:true});
const hash=data=>createHash('sha256').update(data).digest('hex');
const realIndex=join(repo,'.git/index'),before=hash(readFileSync(realIndex));
const index=join(directory,'isolated-'+randomUUID()+'.index');
const env={...process.env,GIT_INDEX_FILE:index};
const git=(args)=>spawnSync('git',args,{cwd:repo,env,encoding:'utf8',maxBuffer:4*1024*1024});
const order=['017c08e0ff8a60d940a1eb9f9f7bea0bc7cb371a','af509a955edb61b6a4a5c78b49e86fdf2f7a56cd','b5d1c4c57be892caf8572ede3cf486905e0c3a18','f8fbb07b43cebf4749ed96bbcc3a3bc645ac3f86','694a76cabfdbb01444d2363b75882744408b29c5','21d56ba861c3f5465489440e886717343a1217ac','88cbd0c4193756837b1acc7068e34230ed254ea0','54b50a4eabf8374dc488ade5752a8aa6e968ccc4','2b4f07c7605a66a79bad0014a807eb1ca7eac04f'];
const report={at:new Date().toISOString(),base,isolatedIndex:resolve(index),mode:'apply declared dependency patches in an isolated index; no branch/worktree mutation',order,steps:[]};
const loaded=git(['read-tree',base]);if(loaded.status!==0)throw Error(loaded.stderr);
for(const sha of order){
  const patch=join(directory,sha.slice(0,8)+'.patch'),diff=git(['diff','--binary',sha+'^',sha,'--output='+patch]);
  if(diff.status!==0)throw Error(diff.stderr);
  const applied=git(['apply','--cached','--3way','--whitespace=nowarn',patch]);
  const conflicts=git(['diff','--name-only','--diff-filter=U','--cached']).stdout.trim().split('\n').filter(Boolean);
  report.steps.push({sha,status:applied.status,conflicts,output:applied.stdout+applied.stderr});
  if(applied.status!==0)break;
}
if(report.steps.length===order.length&&report.steps.every(step=>step.status===0)){
  const tree=git(['write-tree']);if(tree.status!==0)throw Error(tree.stderr);report.mergedTree=tree.stdout.trim();
}
report.activeIndexUnchanged=hash(readFileSync(realIndex))===before;
writeFileSync(join(directory,'integration.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(!report.activeIndexUnchanged)console.warn('Active index changed concurrently; this script used only '+index);
if(!report.mergedTree||report.steps.length!==order.length||report.steps.some(step=>step.status!==0))process.exitCode=1;
