"""Pinned resistance evidence and independent signed integer oracle, no native execution."""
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
    spec = importlib.util.spec_from_file_location('native_pve_resistance', ROOT / 'tools/audit/native_pve_resistance.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NativeResistanceTests(unittest.TestCase):
    def test_pinned_functions_dispatch_dwarf_and_anti_layout(self):
        module = api()
        result = module.extract(ENGINE)
        self.assertEqual(result['functions']['resistance']['parameters'], ['this', 'nCurRes', 'nCurResMax'])
        self.assertEqual(result['dispatch'], ['0x809e863', '0x809ecc5', '0x809ed50', '0x809eddb', '0x809ee66', '0x809ef0f', '0x809ef39'])
        self.assertEqual(result['damageTypes']['damage_light'], 3)
        self.assertEqual(result['damageTypes']['damage_poison'], 4)
        self.assertEqual(result['members']['m_CurrentPhysicsResist_Yin'], '0x18e4')
        self.assertEqual(result['members']['m_cAntiRes'], '0x12a4')
        self.assertEqual(result['members']['m_cAntiMaxResP'], '0x12cc')
        self.assertEqual(result['antiLayout'], {'bytes': 8, 'elements': 5, 'members': {'nData': 0, 'nCurrentData': 4}})
        rows = {row['address']: row for row in result['functions']['damage']['instructions']}
        self.assertEqual(rows['0x809e8bb']['target'], '_ZN4KNpc10CalcCurResEii')
        self.assertEqual(rows['0x809eddd']['instruction'], 'mov edx, dword ptr [edi + 0x18dc]')
        self.assertEqual(rows['0x809ef2d']['instruction'], 'mov dword ptr [ebp - 0x14], 0')
        self.assertEqual(rows['0x809ef39']['instruction'], 'mov eax, dword ptr [edi + 0x124c]')

    def test_unknown_engine_or_changed_during_extraction_fails(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)

    def test_output_guard_and_stale_evidence(self):
        module = api()
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-resistance-evidence.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='resistance-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native resistance evidence'):
                module.compile_evidence(ENGINE, output, True)
            self.assertEqual(output.read_text(encoding='utf-8'), '{}')
        finally:
            output.unlink()

    def test_changed_function_and_dispatch_rejected_even_when_hash_check_is_mocked(self):
        from elftools.elf.elffile import ELFFile
        module = api()
        with ENGINE.open('rb') as stream:
            elf = ELFFile(stream)
            positions = []
            for address in (0x8090320, 0x824E958):
                section = next(section for section in elf.iter_sections() if section['sh_addr'] <= address < section['sh_addr'] + section['sh_size'])
                positions.append(section['sh_offset'] + address - section['sh_addr'])
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='resistance-engine-', suffix='.elf', delete=False) as stream:
            changed = Path(stream.name)
        try:
            shutil.copyfile(ENGINE, changed)
            for offset, message in zip(positions, ['Changed native resistance function', 'Changed native resistance dispatch']):
                with changed.open('r+b') as stream:
                    stream.seek(offset)
                    original = stream.read(1)
                    stream.seek(offset)
                    stream.write(bytes([original[0] ^ 1]))
                with patch.object(module, 'hash_file', return_value=module.ENGINE_SHA):
                    with self.assertRaisesRegex(ValueError, message):
                        module.extract(changed)
                with changed.open('r+b') as stream:
                    stream.seek(offset)
                    stream.write(original)
        finally:
            changed.unlink()

    def test_js_matches_independent_integer_oracle(self):
        wrap = lambda value: ctypes.c_int32(value).value

        def divide400(value):
            return (abs(value) // 400) * (-1 if value < 0 else 1)

        def current_oracle(current, maximum):
            if current <= maximum:
                return current
            numerator = wrap(wrap(95 - maximum) * wrap(current - maximum))
            return wrap(maximum + divide400(numerator))

        def damage_oracle(kind, target, anti):
            if kind == 5:
                return 0
            if kind == 6:
                return min(95, target['returned'])
            current = max(wrap(target['current'][kind] - anti['current'][kind]), target['minimum'][kind])
            maximum = wrap(target['maximum'][kind] - anti['maximum'][kind])
            return min(95, current_oracle(current, maximum))

        rng = random.Random(90320)
        edges = [-2147483648, -1000, -120, -100, -1, 0, 1, 74, 75, 94, 95, 96, 100, 475, 500, 2147483647]
        currents = [[a, b] for a in edges for b in edges]
        currents += [[rng.randint(-2147483648, 2147483647) for _ in range(2)] for _ in range(5000)]
        damages = []
        for i in range(5000):
            draw = (lambda: rng.randint(-2147483648, 2147483647)) if i % 2 else (lambda: rng.randint(-200, 1000))
            target = {name: [draw() for _ in range(5)] for name in ['current', 'minimum', 'maximum']}
            target['returned'] = draw()
            anti = {name: [draw() for _ in range(5)] for name in ['current', 'maximum']}
            damages.append([i % 7, target, anti])
        script = "import {readFileSync} from 'node:fs';import {nativeCurResistance,nativeDamageResistance} from " + json.dumps((ROOT / 'backend/src/pve-native-resistance.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify({current:x.current.map(c=>nativeCurResistance(...c)),damage:x.damage.map(c=>nativeDamageResistance(...c))}));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps({'current': currents, 'damage': damages}), text=True, capture_output=True, timeout=20, check=True)
        actual = json.loads(result.stdout)
        self.assertEqual(actual['current'], [current_oracle(*case) for case in currents])
        self.assertEqual(actual['damage'], [damage_oracle(*case) for case in damages])
        print(json.dumps({'independentResistanceOracleCases': len(currents) + len(damages)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
