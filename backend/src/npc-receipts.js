// NPC exchange receipts: one durable row per executed operation, inserted in the
// same batch as the character CAS. An identical request that arrives again after
// the response was lost therefore ends on the recorded outcome instead of
// charging the same inputs twice.
import {chanNT} from './nguyentu.js';
import {itemData} from './item-data.js';

export const NPC_RECEIPTS_TABLE = `CREATE TABLE IF NOT EXISTS npc_receipts (
  kind TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
  character_id INTEGER NOT NULL,
  fingerprint TEXT NOT NULL,
  ket TEXT NOT NULL,
  luc TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (kind,user_id,slot,character_id,fingerprint)
)`;

const ready = new WeakMap();
export function npcReceiptSchema(raw) {
  let pending = ready.get(raw);
  if (!pending) {
    pending = (async () => { await raw.prepare(NPC_RECEIPTS_TABLE).run(); })();
    ready.set(raw, pending);
    pending.catch(() => ready.delete(raw));
  }
  return pending;
}

// Operation identity: the action the client asked for plus the exact inputs it
// selected (local UID and full stack identity, so a retry cannot match a
// different item that happens to reuse the UID).
export const npcIntent = (viec, params, inputs) => JSON.stringify({
  viec,
  params: params && typeof params === 'object' ? params : {},
  inputs: (inputs || []).map((item) => item ? {u: item.u, n: item.n, data: itemData(item)} : null),
});

export async function docBienLai(raw, khoa) {
  await npcReceiptSchema(raw);
  const row = await raw.prepare('SELECT ket FROM npc_receipts WHERE kind = ? AND user_id = ? AND slot = ? AND character_id = ? AND fingerprint = ?')
    .bind(khoa.kind, khoa.uid, khoa.slot, khoa.characterId, khoa.fingerprint).first();
  return row ? row.ket : null;
}

export const lenhBienLai = (raw, khoa, ket) => raw.prepare('INSERT INTO npc_receipts(kind,user_id,slot,character_id,fingerprint,ket) VALUES(?,?,?,?,?,?)')
  .bind(khoa.kind, khoa.uid, khoa.slot, khoa.characterId, khoa.fingerprint, ket);

export const trungBienLai = (error) => /UNIQUE constraint failed|PRIMARY KEY/i.test(String(error && error.message));

export const luuBienLai = (raw, khoa, ket) => [lenhBienLai(raw, khoa, ket), chanNT(raw)];
