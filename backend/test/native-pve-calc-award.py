"""Independent signed x87 amounts and seeded live full-scene composition checks."""
import importlib.util
import json
from pathlib import Path
import random
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('calc_fraction_oracle', ROOT / 'backend/test/native-pve-exp.py')
FRACTION = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(FRACTION)


class CalcAwardOracle(unittest.TestCase):
    def test_signed_maximum_fraction_oracle_all_profiles(self):
        rng = random.Random(0xb27001)
        profiles = [63 | (pc << 8) | (rc << 10) for pc in [0, 2, 3] for rc in range(4)]
        cases = [[rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), profiles[i % 12]] for i in range(12000)]
        cases += [[exp, damage, life, profile] for exp, damage, life in [(0, 0, 0), (1, 1, 0), (-1, -1, 0), (2147483647, -2147483648, -1), (-2147483648, -2147483648, -2147483648), (1, 1, -2147483648), (10, 7, -10), (10, -7, -10)] for profile in profiles]
        script = "import{readFileSync}from'node:fs';import{nativeExpShareWord}from './backend/src/pve-native-exp.js';console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(x=>nativeExpShareWord(...x))));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT, timeout=30, check=True)
        expected = [-2147483648 if case[2] == 0 else FRACTION.share(*case) for case in cases]
        self.assertEqual(json.loads(result.stdout), expected)
        print(json.dumps({'signedCalcExpFractionCases': len(cases)}))

    def test_complete_live_selection_and_award_composition(self):
        rng = random.Random(0xb27002)
        cases = []
        for _ in range(240):
            count = rng.randint(1, 8)
            players = [dict(teamFlag=rng.choice([0, 1]), teamId=0, level=rng.choice([1, 30, 99, 199, 200]), action=rng.choice([0, 0, 10, 21]), fightMode=rng.choice([0, 1, 1]), subworld=rng.randrange(2), regionIndex=rng.randrange(2), mapX=rng.choice([0, 1, 31, 32, 33]), mapY=0, offX=rng.choice([-1, 0, 1, 1023]), offY=0) for _ in range(count)]
            entries = [dict(player=i + 1, damage=rng.choice([0, 1, 20, 50, 100]), ticks=1200) if i < count and rng.randrange(4) else dict(player=0, damage=0, ticks=0) for i in range(3)]
            inactive = []
            if rng.randrange(5) == 0:
                entries[0] = dict(player=99, damage=50, ticks=1200)
                inactive = [dict(id=99, npcIndex=0, teamFlag=rng.choice([0, 1]), teamId=0)]
            cases.append(dict(players=players, entries=entries, inactive=inactive, seed=rng.randrange(2**32), attacker=rng.choice([0, 1, count, 99]), experience=rng.choice([1, 1000, 10000]), maximum=rng.choice([1, 100, 1000]), mutate=bool(rng.randrange(2))))
        result = subprocess.run(['node', '--import', './backend/test/register.mjs', 'backend/test/pve-native-calc-award-oracle.mjs'], input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT, timeout=180)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), {'completeCalcAwardCases': len(cases)})
        print(result.stdout)


if __name__ == '__main__':
    unittest.main()
