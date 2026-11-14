"""Independent unsigned32/cap oracle and parser/source evidence for B18."""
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
    spec = importlib.util.spec_from_file_location('secondary_exp_audit', ROOT / 'tools/audit/native_pve_secondary_exp.py')
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


def word(value):
    value %= 4294967296
    return value if value < 2147483648 else value - 4294967296


def thresholds():
    rows = (SERVER / 'settings/npc/player/level_lead_exp.txt').read_bytes().splitlines()[1:]
    return [min(2147483647, max(-2147483648, int(row.split(b'\t')[1]))) % 4294967296 for row in rows]


class NativeSecondaryExpTests(unittest.TestCase):
    def test_pinned_parser_unsigned_layout_and_lead_catalog(self):
        evidence, catalog = module().extract(SERVER)
        self.assertEqual([row['experience'] for row in catalog['rows']], thresholds())
        self.assertEqual(len(catalog['rows']), 100)
        self.assertEqual(catalog['rows'][-1]['experience'], 2147483647)
        self.assertEqual(evidence['fields']['KPlayer']['m_dwLeadExp'], {'offset': '0x25c80', 'bytes': 4, 'encoding': 7})
        self.assertEqual(evidence['fields']['KPlayer']['m_dwLeadLevel'], {'offset': '0x25c84', 'bytes': 4, 'encoding': 7})
        self.assertEqual(evidence['elfClass'], 32)
        self.assertIn('__strtol_internal', [row.get('target') for row in evidence['functions']['getInteger']['instructions']])
        self.assertIn('time', [row.get('target') for row in evidence['functions']['skill120']['instructions']])
        self.assertEqual(evidence['fields']['KSkillManager']['m_dwMaxExpPerDay']['offset'], '0x3f5ac0')

    def test_guards_deterministic_checks_and_cleanup(self):
        audit = module()
        engine = SERVER / 'jx_linux_y'
        before = hashlib.sha256(engine.read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory(dir=ROOT / 'docs/AUDIT-ECONOMY-20261113') as folder:
            output, catalog = Path(folder) / 'source.json', Path(folder) / 'lead.json'
            audit.compile_evidence(SERVER, output, catalog)
            audit.compile_evidence(SERVER, output, catalog, check=True)
            catalog.write_bytes(b'{}\n')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                audit.compile_evidence(SERVER, output, catalog, check=True)
            self.assertEqual(catalog.read_bytes(), b'{}\n')
            with self.assertRaisesRegex(ValueError, 'worktree'):
                audit.compile_evidence(SERVER, output, ROOT.parent / 'bad-secondary.json')
            with self.assertRaisesRegex(ValueError, 'differ'):
                audit.compile_evidence(SERVER, output, output)
        self.assertFalse(Path(folder).exists())
        self.assertEqual(before, hashlib.sha256(engine.read_bytes()).hexdigest())

    def test_day_magic_at_every_uint32_quotient_boundary(self):
        module()
        values = {0, 4294967295}
        for quotient in range(49711):
            for value in (quotient * 86400 - 1, quotient * 86400, quotient * 86400 + 1):
                if 0 <= value <= 4294967295:
                    values.add(value)
        values = sorted(values)
        expected = [(value * 0xC22E4507) >> 48 for value in values]
        self.assertEqual(expected, [value // 86400 for value in values])
        script = """import fs from 'node:fs';import {nativeSkillExpDay} from './backend/src/pve-native-secondary-exp.js';console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(seconds=>nativeSkillExpDay({serverStart:1,seconds,timeDelta:0}))));"""
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps([word(value) for value in values]), text=True, capture_output=True, cwd=ROOT, check=True, timeout=30)
        self.assertEqual(json.loads(result.stdout), expected)
        print(json.dumps({'nativeDayMagicBoundaryCases': len(values)}))

    def test_independent_lead_and_daily_skill_word_oracle(self):
        module()
        rng = random.Random(18112026)
        limits = thresholds()
        lead_cases, expected_lead, skill_cases, expected_skill = [], [], [], []
        for _ in range(10000):
            level = rng.choice([0, 1, 30, 96, 99, 100, 4294967295])
            exp = rng.randrange(4294967296)
            action = rng.choice([0, 10, 21, 1])
            delta = rng.choice([-1, 0, 1, 162, rng.randrange(2147483648)])
            state = {'level': level, 'experience': exp, 'action': action}
            lead_cases.append([state, delta])
            result, events = dict(state), []
            if level <= 99 and action not in [10, 21] and delta > 0:
                amount = (exp + delta) % 4294967296
                result['experience'] = amount
                required = limits[level - 1] if 1 <= level <= 100 else 0
                if amount >= required:
                    if amount == 0:
                        new_level = 1
                    elif 0 < level <= 99 and amount < limits[level - 1]:
                        new_level = level
                    elif 0 < level <= 99 and amount < limits[level]:
                        new_level = level + 1
                    else:
                        new_level = next((i + 1 for i, need in enumerate(limits) if amount < need), 100)
                    result['level'] = new_level
                events = [{'kind': 'leadSync', 'opcode': 127, 'experience': amount}]
            expected_lead.append({'value': result, 'events': events})
        for _ in range(10000):
            s = {'npcIndex': rng.choice([0, 1, 1999, 2000]), 'maxNpc': 2000, 'skillId': rng.choice([0, 1, 709, 1999, 2000, 4294967295]), 'dailyExp': rng.randrange(4294967296), 'lastDay': rng.randrange(50000), 'serverStart': rng.randrange(2), 'seconds': rng.randrange(-2147483648, 2147483648), 'timeDelta': rng.randrange(-2147483648, 2147483648), 'maxDailyExp': rng.randrange(-2147483648, 2147483648)}
            delta = rng.choice([0, -1, 1, 1000, -2147483648, 2147483647])
            skill_cases.append([s, delta])
            state, events, accepted = dict(s), [], False
            if delta != 0 and 0 < s['npcIndex'] < s['maxNpc'] and 1 <= s['skillId'] <= 1999:
                day = ((s['seconds'] + s['timeDelta']) % 4294967296) // 86400 if s['serverStart'] else 0
                if state['lastDay'] != day:
                    state['lastDay'], state['dailyExp'] = day, 0
                cap = state['maxDailyExp'] % 4294967296
                if delta <= 0 or state['dailyExp'] < cap:
                    effective = delta
                    if delta > 0:
                        remaining = word(cap - state['dailyExp'])
                        effective = min(delta, remaining)
                        state['dailyExp'] = (state['dailyExp'] + effective) % 4294967296
                    events = [{'kind': 'skillTaskSync', 'task': 2464, 'value': state['dailyExp']}, {'kind': 'skillExp', 'magicType': 73, 'skillId': state['skillId'], 'experience': effective, 'flags': 0, 'percentage': 0}]
                    accepted = True
            expected_skill.append({'value': {'state': state, 'accepted': accepted}, 'events': events})
        script = """import fs from 'node:fs';import {nativeLeadExpFlow,nativeSkill120ExpFlow} from './backend/src/pve-native-secondary-exp.js';const table=JSON.parse(fs.readFileSync('backend/src/data/native-lead-exp.json'));const input=JSON.parse(fs.readFileSync(0,'utf8'));const run=f=>{const events=[];for(;;){const next=f.next();if(next.done)return {value:next.value,events};const {state,...event}=next.value;events.push(event);}};console.log(JSON.stringify({lead:input.lead.map(([s,d])=>run(nativeLeadExpFlow(s,d,table))),skill:input.skill.map(([s,d])=>run(nativeSkill120ExpFlow(s,d)))}));"""
        completed = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps({'lead': lead_cases, 'skill': skill_cases}), text=True, capture_output=True, cwd=ROOT, check=True, timeout=30)
        actual = json.loads(completed.stdout)
        self.assertEqual(actual['lead'], expected_lead)
        self.assertEqual(actual['skill'], expected_skill)
        print(json.dumps({'independentLeadCases': len(lead_cases), 'independentSkillDailyCases': len(skill_cases)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
