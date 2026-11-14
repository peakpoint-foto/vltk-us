"""Independent prepared amounts/RNG/time oracle + separately verified draft APIs."""
from fractions import Fraction
import importlib.util
import json
from pathlib import Path
import random
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
ENGINE = ROOT.parents[1] / 'server clone/server1/jx_linux_y'
sys.path.insert(0, str(ROOT / 'tools/audit'))
import native_pve_self_award as source


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


NUMERIC = load('self_numeric_oracle', ROOT / 'backend/test/native-pve-self-exp.py')
ROUND = load('fraction_round_oracle', ROOT / 'backend/test/native-pve-exp.py')


def plan(patch, raw, target):
    s = patch['root']
    if raw <= 0 or s['action'] in [10, 21] or not s['fightMode']:
        return dict(accepted=False, playerExp=0, partnerExp=0)
    wrap, divide = NUMERIC.wrap, NUMERIC.divide
    player = NUMERIC.player_exp(raw, s['level'], target)
    factor = wrap(100 + s['skillExpBonus'])
    skill = wrap(divide(player, 100) * factor) if player > 5000000 else divide(wrap(player * factor), 100)
    partner = 0
    if patch['index'] == 0 and patch['callOut'] and patch['className'] == 'KFightPartner' and not patch['missingNpc']:
        level = patch['partnerLevel']
        owner_level = level if patch['ownerless'] else s['level']
        gap = abs(level - target)
        if level - owner_level <= 2:
            if gap <= 5:
                partner = max(1, raw)
            elif gap > 50:
                partner = max(1, divide(raw, 20))
            else:
                cw = s['controlWord']
                precision, mode = {0:24,2:53,3:64}[(cw>>8)&3], (cw>>10)&3
                term = ROUND.rounded(Fraction(gap-5)*Fraction.from_float(-0.0211), precision, mode)
                coefficient = ROUND.rounded(term+1, precision, mode)
                number = int(ROUND.rounded(coefficient*raw, precision, mode))
                partner = max(1, number if -2**31 <= number < 2**31 else -2**31)
    seed = s['rngSeed']
    def enhance(value):
        nonlocal seed
        bound = (s['points'][1]-s['points'][0]) % 2**32
        roll = 0
        if bound:
            seed = (seed*3877+29573) % 2**32
            roll = seed % bound
        return NUMERIC.enhanced(value, s['percent'], s['points'], roll)
    if s['botEnabled'] and s['botStarted'] and s['botMode']&4:
        player = max(1, divide(player, 10))
        partner = max(1, divide(partner, 10)) if partner > 0 else 0
    else:
        player = enhance(player)
        partner = enhance(partner) if partner > 0 else 0
    if not s['worldFlags']&4:
        if s['timeState'] == 1:
            player = divide(player, 2)
        elif s['timeState'] == 2:
            player = 0
    return dict(accepted=True, skillAmount=skill, playerExp=player, partnerExp=partner, finalSeed=seed)


class SelfAwardTests(unittest.TestCase):
    def test_source_evidence_exact_match(self):
        source.compile_evidence(ENGINE, ROOT / 'docs/AUDIT-ECONOMY-20261113/native-self-award-evidence.json', check=True)

    def test_readonly_hash_and_output_guards(self):
        with patch.object(source.self_exp, 'hash_file', return_value='0'*64):
            with self.assertRaises(ValueError):
                source.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'worktree'):
            source.compile_evidence(ENGINE, ROOT.parent / 'forbidden-self-award.json')
        with tempfile.TemporaryDirectory(prefix='b23-source-', dir=ROOT / 'backend/test') as temp:
            output = Path(temp) / 'evidence.json'
            source.compile_evidence(ENGINE, output)
            output.write_text('{}', encoding='ascii')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                source.compile_evidence(ENGINE, output, check=True)
            self.assertEqual(output.read_text(), '{}')

    def test_complete_sequence_with_independent_prepared_amounts(self):
        rng = random.Random(0xb2302026)
        profiles = [0x7f | pc<<8 | rc<<10 for pc in [0,2,3] for rc in range(4)]
        cases = []
        for index in range(1200):
            root = dict(level=rng.randint(1,200), action=rng.choice([0,0,0,10,21]), fightMode=rng.choice([0,1,1,1]), skillExpBonus=rng.choice([-120,0,10,100,2147483647]),
                        botEnabled=rng.randrange(2), botStarted=rng.randrange(2), botMode=rng.choice([0,4,5]), percent=rng.choice([-200,0,50,100,2147483647]), points=rng.choice([[0,0],[5,12],[-9,9],[10,-10]]), worldFlags=rng.choice([0,4]), timeState=rng.choice([0,1,2,9]), rngSeed=rng.randrange(2**32), controlWord=rng.choice(profiles), dailyExp=rng.choice([0,80,100]), maxDailyExp=rng.choice([0,100,10000]), lastDay=rng.choice([1,2]), teamEnabled=rng.randrange(2), tongEnabled=rng.randrange(2), rebirth=rng.choice([0,1,6,255]))
            case_patch = dict(root=root, experience=str(rng.choice([-900,0,990,1000,9007199254740993])), nextLevelExp=str(rng.choice([1000,9007199254741993])), skillExperience=rng.choice([0,90,100]),
                              partnerLevel=rng.randint(1,100), partnerExperience=rng.choice([0,90]), className=rng.choice(['KFightPartner','KFightPartner','KPartner']), ownerless=rng.randrange(3)==0, missingNpc=rng.randrange(9)==0, index=rng.choice([-1,0,0,0,3]), callOut=rng.randrange(2))
            raw, target = rng.choice([-1,0,1,20,1000,5000000,5000001,10000000]), rng.randint(1,200)
            cases.append(dict(patch=case_patch, raw=raw, target=target, plan=plan(case_patch,raw,target)))
        result = subprocess.run(['node','--import','./backend/test/register.mjs','backend/test/pve-native-self-award-oracle.mjs'], input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT, timeout=90)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), dict(completeSelfAwardCases=len(cases)))
        print(result.stdout)


if __name__ == '__main__':
    unittest.main()
