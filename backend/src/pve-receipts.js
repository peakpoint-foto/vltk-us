// One durable receipt per PvE death (A1 contract): the death id is the primary
// key, publication is insert-or-ignore and every insert is read back so a
// divergent row can never be mistaken for a successful credit.
import {PveWorldError} from './pve-world.js';
import {killCanThiet} from './gioihan.js';
import EXP_TABLE from './exp-table.json';

export const PVE_RECEIPT_KIND = 'pveDeath';
export const PVE_RECEIPTS_TABLE = `CREATE TABLE IF NOT EXISTS pve_receipts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  account TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL,
  character_id INTEGER NOT NULL,
  zone INTEGER NOT NULL,
  kn INTEGER NOT NULL CHECK(typeof(kn) = 'integer' AND kn >= 0),
  at INTEGER NOT NULL CHECK(typeof(at) = 'integer' AND at >= 0),
  payload TEXT NOT NULL,
  claimed_at INTEGER CHECK(claimed_at IS NULL OR (typeof(claimed_at) = 'integer' AND claimed_at >= 0))
)`;

const positive = value => Number.isSafeInteger(value) && value > 0;
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
const mismatch = () => { throw new PveWorldError('Biên lai hạ sát không khớp — cần đối soát', 'pve-receipt-mismatch', 503); };

export function pveKillExp(level) {
  const lvl = Math.max(1, Number(level) || 1);
  const need = Number(EXP_TABLE[Math.min(lvl - 1, EXP_TABLE.length - 1)]) || 1e9;
  return Math.max(1, Math.round(need / killCanThiet(lvl)));
}

// Deterministic receipt content. `at` is assigned once, on first publication,
// so a replay compares the same payload and returns the stored row.
export function pveDeathReceipt(death, owner, account) {
  if (!death || death.v !== 1 || death.state !== 'observed' || typeof death.id !== 'string' || !death.id) mismatch();
  if (!owner || !positive(owner.uid) || !nonnegative(owner.slot) || !positive(owner.characterId) || !nonnegative(owner.zone)) mismatch();
  if (typeof account !== 'string' || !account) mismatch();
  if (!death.facts || !positive(death.facts.level)) mismatch();
  const payload = JSON.stringify([PVE_RECEIPT_KIND, death.id, account, owner.uid, owner.slot, owner.characterId, owner.zone, death.facts.spawn, death.facts.tpl, death.facts.level, death.facts.series]);
  return { id: death.id, kind: PVE_RECEIPT_KIND, account, owner: { ...owner }, zone: owner.zone, kn: pveKillExp(death.facts.level), payload };
}

const view = row => ({ id: row.id, kind: row.kind, account: row.account, owner: { uid: row.user_id, slot: row.slot, characterId: row.character_id, zone: row.zone }, zone: row.zone, kn: row.kn, at: row.at });

export async function publishPveReceipt(db, { death, owner, account, at = Date.now() }) {
  const receipt = pveDeathReceipt(death, owner, account);
  await db.prepare('INSERT OR IGNORE INTO pve_receipts (id, kind, account, user_id, slot, character_id, zone, kn, at, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(receipt.id, receipt.kind, receipt.account, receipt.owner.uid, receipt.owner.slot, receipt.owner.characterId, receipt.zone, receipt.kn, at, receipt.payload).run();
  const row = await db.prepare('SELECT id, kind, account, user_id, slot, character_id, zone, kn, at, payload FROM pve_receipts WHERE id = ?').bind(receipt.id).first();
  if (!row || row.id !== receipt.id || row.kind !== receipt.kind || row.account !== receipt.account
    || row.user_id !== receipt.owner.uid || row.slot !== receipt.owner.slot || row.character_id !== receipt.owner.characterId
    || row.zone !== receipt.zone || row.kn !== receipt.kn || row.payload !== receipt.payload) mismatch();
  return view(row);
}

export async function readPveReceipt(db, id) {
  const row = await db.prepare('SELECT id, kind, account, user_id, slot, character_id, zone, kn, at, payload FROM pve_receipts WHERE id = ?').bind(id).first();
  return row ? view(row) : null;
}
