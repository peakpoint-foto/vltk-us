"""Native contribution source pins and independent state-transition oracle."""
import ctypes
import importlib.util
import json
from pathlib import Path
import random
import subprocess
import tempfile
import unittest
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[2]
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')


def api():
    spec = importlib.util.spec_from_file_location('native_pve_contribution', ROOT / 'tools/audit/native_pve_contribution.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NativeContributionTests(unittest.TestCase):
    def test_pinned_functions_and_layouts(self):
        result = api().extract(ENGINE)
        self.assertEqual(result['functions']['add']['parameters'], ['this', 'nPlayerIdx', 'nDamage'])
        self.assertEqual(result['ledger'], {'bytes': 40, 'npcOffset': 0, 'slotsOffset': 4, 'slots': 3, 'entryBytes': 12, 'members': {'m_nAttackIdx': 0, 'm_nTotalDamage': 4, 'm_nTime': 8}})
        self.assertEqual(result['player'], {'bytes': 165956, 'm_nIndex': '0x20404', 'm_cTeam': '0x25ca8'})
        self.assertEqual(result['teamPlayer'], {'bytes': 56, 'm_nFlag': 0, 'm_nID': 4})
        self.assertEqual(result['team'], {'symbol': 'g_Team', 'address': '0x88aa620', 'bytes': 57600, 'stride': 48, 'captainOffset': 8})
        rows = {r['address']: r['instruction'] for r in result['functions']['add']['instructions']}
        self.assertEqual(rows['0x80b283d'], 'mov dword ptr [eax + 0xc], 0x4b0')
        self.assertEqual(rows['0x80b2857'], 'add dword ptr [eax + 8], edx')

    def test_engine_guards_and_stale_output(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-contribution.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='contribution-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native contribution evidence'):
                module.compile_evidence(ENGINE, output, True)
        finally:
            output.unlink()

    def test_js_matches_independent_state_oracle(self):
        wrap = lambda x: ctypes.c_int32(x).value
        def add(state, kind, owner, amount):
            result = json.loads(json.dumps(state))
            if kind != 0 or not 1 <= owner <= 1199:
                return result
            entries = result['entries']
            index = next((i for i, x in enumerate(entries) if x['player'] == owner), None)
            if index is None:
                index = next((i for i, x in enumerate(entries) if x['player'] == 0), None)
                if index is None:
                    return result
                entries[index] = {'player': owner, 'damage': amount, 'ticks': 1200}
            else:
                entries[index]['damage'] = wrap(entries[index]['damage'] + amount)
                entries[index]['ticks'] = 1200
            return result
        def active(state, kind):
            result = json.loads(json.dumps(state))
            if kind == 0:
                for i, x in enumerate(result['entries']):
                    if x['player']:
                        x['ticks'] -= 1
                        if x['ticks'] <= 0:
                            result['entries'][i] = {'player': 0, 'damage': 0, 'ticks': 0}
            return result
        def owner(player, npc, flag, captain, captain_npc):
            if not 1 <= player <= 1199 or npc <= 0:
                return 0
            if flag:
                return captain if 1 <= captain <= 1199 and captain_npc > 0 else 0
            return player
        def amount(life, damage):
            return damage if wrap(life - damage) > 0 else life
        rng = random.Random(112770)
        data = {key: [] for key in ['add', 'active', 'owner', 'amount']}
        for i in range(5000):
            entries = []
            for player in range(1, 4):
                entries.append({'player': player, 'damage': rng.randint(-2147483648, 2147483647), 'ticks': rng.randint(1, 1200)} if rng.randrange(2) else {'player': 0, 'damage': 0, 'ticks': 0})
            state = {'npcIndex': rng.randint(0, 10000), 'entries': entries}
            data['add'].append([state, i % 3, rng.randint(-1, 5), rng.randint(-2147483648, 2147483647)])
            data['active'].append([state, i % 3])
            data['owner'].append([rng.randint(-1, 1201), rng.randint(-1, 5), i % 2, rng.randint(-1, 1201), rng.randint(-1, 5)])
            data['amount'].append([rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647)])
        script = "import{readFileSync}from'node:fs';import{nativeContributionAdd,nativeContributionActive,nativeContributionOwner,nativeContributionDamage}from " + json.dumps((ROOT / 'backend/src/pve-native-contribution.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify({add:x.add.map(v=>nativeContributionAdd(...v)),active:x.active.map(v=>nativeContributionActive(...v)),owner:x.owner.map(v=>nativeContributionOwner(...v)),amount:x.amount.map(v=>nativeContributionDamage(...v))}));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(data), text=True, capture_output=True, timeout=20, check=True)
        actual = json.loads(result.stdout)
        for key, fn in [('add', add), ('active', active), ('owner', owner), ('amount', amount)]:
            self.assertEqual(actual[key], [fn(*case) for case in data[key]], key)
        print(json.dumps({'independentContributionOracleCases': sum(map(len, data.values()))}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
