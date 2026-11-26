// Test adapter using the declared schema only. Missing columns/tables are errors.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
export function makeStrictDB(schemaPath) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(schemaPath,'utf8').replace(/^\uFEFF/,''));
  const execute = (query, args) => {
    const result = sql.prepare(query).run(...args);
    return { success: true, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };   // như D1 thật: lệnh ghi trả success:true
  };
  const statement = (query, args=[]) => ({
    bind: (...values) => statement(query,values),
    first: async column => { const row=sql.prepare(query).get(...args)||null; return column && row ? row[column] : row; },
    all: async () => ({results:sql.prepare(query).all(...args)}),
    run: async () => execute(query,args),
    _sql:query,_args:args,
  });
  return { raw:sql, prepare:statement, exec:async query=>sql.exec(query), batch:async commands=>{
    sql.exec('BEGIN');
    try { const result=commands.map(c=>/^\s*(SELECT|PRAGMA)\b/i.test(c._sql)?{results:sql.prepare(c._sql).all(...c._args)}:execute(c._sql,c._args)); sql.exec('COMMIT'); return result; }
    catch(e) {sql.exec('ROLLBACK');throw e;}
  }};
}
