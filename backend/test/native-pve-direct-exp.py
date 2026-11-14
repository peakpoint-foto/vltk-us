"""Source pins and independent low/high32 oracle for native DirectAddExp."""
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
    spec = importlib.util.spec_from_file_location('native_pve_direct_exp', ROOT / 'tools/audit/native_pve_direct_exp.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NativeDirectExpTests(unittest.TestCase):
    def test_pinned_source_and_signed64_fields(self):
        result = api().extract(ENGINE)
        self.assertEqual(result['functions']['direct']['parameters'], ['this', 'nExp'])
        self.assertEqual(result['functions']['levelUp']['parameters'], ['this', 'bUp'])
        self.assertEqual(result['expFields'], {'m_nExp': {'offset': '0x25c70', 'bytes': 8, 'encoding': 5}, 'm_nNextLevelExp': {'offset': '0x25c78', 'bytes': 8, 'encoding': 5}})
        self.assertEqual(result['deltaType'], {'bytes': 8, 'encoding': 5})
        rows = {r['address']: r for r in result['functions']['direct']['instructions']}
        self.assertEqual(rows['0x80c9736']['target'], '_ZN7KPlayer7LevelUpEi')
        self.assertEqual(rows['0x80c96f6']['target'], '_ZN7KPlayer8SendDataEPKvj')
        self.assertEqual(rows['0x80c96e4']['instruction'], 'mov byte ptr [ebp - 0x19], 0xc6')

    def test_engine_and_output_guards(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-direct-exp.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='direct-exp-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native direct EXP evidence'):
                module.compile_evidence(ENGINE, output, True)
        finally:
            output.unlink()

    def test_js_matches_independent_word_carry_borrow_oracle(self):
        mask = 0xffffffff
        def words(value):
            return value & mask, (value >> 32) & mask
        def signed(high):
            return high if high < 0x80000000 else high - 0x100000000
        def compare(a, b):
            return ((signed(a[1]) > signed(b[1])) - (signed(a[1]) < signed(b[1]))) or ((a[0] > b[0]) - (a[0] < b[0]))
        def add(a, b):
            low = a[0] + b[0]
            return low & mask, (a[1] + b[1] + (low >> 32)) & mask
        def subtract(a, b):
            low = a[0] - b[0]
            return low & mask, (a[1] - b[1] - (1 if low < 0 else 0)) & mask
        def value(pair):
            return signed(pair[1]) * 0x100000000 + pair[0]
        zero = (0, 0)
        def oracle(state, delta):
            old, maximum, change = words(int(state['experience'])), words(int(state['nextLevelExp'])), words(int(delta))
            if compare(change, zero) > 0 and state['level'] > 199 and compare(old, zero) >= 0:
                return {'experience': str(value(old)), 'levelUp': False, 'sync': False, 'ignored': True}
            lower = subtract(zero, maximum)
            if compare(old, zero) < 0:
                candidate = lower if compare(change, subtract(lower, old)) < 0 else add(old, change)
            else:
                candidate = maximum if compare(change, subtract(maximum, old)) > 0 else add(old, change)
            if compare(candidate, lower) < 0:
                candidate = lower
            if state['level'] > 199 and compare(candidate, zero) > 0:
                candidate = zero
            level_up = compare(candidate, maximum) >= 0
            return {'experience': str(value(candidate)), 'levelUp': level_up, 'sync': not level_up, 'ignored': False}
        rng = random.Random(1595)
        limit = 1 << 63
        edges = [-limit, -limit + 1, -9007199254740993, -4294967296, -1, 0, 1, 4294967295, 9007199254740993, limit - 1]
        cases = [[{'experience': str(rng.randrange(-limit, limit)), 'nextLevelExp': str(rng.randrange(-limit, limit)), 'level': rng.choice([1, 30, 199, 200, 201])}, str(rng.randrange(-limit, limit))] for _ in range(20000)]
        cases += [[{'experience': str(old), 'nextLevelExp': str(cap), 'level': level}, str(delta)] for old in edges for cap in edges for delta in edges for level in [199, 200]]
        script = "import{readFileSync}from'node:fs';import{nativeDirectExpTransition}from " + json.dumps((ROOT / 'backend/src/pve-native-direct-exp.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));const out=x.map(([s,d])=>nativeDirectExpTransition({...s,experience:BigInt(s.experience),nextLevelExp:BigInt(s.nextLevelExp)},BigInt(d)));process.stdout.write(JSON.stringify(out,(_,v)=>typeof v==='bigint'?v.toString():v));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), text=True, capture_output=True, timeout=20, check=True)
        self.assertEqual(json.loads(result.stdout), [oracle(*case) for case in cases])
        print(json.dumps({'independentDirectExpWordOracleCases': len(cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
