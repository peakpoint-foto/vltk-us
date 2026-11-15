import assert from 'node:assert/strict';
import test from 'node:test';

const load = () => import('../src/realm-policy.js');

test('realm is fixed by server configuration and cannot be guessed', async () => {
  const {realmPolicy} = await load();
  for (const env of [{}, {REALM_ID:''}, {REALM_ID:'CTC'}, {REALM_ID:'unknown'}, {REALM_ID:['ctc']}]) {
    assert.throws(() => realmPolicy(env), /realm-config/);
  }
  assert.equal(realmPolicy({REALM_ID:'ctc',realm:'phlt'}).realmId, 'ctc');
});
test('both immutable profiles keep currency and reward rules separate', async () => {
  const {realmPolicy} = await load();
  const ctc = realmPolicy({REALM_ID:'ctc'}), phlt = realmPolicy({REALM_ID:'phlt'});
  assert.equal(ctc.exchange.goldPerXu, 5_000_000);
  assert.equal(ctc.exchange.weeklyLimit, 70);
  assert.equal(ctc.exchange.minimumAccountAgeMs, 72*3600_000);
  assert.equal(phlt.exchange, null);
  assert.equal(ctc.expMultiplier, 1); assert.equal(phlt.expMultiplier, 2);
  assert.equal(ctc.greenOpportunities, 1); assert.equal(phlt.greenOpportunities, 2);
  assert.equal(ctc.marketTaxPercent, 10); assert.equal(phlt.marketTaxPercent, 10);
  assert.throws(() => {ctc.exchange.weeklyLimit = 999;}, TypeError);
  assert.throws(() => {phlt.mintSources.push('gift');}, TypeError);
});
test('mint permissions never permit farm rewards to become PHLT xu', async () => {
  const {realmPolicy,assertMintAllowed} = await load();
  const ctc=realmPolicy({REALM_ID:'ctc'}), phlt=realmPolicy({REALM_ID:'phlt'});
  assert.doesNotThrow(() => assertMintAllowed(ctc,'exchange'));
  assert.doesNotThrow(() => assertMintAllowed(phlt,'donation'));
  for (const source of ['exchange','login','activity','dismantle','gift','admin','unknown']) {
    assert.throws(() => assertMintAllowed(phlt,source), /mint-forbidden/);
  }
  for (const source of ['login','activity','dismantle','gift','admin']) {
    assert.throws(() => assertMintAllowed(ctc,source), /mint-forbidden/);
  }
});
test('VN day and Monday week change at 17:00 UTC, not midnight UTC', async () => {
  const {periodKeyVN} = await load();
  assert.deepEqual(periodKeyVN(Date.parse('2026-11-15T16:59:59Z')), {day:'2026-11-15',week:'2026-11-09'});
  assert.deepEqual(periodKeyVN(Date.parse('2026-11-15T17:00:00Z')), {day:'2026-11-16',week:'2026-11-16'});
  assert.deepEqual(periodKeyVN(Date.parse('2026-11-14T17:00:00Z')), {day:'2026-11-15',week:'2026-11-09'});
  for (const bad of [NaN, Infinity, -1, '2026-11-14', null, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => periodKeyVN(bad), /period-time/);
  }
});
test('MVP activities are an explicit allowlist, not missing flags defaulting open', async () => {
  const {realmPolicy,assertActivityAllowed} = await load();
  for (const realm of ['ctc','phlt']) {
    const p=realmPolicy({REALM_ID:realm});
    for (const route of ['nhip','do','cho','giao-dich','doi','nhiem-vu']) assert.doesNotThrow(() => assertActivityAllowed(p,route));
    for (const route of ['npc-vang','thuong-dn','cong-thanh','tu-lam','invented']) assert.throws(() => assertActivityAllowed(p,route), /activity-disabled/);
  }
});
