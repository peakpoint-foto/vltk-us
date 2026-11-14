"""Exact Fraction oracle for CalcExp x87 profiles and recipient planning."""
from fractions import Fraction
import importlib.util
import json
import math
from pathlib import Path
import random
import subprocess
import tempfile
import unittest
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[2]
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')


def api():
    spec = importlib.util.spec_from_file_location('native_pve_exp', ROOT / 'tools/audit/native_pve_exp.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def rounded(value, precision, mode):
    if not value:
        return Fraction(0)
    exponent = math.frexp(abs(float(value)))[1] - 1
    while abs(value) < Fraction(2) ** exponent:
        exponent -= 1
    while abs(value) >= Fraction(2) ** (exponent + 1):
        exponent += 1
    step = Fraction(2) ** (exponent + 1 - precision)
    units = value / step
    lower, upper = math.floor(units), math.ceil(units)
    if mode == 0:
        dl, du = units - lower, upper - units
        result = lower if dl < du or (dl == du and lower % 2 == 0) else upper
    elif mode == 1:
        result = lower
    elif mode == 2:
        result = upper
    else:
        result = int(units)
    return result * step


def share(exp, damage, life, control):
    precision = {0: 24, 2: 53, 3: 64}[(control >> 8) & 3]
    mode = (control >> 10) & 3
    ratio = rounded(rounded(Fraction(damage, life), precision, mode), 24, mode)
    product = rounded(ratio * exp, precision, mode)
    result = int(product)
    return result if -2147483648 <= result <= 2147483647 else -2147483648


class NativeExpTests(unittest.TestCase):
    def test_source_instructions_and_stat_layouts(self):
        result = api().extract(ENGINE)
        self.assertEqual(result['baseEvidenceSha256'], '90db8c4b4d8a152d1f7e023d947b42c5c02f0e3e4d7333ac7618578a67facf43')
        self.assertEqual(result['npc'], {'m_Level': '0x20', 'm_Experience': '0x14e4', 'm_CurrentLifeMax_Yin': '0x18ec', 'm_CurrentLifeMax_Yan': '0x18f0'})
        self.assertEqual(result['addExp']['parameters'], ['this', 'nExp', 'nTarLevel', 'nAttacker'])
        rows = {r['address']: r['instruction'] for r in result['calcExp']['instructions']}
        self.assertEqual(rows['0x80b2a60'], 'fstp dword ptr [ebp - 0x10]')
        self.assertEqual(rows['0x80b2a66'], 'fmulp st(1)')
        self.assertEqual(rows['0x80b2a68'], 'fldcw word ptr [ebp - 0x14]')
        self.assertEqual(rows['0x80b2a6b'], 'fistp dword ptr [esp + 4]')

    def test_engine_and_output_guards(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-exp.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='exp-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native EXP evidence'):
                module.compile_evidence(ENGINE, output, True)
        finally:
            output.unlink()

    def test_exact_fraction_oracle_all_precision_and_rounding_profiles(self):
        rng = random.Random(1328)
        profiles = [0x7f | (pc << 8) | (rc << 10) for pc in [0, 2, 3] for rc in range(4)]
        cases = [[rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647), rng.randint(1, 2147483647), profiles[i % 12]] for i in range(12000)]
        cases += [[exp, damage, life, word] for exp, damage, life in [(10, 7, 10), (10, -7, 10), (2147483647, 2147483647, 1), (-2147483648, 1, 1), (0, 0, 1)] for word in profiles]
        script = "import{readFileSync}from'node:fs';import{nativeExpShare}from " + json.dumps((ROOT / 'backend/src/pve-native-exp.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(x.map(v=>nativeExpShare(...v))));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, timeout=20, check=True)
        self.assertEqual(json.loads(result.stdout), [share(*case) for case in cases])
        print(json.dumps({'independentX87ProfileOracleCases': len(cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
