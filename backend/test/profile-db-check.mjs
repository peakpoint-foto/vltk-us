import assert from 'node:assert/strict';
import {instrumentDb,takeProfile} from './profile-db.mjs';
const originals=new WeakSet();
const calls=[];
function statement(sql,args=[]){
  const result={
    bind:(...values)=>statement(sql,values),
    async first(column){calls.push({sql,args,column});return column?'selected':{value:'selected'};},
    async all(){return {results:[{value:'selected'}]};},
    async run(){if(sql==='FAIL')throw Error('original failure');return {meta:{changes:1}};},
    async raw(){return [['selected']];},
  };
  originals.add(result);return result;
}
const db={prepare:statement,async batch(items){assert.ok(items.every(item=>originals.has(item)));return items.map(()=>({meta:{changes:1}}));},async exec(sql){return {count:sql.length};}};
const wrapped=instrumentDb(db,'check');
assert.equal(wrapped,instrumentDb(db,'check'));
assert.notEqual(wrapped,instrumentDb(db,'other'));
const bound=wrapped.prepare('SELECT ?').bind('private-fixture-value');
assert.equal(await bound.first('value'),'selected');
assert.deepEqual(await bound.first(),{value:'selected'});
assert.deepEqual(calls,[{sql:'SELECT ?',args:['private-fixture-value'],column:'value'},{sql:'SELECT ?',args:['private-fixture-value'],column:undefined}]);
assert.deepEqual(await bound.all(),{results:[{value:'selected'}]});
assert.deepEqual(await bound.raw(),[['selected']]);
assert.deepEqual(await bound.run(),{meta:{changes:1}});
assert.deepEqual(await wrapped.batch([bound]),[{meta:{changes:1}}]);
assert.deepEqual(await wrapped.exec('SQL'),{count:3});
await assert.rejects(()=>wrapped.prepare('FAIL').run(),/original failure/);
const metrics=takeProfile('check');
assert.equal(metrics.reduce((sum,row)=>sum+row.count,0),8);
assert.equal(metrics.reduce((sum,row)=>sum+row.failed,0),1);
assert.equal(JSON.stringify(metrics).includes('private-fixture-value'),false);
assert.deepEqual(takeProfile('check'),[]);
console.log('PASS profile wrapper preserves values, bind args, native batches, identity, errors and SQL-only metrics');
