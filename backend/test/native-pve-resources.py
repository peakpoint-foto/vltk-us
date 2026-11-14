"""Source layout pins and independent integer oracle for native resource effects."""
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
    spec = importlib.util.spec_from_file_location('native_pve_resources', ROOT / 'tools/audit/native_pve_resources.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NativeResourceTests(unittest.TestCase):
    def test_source_layouts_and_order(self):
        result = api().extract(ENGINE)
        self.assertEqual(result['baseEvidenceSha256'], 'c6480b057b2ab9784202a42425df3bc50537faab6b9f7043355c52841e47b86c')
        self.assertEqual(result['members']['m_CurrentLife'], '0x117c')
        self.assertEqual(result['members']['m_CurrentManaShield'], '0x1328')
        self.assertEqual(result['pvp'], {'symbol': 'NpcSet', 'address': '0x889f680', 'bytes': 8400, 'field': 'm_nPKDamageRate', 'offset': '0x1490', 'effectiveAddress': '0x88a0b10'})
        rows = {row['address']: row['instruction'] for row in result['damage']['instructions']}
        self.assertEqual(rows['0x809eb3f'], 'js 0x809f046')
        self.assertEqual(rows['0x809f050'], 'jmp 0x809eb47')
        self.assertEqual(rows['0x809eb45'], 'sub ebx, edx')

    def test_engine_guards_output_scope_and_stale_evidence(self):
        module = api()
        with patch.object(module, 'hash_file', return_value='0' * 64):
            with self.assertRaisesRegex(ValueError, 'Unaudited engine'):
                module.extract(ENGINE)
        with patch.object(module, 'hash_file', side_effect=[module.ENGINE_SHA, '0' * 64]):
            with self.assertRaisesRegex(ValueError, 'changed during extraction'):
                module.extract(ENGINE)
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            module.compile_evidence(ENGINE, ROOT.parent / 'outside-resources.json')
        with tempfile.NamedTemporaryFile(dir=ROOT / 'backend/test', prefix='resource-evidence-', suffix='.json', delete=False) as stream:
            output = Path(stream.name)
        try:
            module.compile_evidence(ENGINE, output)
            module.compile_evidence(ENGINE, output, True)
            output.write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Stale native resource evidence'):
                module.compile_evidence(ENGINE, output, True)
            self.assertEqual(output.read_text(encoding='utf-8'), '{}')
        finally:
            output.unlink()

    def test_js_independent_integer_oracle(self):
        wrap = lambda x: ctypes.c_int32(x).value
        def quotient(a, b):
            return (abs(a) // b) * (-1 if a < 0 else 1)
        def pct(a, b, divisor=100):
            return quotient(wrap(a * b), divisor)
        def clamp_mana(value, maximum):
            return maximum if value > maximum else 0 if value < 0 else value
        def resource(kind, damage, state, effects):
            mana, life = state['mana'], state['life']
            maximum = max(state['manaMaxYin'], state['manaMaxYan'])
            if kind == 4 and effects['poisonToMana']:
                mana = clamp_mana(wrap(mana - pct(damage, effects['poisonToMana'])), maximum)
            absorb = max(effects['absorbYin'], effects['absorbYan'])
            if damage > 0 and absorb > 0:
                damage = wrap(damage - pct(damage, absorb, 1000))
            if effects['manaShield'] > 0:
                allocation = pct(damage, effects['manaShield'])
                rest = wrap(mana - allocation)
                mana = max(0, rest)
                if rest >= 0:
                    damage = wrap(damage - allocation)
            life = wrap(life - damage)
            if damage > 0:
                mana = clamp_mana(wrap(mana + pct(damage, effects['damageToMana'])), maximum)
            return {'life': life, 'mana': mana, 'damage': damage}
        def reflection(kind, damage, melee, state_hurt, stats):
            if kind == 6 or (state_hurt and kind != 4):
                return 0
            chosen = stats['poison' if state_hurt else 'melee' if melee else 'range']
            return wrap(pct(damage, chosen['percent']) + chosen['flat'])
        def pvp(damage, target, attacker, rate):
            return pct(damage, rate) if target in (1, 2) and attacker in (1, 2) else damage
        def low(life, damage, a, b):
            threshold = quotient(max(a, b), 4)
            return life > 0 and life < threshold and wrap(life + damage) >= threshold
        def final(life, a, b):
            return {'life': life if life <= 0 else min(life, max(a, b)), 'kill': life <= 0}
        rng = random.Random(1010)
        data = {key: [] for key in ['resource', 'reflection', 'pvp', 'low', 'final']}
        for i in range(5000):
            draw = (lambda: rng.randint(-2147483648, 2147483647)) if i % 2 else (lambda: rng.randint(-100, 2000))
            state = {name: draw() for name in ['life', 'mana', 'manaMaxYin', 'manaMaxYan']}
            effects = {name: draw() for name in ['poisonToMana', 'absorbYin', 'absorbYan', 'manaShield', 'damageToMana']}
            stats = {name: {'percent': draw(), 'flat': draw()} for name in ['melee', 'range', 'poison']}
            data['resource'].append([i % 7, draw(), state, effects])
            data['reflection'].append([i % 7, draw(), i % 2, (i // 2) % 2, stats])
            data['pvp'].append([draw(), i % 5, (i // 5) % 5, draw()])
            data['low'].append([draw(), draw(), draw(), draw()])
            data['final'].append([draw(), draw(), draw()])
        script = "import{readFileSync}from'node:fs';import{nativeResourceDamage,nativeReflectDamage,nativePvPDamage,nativeLowLifeTrigger,nativeFinalizeLife}from " + json.dumps((ROOT / 'backend/src/pve-native-resources.js').as_uri()) + ";const x=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify({resource:x.resource.map(v=>nativeResourceDamage(...v)),reflection:x.reflection.map(v=>nativeReflectDamage(...v)),pvp:x.pvp.map(v=>nativePvPDamage(...v)),low:x.low.map(v=>nativeLowLifeTrigger(...v)),final:x.final.map(v=>nativeFinalizeLife(...v))}));"
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(data), text=True, capture_output=True, timeout=20, check=True)
        actual = json.loads(result.stdout)
        for key, oracle in [('resource', resource), ('reflection', reflection), ('pvp', pvp), ('low', low), ('final', final)]:
            self.assertEqual(actual[key], [oracle(*case) for case in data[key]], key)
        print(json.dumps({'independentResourceOracleCases': sum(map(len, data.values()))}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
