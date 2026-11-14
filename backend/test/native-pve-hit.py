"""Pinned native disassembly and independent integer oracle for JS hit math."""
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
SPEC = importlib.util.spec_from_file_location('native_pve_hit', ROOT / 'tools/audit/native_pve_hit.py')
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')


class NativeHitTests(unittest.TestCase):
    def test_actual_pinned_function_and_dwarf_parameters(self):
        result = MODULE.extract(ENGINE)
        self.assertEqual(result['parameters'], ['this', 'nAR', 'nDf', 'nIngore'])
        self.assertEqual(result['functionSha256'], MODULE.FUNCTION_SHA)
        rows = {row['address']: row for row in result['instructions']}
        self.assertEqual(rows['0x8095204']['target'], '_Z8g_Randomj')
        self.assertEqual(rows['0x8095248']['instruction'], 'idiv ecx')
        self.assertEqual(rows['0x80951e5']['instruction'], 'imul ecx, dword ptr [ebp + 0x10]')

    def test_unknown_engine_rejected_and_midread_change_detected(self):
        with patch.object(MODULE, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                MODULE.extract(ENGINE)
        with patch.object(MODULE, 'hash_file', side_effect=[MODULE.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                MODULE.extract(ENGINE)

    def test_output_guard_and_stale_evidence_check(self):
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            MODULE.compile_evidence(ENGINE, ROOT.parent / 'outside-hit-evidence.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='hit-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            self.assertIn(ROOT, output.resolve().parents)
            MODULE.compile_evidence(ENGINE, output)
            MODULE.compile_evidence(ENGINE, output, True)
            output.write_text('{}')
            with self.assertRaisesRegex(ValueError, 'Stale native hit evidence'):
                MODULE.compile_evidence(ENGINE, output, True)
            self.assertEqual(output.read_text(), '{}')
        finally:
            output.unlink()

    def test_js_matches_independent_signed_integer_oracle(self):
        wrap = lambda value: ctypes.c_int32(value).value

        def divide(a, b):
            return (abs(a) // abs(b)) * (1 if (a < 0) == (b < 0) else -1)

        def oracle(ar, df, ignore):
            if ar < 0:
                return 0
            if df < 0:
                return 95
            effective = divide(wrap(wrap(100 - ignore) * df), 100)
            denominator = wrap(effective + ar)
            if not denominator:
                return 50
            return max(5, min(95, divide(wrap(ar * 100), denominator)))

        rng = random.Random(951005)
        edges = [-2147483648, -1, 0, 1, 4, 5, 95, 100, 101, 21474837, 536870912, 2147483647]
        cases = [[ar, df, ignore] for ar in edges for df in edges for ignore in edges]
        cases += [[rng.randint(-2147483648, 2147483647) for _ in range(3)] for _ in range(2000)]
        script = "import {readFileSync} from 'node:fs'; import {nativeHitPercent} from " + json.dumps((ROOT / 'backend/src/pve-native-hit.js').as_uri()) + "; const cases=JSON.parse(readFileSync(0,'utf8')); process.stdout.write(JSON.stringify(cases.map(c=>nativeHitPercent(...c))));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, timeout=15, check=True)
        expected = [oracle(*case) for case in cases]
        self.assertEqual(json.loads(result.stdout), expected)
        print(json.dumps({'independentIntegerOracleCases': len(cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
