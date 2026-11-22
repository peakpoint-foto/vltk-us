import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const modules = process.env.AUDIT_TOOL_MODULES;
if (!modules) throw Error('Set AUDIT_TOOL_MODULES');
const require = createRequire(resolve(modules, '_audit.cjs'));
const WebSocket = require('ws');
const origin = 'https://vltk-web-staging.khoa-vnd92.workers.dev';
const wrangler = require.resolve(resolve(modules, 'wrangler', 'bin', 'wrangler.js'));
if (process.argv.includes('--check-tools')) {
  assert.equal(typeof WebSocket, 'function');
  console.log('PASS staging QA: ws and Wrangler resolved');
  process.exit(0);
}
const slot = Number(process.env.STAGING_QA_SLOT ?? '0');
assert.ok(Number.isInteger(slot) && slot >= 0 && slot <= 2, 'STAGING_QA_SLOT must be 0, 1 or 2');
const characterPath = `/api/nv/${slot}`;
const credentials = [1, 2].map(index => ({
  account: process.env['STAGING_QA_ACCOUNT_' + index],
  password: process.env['STAGING_QA_PASSWORD_' + index],
}));
for (const {account, password} of credentials) {
  assert.ok(/^[a-z0-9_]{3,32}$/.test(account ?? '') && password, 'Set both staging QA accounts and passwords');
}
assert.notEqual(credentials[0].account, credentials[1].account, 'Use distinct staging QA accounts');
const players = [];

async function verifyMovement(player) {
  await api(player, '/api/nhip', {o:slot, s:{z:319,x:100000,y:100}});
  let hero = (await api(player, '/api/toi', undefined, 'GET')).data.nv[slot];
  assert.equal(hero.viTri.x, 100, 'first pulse must use the saved anchor');
  await api(player, '/api/nhip', {o:slot,s:{z:99999,x:100,y:100}}, 'POST', 400);
  const start = hero.srv.vt;
  for (let i = 1; i <= 10; i++) {
    await api(player, '/api/nhip', {o:slot, s:{z:319,x:100+i*600,y:100}});
  }
  hero = (await api(player, '/api/toi', undefined, 'GET')).data.nv[slot];
  const end = hero.srv.vt;
  const allowed = 400 + 1200 * (end.t - start.t) / 1000;
  assert.ok(end.x - start.x <= allowed, 'pulse sequence exceeds server-time movement budget');
  assert.ok(end.credit >= 0 && end.credit <= 400);
  console.log(JSON.stringify({movement:true,account:player.account,distance:end.x-start.x,allowed,elapsedMs:end.t-start.t}));
  // Restore this test character's starting fixture only after checking persisted results.
  query(`UPDATE characters SET data=json_remove(json_set(data,'$.viTri',json('{"z":319,"x":100,"y":100}')),'$.srv.vt') WHERE user_id=(SELECT id FROM users WHERE ten='${player.account}') AND slot=${slot}`);
}

function query(command) {
  const output = execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'DB', '--remote', '--config',
    'backend/wrangler.staging.toml', '--json', '--command', command],
  {encoding:'utf8', windowsHide:true, timeout:60000});
  const result = JSON.parse(output);
  assert.ok(result.every(row => row.success));
  return result[0].results;
}
async function api(player, path, body, method = 'POST', expectedStatus = 200) {
  const response = await fetch(origin + path, {method, signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json', Cookie:player.cookie || ''},
    body:body === undefined ? undefined : JSON.stringify(body)});
  const data = await response.json();
  assert.equal(response.status, expectedStatus, `${path} ${response.status} ${JSON.stringify(data)}`);
  return {response, data};
}
function exchange(player, message, accept = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {player.ws.off('message', receive); reject(Error('QC timeout'));}, 15000);
    function receive(raw) {
      const message = JSON.parse(raw);
      if (message.t !== 'qc' || !accept(message.p)) return;
      clearTimeout(timer); player.ws.off('message', receive); resolve(message.p);
    }
    player.ws.on('message', receive);
    player.ws.send(JSON.stringify(message));
  });
}
async function createPlayer({account, password}, strength) {
  const player = {account};
  players.push(player);
  const login = await api(player, '/api/dang-nhap', {ten:account, mk:password});
  player.cookie = login.response.headers.get('set-cookie').split(';')[0];
  const before = (await api(player, '/api/toi', undefined, 'GET')).data;
  assert.equal(before.nv[slot], null, 'Staging QA requires an empty selected slot');
  player.name = 'Q' + randomBytes(5).toString('hex');
  await api(player, characterPath, {hero:{name:player.name, series:0, sex:'m'}});
  player.created = true;
  // Receipts of earlier runs stay in room_rewards (the character is deleted, the receipts are not), so every query below
  // identifies this run's fixture by its character id; characters.id is AUTOINCREMENT, so an id is never reused.
  player.characterId = Number(query(`SELECT id FROM characters WHERE user_id=(SELECT id FROM users WHERE ten='${account}') AND slot=${slot}`)[0]?.id);
  assert.ok(Number.isInteger(player.characterId) && player.characterId > 0, 'Fixture character id not found');
  query(`UPDATE characters SET data=json_set(data,'$.viTri',json('{"z":319,"x":100,"y":100}'),'$.attr.str',${strength},'$.lvl',75) WHERE user_id=(SELECT id FROM users WHERE ten='${player.account}') AND slot=${slot}`);
  await verifyMovement(player);
  player.ws = new WebSocket(origin.replace('https:', 'wss:') + '/api/ws?zone=319',
    {handshakeTimeout:15000, headers:{Cookie:player.cookie, Origin:origin}});
  await new Promise((resolve, reject) => {player.ws.once('open', resolve); player.ws.once('error', reject);});
  player.ws.send(JSON.stringify({t:'vao', o:slot, zone:319}));
  player.initial = await exchange(player, {t:'qcVao'});
  return player;
}

