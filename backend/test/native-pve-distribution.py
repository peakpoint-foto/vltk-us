"""Pinned native weight planner and independent signed integer/state oracle."""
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
    spec = importlib.util.spec_from_file_location('native_pve_distribution', ROOT / 'tools/audit/native_pve_distribution.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NativeDistributionTests(unittest.TestCase):
    def test_function_and_output_layout_pins(self):
        result = api().extract(ENGINE)
        self.assertEqual(result['baseEvidenceSha256'], 'df1ab2ae99a7f7b653c4873e1a856470f9ff53b9ad447204ebbbb31e88bf7c5a')
        self.assertEqual(result['functions']['distribution']['parameters'], ['this', 'DistributeInfo', 'nBonusPlan'])
        self.assertEqual(result['layout'], {'bytes': 224, 'groups': 3, 'groupBytes': 72, 'memberSlots': 8, 'memberBytes': 8, 'root': {'cDistribute': 0, 'nTotalBonus': 216, 'nTotalPlayerCount': 220}, 'group': {'cBonusData': 0, 'sTeamPlayerCount': 64, 'nTeamId': 68}, 'member': {'nPlayerIndex': 0, 'nBonusRate': 4}})
        rows = {r['address']: r for r in result['functions']['distribution']['instructions']}
        self.assertEqual(rows['0x80b2c48']['instruction'], 'cmp eax, 0xfffff')
        self.assertEqual(rows['0x80b2c3f']['target'], '_ZN7KNpcSet17GetDistanceSquareEii')
        self.assertEqual(rows['0x80b2f44']['instruction'], 'idiv dword ptr [ebp - 0x5c]')

    def test_engine_and_output_guards(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-distribution.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='distribution-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native distribution evidence'):
                module.compile_evidence(ENGINE, output, True)
        finally:
            output.unlink()

    def test_js_matches_independent_integer_planner(self):
        wrap = lambda x: ctypes.c_int32(x).value
        def divide(a, b):
            return (abs(a) // b) * (-1 if a < 0 else 1)
        def oracle(state, bonus, context):
            players = {p['id']: p for p in context['players']}
            teams = {t['id']: t for t in context['teams']}
            groups = [{'teamId': 0, 'members': []} for _ in range(3)]
            total, count = 0, 0
            for position, entry in enumerate(state['entries']):
                owner = entry['player']
                if not owner:
                    continue
                source = players[owner]
                if source['teamFlag'] and source['teamId'] >= 0:
                    team_id = source['teamId']
                    groups[position]['teamId'] = team_id
                    team = teams[team_id]
                    eligible = [p for p in [team['captain'], *team['members']] if p and 0 <= players[p]['distance'] <= 1048575]
                    if not eligible:
                        continue
                    common = divide(wrap(wrap(100 - bonus) * entry['damage']), 100)
                    extra = divide(wrap(bonus * entry['damage']), 100)
                    shares = []
                    for recipient in eligible:
                        weight = divide(entry['damage'], len(eligible)) if recipient == owner and bonus == 0 else wrap(divide(common, len(eligible)) + (extra if recipient == owner else 0))
                        shares.append((recipient, weight))
                else:
                    team_id = -1
                    groups[position]['teamId'] = -1
                    shares = [(owner, divide(wrap(entry['damage'] * 100), 100))]
                for recipient, weight in shares:
                    if weight <= 0:
                        continue
                    total = wrap(total + weight)
                    for group in groups:
                        if group['teamId'] != team_id:
                            continue
                        existing = next((m for m in group['members'] if m['player'] == recipient), None)
                        if existing:
                            existing['weight'] = wrap(existing['weight'] + weight)
                            break
                        if team_id == -1 and group['members']:
                            continue
                        group['members'].append({'player': recipient, 'weight': weight})
                        count += 1
                        break
            return {'groups': groups, 'totalWeight': total, 'totalRecipients': count}
        rng = random.Random(112580)
        cases = []
        for i in range(5000):
            players = [{'id': p, 'teamFlag': 1 if i % 3 != 1 else 0, 'teamId': 0 if i % 3 != 1 else -1, 'distance': rng.choice([-1, 0, 100, 1048575, 1048576])} for p in range(1, 9)]
            teams = [{'id': 0, 'captain': 1, 'members': [2, 3, 4, 5, 6, 7, 8]}] if i % 3 != 1 else []
            if i % 3 == 2:
                players[1]['teamId'] = players[2]['teamId'] = 1
                teams = [{'id': 0, 'captain': 1, 'members': [4, 5, 6, 7, 8, 0, 0]}, {'id': 1, 'captain': 2, 'members': [3, 0, 0, 0, 0, 0, 0]}]
            state = {'npcIndex': 12, 'entries': [{'player': p, 'damage': rng.randint(-2147483648, 2147483647), 'ticks': 1200} if rng.randrange(2) else {'player': 0, 'damage': 0, 'ticks': 0} for p in range(1, 4)]}
            cases.append([state, rng.choice([-2147483648, -100, 0, 20, 50, 100, 200, 2147483647]), {'players': players, 'teams': teams}])
        script = "import{readFileSync}from'node:fs';import{nativeDistributionPlan}from " + json.dumps((ROOT / 'backend/src/pve-native-distribution.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(x.map(v=>nativeDistributionPlan(...v))));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, timeout=20, check=True)
        self.assertEqual(json.loads(result.stdout), [oracle(*case) for case in cases])
        print(json.dumps({'independentDistributionOracleCases': len(cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
