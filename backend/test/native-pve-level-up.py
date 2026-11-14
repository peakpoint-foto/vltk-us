"""Independent source/table and signed-word oracle for native level-up drafts."""
import hashlib
import importlib.util
import json
from pathlib import Path
import random
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
SERVER = Path('E:/ALL JX/NEWEST/server clone/server1')


def module():
    path = ROOT / 'tools/audit/native_pve_level_up.py'
    spec = importlib.util.spec_from_file_location('level_up_audit', path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


def word(value):
    unsigned = value % 4294967296
    return unsigned if unsigned < 2147483648 else unsigned - 4294967296


def div(value, denominator):
    return (abs(value) // denominator) * (-1 if value < 0 else 1)


def source_rows():
    exp = [row.split(b'\t') for row in (SERVER / 'settings/npc/player/level_exp.txt').read_bytes().splitlines()[1:]]
    add = [[int(x) for x in row.split(b'\t')[1:]] for row in (SERVER / 'settings/npc/player/level_add.txt').read_bytes().splitlines()[1:]]
    return exp, add


class NativeLevelUpTests(unittest.TestCase):
    def test_source_catalog_and_function_pins(self):
        audit = module()
        evidence, catalog = audit.extract(SERVER)
        self.assertEqual(len(catalog['levels']), 200)
        exp, add = source_rows()
        for index, cells in enumerate(exp):
            base = int(cells[1] or b'2000000000')
            base = base if 1 <= base <= 2000000000 else 2000000000
            extra = min(int(cells[2] or b'0'), 2000000000)
            rebirth = [str(max(0, min(int(cells[column] or b'0'), 2000000000)) * 10000) for column in range(3, 8)]
            self.assertEqual(catalog['levels'][index], {'base': base, 'extra': extra, 'rebirth': rebirth})
        for index, row in enumerate(add):
            self.assertEqual(list(catalog['series'][index].values()), row)
        self.assertEqual(evidence['fields']['KPlayer']['m_nAttributePoint'], '0x25c38')
        self.assertEqual(evidence['fields']['KPlayer']['m_nSkillPoint'], '0x25c3c')
        self.assertEqual(evidence['fields']['KPlayer']['m_byRenascenceCount'], '0x287a4')
        level = evidence['functions']['levelUp']
        self.assertEqual(level['functionSha256'], '1643d2068029ae91566a674effbb32b82a2c8aa5a4083332ab53d44cebfae1b6')
        calls = [row.get('target') for row in level['instructions'] if row.get('target')]
        self.assertLess(calls.index('_ZN7KPlayer13UpdataCurDataEi'), calls.index('_ZN7KPlayer19SetNpcPhysicsDamageEv'))
        self.assertLess(calls.index('_ZN7KPlayer19SetNpcPhysicsDamageEv'), calls.index('_ZN7KPlayer11SyncLevelUpEv'))
        self.assertEqual(evidence['paths']['script'], '\\script\\global\\server_playerlevelup.lua')

    def test_determinism_output_guards_and_readonly_sources(self):
        audit = module()
        engine = SERVER / 'jx_linux_y'
        before = hashlib.sha256(engine.read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory(dir=ROOT / 'docs/AUDIT-ECONOMY-20261113') as folder:
            output = Path(folder) / 'evidence.json'
            catalog = Path(folder) / 'catalog.json'
            audit.compile_evidence(SERVER, output, catalog)
            audit.compile_evidence(SERVER, output, catalog, check=True)
            original = output.read_bytes()
            output.write_bytes(b'{}\n')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                audit.compile_evidence(SERVER, output, catalog, check=True)
            self.assertEqual(output.read_bytes(), b'{}\n')
            output.write_bytes(original)
            catalog.write_bytes(b'{}\n')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                audit.compile_evidence(SERVER, output, catalog, check=True)
            with self.assertRaisesRegex(ValueError, 'worktree'):
                audit.compile_evidence(SERVER, ROOT.parent / 'bad-level.json', catalog)
            with self.assertRaisesRegex(ValueError, 'worktree'):
                audit.compile_evidence(SERVER, output, ROOT.parent / 'bad-level.json')
        self.assertFalse(Path(folder).exists())
        self.assertEqual(hashlib.sha256(engine.read_bytes()).hexdigest(), before)

    def test_independent_full_draft_oracle(self):
        module()  # RED must fail on missing audited extractor, not fixture setup.
        rng = random.Random(16112026)
        exp, add = source_rows()
        cases, expected = [], []
        for _ in range(6000):
            integer = lambda: rng.randrange(-2147483648, 2147483648)
            s = {'level': rng.randrange(1, 201), 'experience': str(integer()), 'nextLevelExp': '1000', 'attributePoints': integer(), 'skillPoints': integer(), 'rebirth': rng.choice([0, 1, 2, 3, 4, 5, 6, 7, 255]), 'series': rng.randrange(-1, 6), 'sex': integer(), 'baseLife': integer(), 'baseMana': integer(), 'baseStamina': integer(), 'lifeMax': [integer(), integer()], 'manaMax': [integer(), integer()], 'staminaMax': integer(), 'staminaSitAdd': integer(), 'staminaSitRate': integer(), 'resistance': [integer() for _ in range(5)], 'resistanceBaseline': [integer() for _ in range(5)], 'resistanceMax': [integer() for _ in range(5)], 'currentResistanceMax': [integer() for _ in range(5)], 'rebirthResistanceFloor': integer(), 'camp': integer(), 'life': integer(), 'mana': integer(), 'stamina': integer(), 'teamEnabled': rng.randrange(2), 'tongEnabled': rng.randrange(2)}
            up = rng.choice([0, 1, -1, 2, 2147483647])
            cases.append([s, up])
            result = json.loads(json.dumps(s))
            result['experience'] = '0'
            events = []
            if (up and s['level'] <= 199) or (not up and s['level'] > 1):
                sign = 1 if up else -1
                level = s['level'] + sign
                result['level'] = level
                cells = exp[level - 1]
                if s['rebirth'] > 5:
                    need = 4294967295
                else:
                    need = int(cells[1]) + int(cells[2] or b'0') * 10000 if s['rebirth'] == 0 else int(cells[1]) + int(cells[s['rebirth'] + 2] or b'0') * 10000
                result['nextLevelExp'] = str(need)
                result['attributePoints'] = word(s['attributePoints'] + 5 * sign)
                result['skillPoints'] = word(s['skillPoints'] + sign)
                row = add[s['series']] if 0 <= s['series'] <= 4 else [0] * 15
                result['baseLife'] = word(s['baseLife'] + row[0] * sign)
                result['baseStamina'] = word(s['baseStamina'] + row[1 if s['sex'] == 0 else 2] * sign)
                result['baseMana'] = word(s['baseMana'] + row[3] * sign)
                result['lifeMax'] = [result['baseLife']] * 2
                result['manaMax'] = [result['baseMana']] * 2
                result['staminaMax'] = result['baseStamina']
                result['staminaSitAdd'] = max(1, div(word(result['staminaMax'] * s['staminaSitRate']), 1000))
                res = []
                for coefficient in row[8:13]:
                    value = div(word(min(level, 120) * coefficient if coefficient < 0 else level * coefficient), 100)
                    if s['rebirth'] and 0 <= s['series'] <= 4:
                        value = max(value, s['rebirthResistanceFloor'])
                    res.append(value)
                result['resistance'] = res
                result['resistanceBaseline'] = res.copy()
                result['currentResistanceMax'] = s['resistanceMax'].copy()
                result['life'] = max(result['lifeMax'])
                result['mana'] = max(result['manaMax'])
                result['stamina'] = result['staminaMax']
                events = ['updateCurrentData', 'setPhysicalDamage', 'syncLevel']
                if s['teamEnabled']:
                    events.append('teamLevel')
                if s['tongEnabled']:
                    events.append('tongLevel')
                if up:
                    events.append('levelScript')
                if s['rebirth']:
                    events.append('passiveTransLife')
            expected.append({'state': result, 'events': events})
        script = """import fs from 'node:fs';import {nativeLevelUpFlow} from './backend/src/pve-native-level-up.js';const table=JSON.parse(fs.readFileSync('backend/src/data/native-level-up.json'));const cases=JSON.parse(fs.readFileSync(0,'utf8'));const result=cases.map(([s,up])=>{s.experience=BigInt(s.experience);s.nextLevelExp=BigInt(s.nextLevelExp);const f=nativeLevelUpFlow(s,up,table),events=[];for(;;){const n=f.next();if(n.done)return {state:n.value,events};events.push(n.value.kind);}});console.log(JSON.stringify(result,(_,v)=>typeof v==='bigint'?v.toString():v));"""
        completed = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(cases), capture_output=True, text=True, cwd=ROOT, check=True, timeout=30)
        actual = json.loads(completed.stdout)
        self.assertEqual(actual, expected)
        print(json.dumps({'independentFullLevelUpDraftCases': len(cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