let failure;
try {
  const quiet = await createPlayer(credentials[0], 10);
  assert.equal(quiet.initial.chu, quiet.name, 'another owner occupies staging QC');
  const final = await createPlayer(credentials[1], 100000000);
  const oldIds = new Set(quiet.initial.q.map(row => row[0]));
  const spawned = await exchange(quiet, {t:'qcSinh', ds:[[588,1,0,1,100,100,0,0]]});
  const mob = spawned.q.find(row => !oldIds.has(row[0]));
  assert.ok(mob);
  const damaged = await exchange(quiet, {t:'qcd', d:[[mob[0],1]]});
  const hp = damaged.hp.find(row => row[0] === mob[0])[1];
  assert.ok(hp > 0 && hp < mob[4]);
  quiet.ws.terminate();
  const deadline = Date.now() + 20000;
  while (query(`SELECT COUNT(*) n FROM ws_so WHERE user_id=(SELECT id FROM users WHERE ten='${quiet.account}')`)[0].n) {
    if (Date.now() > deadline) throw Error('Disconnected socket lease remains');
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  await exchange(final, {t:'qcd', d:[[mob[0],1]]}, state => !state.q.some(row => row[0] === mob[0]));
  // The next request on this socket waits for publication from the preceding kill.
  const state = await exchange(final, {t:'qcVao'});
  assert.ok(!state.q.some(row => row[0] === mob[0]));
  const receipts = query(`SELECT u.ten,r.exp,r.claimed FROM room_rewards r JOIN users u ON u.id=r.user_id WHERE r.character_id IN (${quiet.characterId},${final.characterId}) AND r.slot=${slot} ORDER BY u.ten`);
  assert.equal(receipts.length, 2);
  assert.ok(receipts.every(row => row.exp > 0 && row.claimed === 0));
  for (const player of players) {
    const expected = receipts.find(row => row.ten === player.account).exp;
    for (let i = 0; i < 2; i++) {
      await api(player, '/api/nhip', {o:slot, s:null});
      const hero = (await api(player, '/api/toi', undefined, 'GET')).data.nv[slot];
      assert.equal(hero.exp, expected);
    }
  }
  console.log(JSON.stringify({passed:true, receipts, mob:mob[0], checks:['disconnected contribution published before pulse','both players claim exactly once']}));
} catch (error) {failure = error;}
finally {
  const errors = failure ? [failure] : [];
  for (const player of players) {
    player.ws?.terminate();
    if (player.created) {
      try {
        const readSlot = async () => (await api(player, '/api/toi', undefined, 'GET')).data.nv[slot];
        assert.equal((await readSlot())?.name, player.name, 'Fixture character changed before cleanup');
        try {await api(player, '/api/nhip', {o:slot, s:null});} catch (error) {errors.push(error);}
        await api(player, characterPath, undefined, 'DELETE');
        assert.equal(await readSlot(), null, 'Fixture slot still occupied after cleanup');
        console.log('PASS removed test character', player.account);
      } catch (error) {errors.push(error);}
    }
    if (player.cookie) {
      try {await api(player, '/api/dang-xuat', {});} catch (error) {errors.push(error);}
    }
  }
  if (errors.length) throw new AggregateError(errors, 'Contributor test or cleanup failed');
}
