"""Independent integer/Fraction oracles for AddSelfExp numeric dependencies."""
import ctypes
from fractions import Fraction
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


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def api():
    return load('native_pve_self_exp', ROOT / 'tools/audit/native_pve_self_exp.py')


wrap = lambda value: ctypes.c_int32(value).value


def divide(a, b):
    return (abs(a) // b) * (-1 if a < 0 else 1)


def player_exp(exp, own, target):
    if own > 99:
        return 1 if target <= 89 else max(1, exp)
    difference = wrap(own - target)
    if difference <= -55:
        value = exp if difference <= -70 else divide(wrap(exp * wrap(-19 * difference - 1030)), 300)
    elif abs(difference) <= 5:
        value = exp
    elif abs(difference) <= 15:
        value = divide(wrap(exp * (25 - abs(difference))), 20)
    else:
        value = divide(exp, 2)
    return max(1, value)


def enhanced(exp, percent, points, roll):
    factor = wrap(100 + percent)
    value = wrap(divide(exp, 100) * factor) if exp > 999999 else divide(wrap(exp * factor), 100)
    return wrap(value + points[0] + roll)


class NativeSelfExpTests(unittest.TestCase):
    def test_source_pins_fields_and_actual_binary64_constants(self):
        result = api().extract(ENGINE)
        self.assertEqual(result['functions']['level']['parameters'], ['nExp', 'nSelfLevel', 'nTarLevel'])
        self.assertEqual(result['functions']['partner']['parameters'], ['nExp', 'nPlayerLevel', 'nPartnerLevel', 'nTarLevel'])
        self.assertEqual(result['npc'], {'m_eDoing': '0x214', 'm_FightMode': '0x15a0'})
        self.assertEqual(result['constants'], [{'address': '0x824fdc0', 'bytes': '5e4bc8073d9b95bf', 'value': -0.0211}, {'address': '0x824fdc8', 'bytes': '000000000000f03f', 'value': 1.0}])
        self.assertEqual(result['bot']['symbol'], '_ZN11KAntiBotMan16s_bPunishBotFlagE')
        self.assertEqual(result['bot']['address'], '0x9470698')

    def test_engine_and_output_guards(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-self-exp.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='self-exp-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native self EXP evidence'):
                module.compile_evidence(ENGINE, output, True)
        finally:
            output.unlink()

    def test_integer_level_skill_and_enhance_oracle(self):
        rng = random.Random(149840)
        data = {'level': [], 'skill': [], 'enhance': []}
        for _ in range(5000):
            data['level'].append([rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647)])
            data['skill'].append([rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647)])
            points = [rng.randint(-2147483648, 2147483647) for _ in range(2)]
            bound = (points[1] - points[0]) & 0xffffffff
            data['enhance'].append([rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), points, rng.randrange(bound) if bound else 0])
        data['level'] += [[600, own, target] for own in [1, 50, 99, 100, 200] for target in range(1, 201)]
        script = "import{readFileSync}from'node:fs';import{nativePlayerExpByLevel,nativeSkill120Exp,nativeEnhancedExp}from " + json.dumps((ROOT / 'backend/src/pve-native-self-exp.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify({level:x.level.map(v=>nativePlayerExpByLevel(...v)),skill:x.skill.map(v=>nativeSkill120Exp(...v)),enhance:x.enhance.map(([a,b,p,r])=>nativeEnhancedExp(a,b,p,()=>r))}));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(data), text=True, capture_output=True, timeout=20, check=True)
        actual = json.loads(result.stdout)
        self.assertEqual(actual['level'], [player_exp(*case) for case in data['level']])
        self.assertEqual(actual['skill'], [wrap(divide(a, 100) * wrap(100 + b)) if a > 5000000 else divide(wrap(a * wrap(100 + b)), 100) for a, b in data['skill']])
        self.assertEqual(actual['enhance'], [enhanced(*case) for case in data['enhance']])
        print(json.dumps({'independentSelfIntegerCases': sum(map(len, data.values()))}))

    def test_partner_fraction_oracle_all_x87_profiles(self):
        oracle = load('self_exp_fraction_oracle', ROOT / 'backend/test/native-pve-exp.py')
        profiles = [0x7f | (pc << 8) | (rc << 10) for pc in [0, 2, 3] for rc in range(4)]
        def partner(exp, own, companion, target, control):
            if wrap(companion - own) > 2:
                return 0
            difference = wrap(companion - target)
            gap = wrap(-difference) if difference < 0 else difference
            if gap <= 5:
                return max(1, exp)
            if gap > 50:
                return max(1, divide(exp, 20))
            precision = {0: 24, 2: 53, 3: 64}[(control >> 8) & 3]
            mode = (control >> 10) & 3
            term = oracle.rounded(Fraction(gap - 5) * Fraction.from_float(-0.0211), precision, mode)
            coefficient = oracle.rounded(term + 1, precision, mode)
            value = int(oracle.rounded(coefficient * exp, precision, mode))
            return max(1, value if -2147483648 <= value <= 2147483647 else -2147483648)
        rng = random.Random(149841)
        cases = [[rng.randint(-2147483648, 2147483647), 100, 100, 100 + rng.choice([-1, 1]) * rng.randint(6, 50), profiles[i % 12]] for i in range(12000)]
        cases += [[rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), profiles[i % 12]] for i in range(3000)]
        script = "import{readFileSync}from'node:fs';import{nativePartnerExpByLevel}from " + json.dumps((ROOT / 'backend/src/pve-native-self-exp.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(x.map(v=>nativePartnerExpByLevel(...v))));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, timeout=20, check=True)
        self.assertEqual(json.loads(result.stdout), [partner(*case) for case in cases])
        print(json.dumps({'independentPartnerX87Cases': len(cases)}))

    def test_bot_time_treatment_and_draw_order_oracle(self):
        def treatment(base, companion, mods, rolls):
            count = 0
            if mods['botEnabled'] and mods['botStarted'] and (mods['botMode'] & 4):
                player = max(1, divide(base, 10))
                partner = max(1, divide(companion, 10)) if companion > 0 else 0
            else:
                bound = (mods['points'][1] - mods['points'][0]) & 0xffffffff
                def draw_amount(value):
                    nonlocal count
                    roll = rolls[count] if bound else 0
                    if bound:
                        count += 1
                    return enhanced(value, mods['percent'], mods['points'], roll)
                player = draw_amount(base)
                partner = draw_amount(companion) if companion > 0 else 0
            if not mods['worldFlags'] & 4:
                if mods['timeState'] == 1:
                    player = divide(player, 2)
                elif mods['timeState'] == 2:
                    player = 0
            return {'result': {'playerExp': player, 'partnerExp': partner}, 'draws': count}
        rng = random.Random(149842)
        cases = []
        for i in range(5000):
            points = [rng.randint(-100, 100) for _ in range(2)]
            bound = (points[1] - points[0]) & 0xffffffff
            mods = {'botEnabled': i % 2, 'botStarted': (i // 2) % 2, 'botMode': rng.choice([0, 1, 4, 5]), 'percent': rng.randint(-2147483648, 2147483647), 'points': points, 'worldFlags': rng.choice([0, 4]), 'timeState': rng.choice([0, 1, 2, 3])}
            cases.append([rng.randint(1, 2147483647), rng.randint(0, 2147483647) if i % 3 else 0, mods, [rng.randrange(bound) if bound else 0 for _ in range(2)]])
        script = "import{readFileSync}from'node:fs';import{nativeExpTreatment}from " + json.dumps((ROOT / 'backend/src/pve-native-self-exp.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(x.map(([a,b,m,r])=>{let draws=0;const result=nativeExpTreatment(a,b,m,()=>r[draws++]);return{result,draws};})));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, timeout=20, check=True)
        self.assertEqual(json.loads(result.stdout), [treatment(*case) for case in cases])
        print(json.dumps({'independentExpTreatmentCases': len(cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
