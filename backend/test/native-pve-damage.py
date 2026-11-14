"""Independent integer oracle for raw range, shield stages and resistance multiply."""
import ctypes
import importlib.util
import json
from pathlib import Path
import random
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')


def api():
    spec = importlib.util.spec_from_file_location('native_pve_damage', ROOT / 'tools/audit/native_pve_damage.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NativeDamageTests(unittest.TestCase):
    def test_pinned_rng_and_full_damage_source(self):
        module = api()
        result = module.extract(ENGINE)
        self.assertEqual(result['random']['address'], '0x8220470')
        self.assertEqual(result['random']['bytes'], 44)
        self.assertEqual(result['random']['functionSha256'], module.RANDOM_SHA)
        self.assertEqual(result['shieldMembers'], {'m_CurrentDynamicMagicShield': '0x13b4', 'm_CurrentStaticMagicShield': '0x13b8'})
        self.assertEqual(result['damageParameter'], {'bytes': 4, 'members': {'nTotalDamage': 0}})
        self.assertEqual(result['baseEvidenceSha256'], '99683a0b823ef6e82c8699bf280958ee114cb1022668f473292a3ad505aa1213')
        rows = {row['address']: row['instruction'] for row in result['damage']['instructions']}
        self.assertEqual(rows['0x809e9a2'], 'sar dword ptr [ebp - 0x1c], 1')
        self.assertEqual(rows['0x809ec5c'], 'cmp dword ptr [ebp - 0x18], 0x1312d00')
        self.assertEqual(rows['0x809ec85'], 'imul ebx, eax')
        rng = {row['address']: row['instruction'] for row in result['random']['instructions']}
        self.assertEqual(rng['0x822047b'], 'je 0x8220497')
        self.assertEqual(rng['0x8220493'], 'div ebx')

    def test_engine_guard_midread_change_and_stale_output(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-damage.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='damage-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native damage evidence'):
                module.compile_evidence(ENGINE, output, True)
        finally:
            output.unlink()

    def test_changed_rng_bytes_rejected_even_when_outer_hash_is_mocked(self):
        from elftools.elf.elffile import ELFFile
        module = api()
        with ENGINE.open('rb') as stream:
            elf = ELFFile(stream)
            symbol = next(row for row in elf.get_section_by_name('.symtab').iter_symbols() if row.name == module.RANDOM_SYMBOL)
            section = elf.get_section(symbol['st_shndx'])
            offset = section['sh_offset'] + symbol['st_value'] - section['sh_addr']
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='damage-engine-', suffix='.elf', delete=False) as stream:
            changed = Path(stream.name)
        try:
            shutil.copyfile(ENGINE, changed)
            with changed.open('r+b') as stream:
                stream.seek(offset)
                original = stream.read(1)
                stream.seek(offset)
                stream.write(bytes([original[0] ^ 1]))
            with patch.object(module, 'hash_file', return_value=module.ENGINE_SHA), patch.object(module.BASE, 'hash_file', return_value=module.ENGINE_SHA):
                with self.assertRaisesRegex(ValueError, 'Changed native damage RNG function'):
                    module.extract(changed)
        finally:
            changed.unlink()

    def test_js_independent_signed_integer_oracle(self):
        wrap = lambda value: ctypes.c_int32(value).value
        def divide(a, b):
            return (abs(a) // abs(b)) * (-1 if (a < 0) != (b < 0) else 1)
        def rolled(a, b, r):
            if wrap(a + b) <= 0:
                return 0
            difference = wrap(b - a)
            base = a if difference >= 0 else b
            return max(0, wrap(base + r))
        def static(damage, shield):
            if shield <= 0:
                return {'damage': damage, 'shield': shield, 'covered': False, 'broken': False}
            if damage < shield:
                return {'damage': 0, 'shield': shield - damage, 'covered': True, 'broken': False}
            return {'damage': damage - shield, 'shield': 0, 'covered': False, 'broken': True}
        def dynamic(damage, a, b, shield, total):
            if shield <= 0 or total is None or total <= 0:
                return {'damage': damage, 'allocation': 0}
            allocation = divide(wrap(shield * (wrap(a + b) // 2)), total)
            return {'damage': max(1, wrap(damage - allocation)), 'allocation': allocation}
        def resisted(damage, resistance):
            factor = wrap(100 - resistance)
            if damage > 20000000:
                return wrap(divide(damage, 100) * factor)
            return divide(wrap(damage * factor), 100)
        def random_step(seed, bound):
            if not bound:
                return {'seed': seed, 'roll': 0}
            updated = ctypes.c_uint32(seed * 3877 + 29573).value
            return {'seed': updated, 'roll': updated % bound}
        rng = random.Random(979)
        ranges, statics, dynamics, resists = [], [], [], []
        for i in range(5000):
            a, b = [rng.randint(-2147483648, 2147483647) for _ in range(2)]
            difference = wrap(b - a)
            bound = abs(difference)
            roll = rng.randrange(bound) if bound else 0
            ranges.append([a, b, roll])
            damage = rng.randint(0, 2147483647)
            statics.append([damage, rng.randint(-2147483648, 2147483647)])
            # Positive wrapped sum is the native entry gate for the dynamic stage.
            a, b = rng.randint(-1000, 1000000), rng.randint(1001, 1000000)
            dynamics.append([rng.randint(-2147483648, 2147483647), a, b, rng.randint(-2147483648, 2147483647), None if i % 5 == 0 else rng.randint(-1000, 2147483647)])
            resists.append([rng.randint(-2147483648, 2147483647), rng.randint(-2147483648, 2147483647)])
        ranges += [[-1, 2147483647, 0], [-1, 2147483647, 1], [2147483647, -1, 2], [15, 15, 0], [-5, 5, 0]]
        dynamics += [[100, 100, 200, 2147483647, 100], [2147483647, 100, 200, 2147483647, 100]]
        resists += [[damage, resistance] for damage in [0, 1, 19999999, 20000000, 20000001, 20000099, 2147483647] for resistance in [-2147483648, -100, 0, 50, 95, 100, 2147483647]]
        randoms = [[rng.randint(0, 4294967295), rng.randint(0, 4294967295)] for _ in range(5000)] + [[0, 100], [1, 100], [4294967295, 100], [4294967295, 0]]
        script = "import{readFileSync}from'node:fs';import{nativeRandomStep,nativeRollDamage,nativeStaticShield,nativeDynamicShield,nativeResistedDamage}from " + json.dumps((ROOT / 'backend/src/pve-native-damage.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify({range:x.range.map(([a,b,r])=>nativeRollDamage(a,b,()=>r)),static:x.static.map(v=>nativeStaticShield(...v)),dynamic:x.dynamic.map(v=>nativeDynamicShield(...v)),resist:x.resist.map(v=>nativeResistedDamage(...v)),random:x.random.map(v=>nativeRandomStep(...v))}));"
        data = {'range': ranges, 'static': statics, 'dynamic': dynamics, 'resist': resists, 'random': randoms}
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(data), text=True, capture_output=True, timeout=20, check=True)
        actual = json.loads(result.stdout)
        for key, oracle in [('range', rolled), ('static', static), ('dynamic', dynamic), ('resist', resisted), ('random', random_step)]:
            self.assertEqual(actual[key], [oracle(*case) for case in data[key]], key)
        print(json.dumps({'independentDamageOracleCases': sum(map(len, data.values()))}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
