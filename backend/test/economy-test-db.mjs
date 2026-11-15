import {DatabaseSync} from 'node:sqlite';

// Strict SQL adapter: no auto-created tables/columns and no swallowed errors.
export function strictDB() {
  const sqlite = new DatabaseSync(':memory:');
  const statement = (sql,args=[]) => ({
    bind: (...values) => statement(sql,values),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({results:sqlite.prepare(sql).all(...args)}),
    run: async () => {const r=sqlite.prepare(sql).run(...args);return {meta:{changes:r.changes,last_row_id:Number(r.lastInsertRowid)}};},
    sql,args,
  });
  const db = {
    sqlite, failAfter:null, beforeBatch:null,
    prepare: sql => statement(sql),
    exec: async sql => sqlite.exec(sql),
    async batch(statements) {
      if (db.beforeBatch) {const hook=db.beforeBatch;db.beforeBatch=null;hook();}
      sqlite.exec('BEGIN');
      try {
        const out=[];
        for (let i=0;i<statements.length;i++) {
          const s=statements[i],r=sqlite.prepare(s.sql).run(...s.args);
          out.push({meta:{changes:r.changes,last_row_id:Number(r.lastInsertRowid)}});
          if (db.failAfter===i) throw Error('injected-batch-failure');
        }
        sqlite.exec('COMMIT');return out;
      } catch (error) {sqlite.exec('ROLLBACK');throw error;}
    },
  };
  return db;
}
