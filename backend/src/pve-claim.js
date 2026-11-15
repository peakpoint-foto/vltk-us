// Claim unclaimed PvE death receipts once, under the character CAS.
// The character update is the first statement of the batch, so a stale ver
// aborts the whole batch (chayNT raises XungDot) and the caller retries; each
// receipt is marked inside the same batch and re-checked with chanNT, so a
// replayed claim can never credit twice.
import {chayNT,chanNT} from './nguyentu.js';
import {congExp} from './thuong.js';
import {PveWorldError} from './pve-world.js';
import {ensurePveSchema} from './pve-schema.js';

export const PVE_CLAIM_LIMIT = 64;

export async function claimPveReceipts(env, uid, slot, { row, now = Date.now() } = {}) {
  const raw = env.DB.raw;
  await ensurePveSchema(raw);
  const current = row || await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(uid, slot).first();
  if (!current) throw new PveWorldError('Chưa có nhân vật', 'pve-claim', 409);
  const hero = JSON.parse(current.data), ver = Number(current.ver) || 0;
  const page = await raw.prepare('SELECT id, kn FROM pve_receipts WHERE user_id = ? AND slot = ? AND character_id = ? AND claimed_at IS NULL ORDER BY at, id LIMIT ?')
    .bind(uid, slot, current.id, PVE_CLAIM_LIMIT).all();
  const receipts = Array.isArray(page?.results) ? page.results : [];
  if (!receipts.length) return { hero, ver, claimed: 0, kn: 0, receipts: [], replayed: true };

  const commands = [];
  let kn = 0;
  const ids = [];
  for (const receipt of receipts) {
    if (!Number.isSafeInteger(receipt.kn) || receipt.kn < 0) throw new PveWorldError('Biên lai không hợp lệ — cần đối soát', 'pve-receipt', 503);
    congExp(hero, receipt.kn);
    kn += receipt.kn;
    ids.push(receipt.id);
    commands.push(
      raw.prepare('UPDATE pve_receipts SET claimed_at = ? WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed_at IS NULL').bind(now, receipt.id, uid, slot, current.id),
      chanNT(raw),
    );
  }
  commands.unshift(raw.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND ver = ? AND id = ?").bind(JSON.stringify(hero), uid, slot, ver, current.id));
  // Abort the whole batch when the character CAS matches no row, before any
  // receipt can be marked claimed.
  commands.splice(1, 0, chanNT(raw));
  await chayNT(raw, commands);
  return { hero, ver: ver + 1, claimed: ids.length, kn, receipts: ids, replayed: false };
}
