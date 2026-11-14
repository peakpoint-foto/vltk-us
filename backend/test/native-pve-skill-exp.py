"""Source proof and independent signed-word skill EXP oracles."""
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
    spec = importlib.util.spec_from_file_location('skill_exp_audit', ROOT / 'tools/audit/native_pve_skill_exp.py')
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


def word(value):
    value %= 4294967296
    return value if value < 2147483648 else value - 4294967296


def trunc(value, denominator):
    return (abs(value) // denominator) * (-1 if value < 0 else 1)


class NativeSkillExpTests(unittest.TestCase):
    def test_pinned_source_and_inherited_layout(self):
        e = module().extract(SERVER)
        self.assertEqual(e['functions']['increase']['functionSha256'], 'bc4f705435b599acf22509c29c0933a67bd506a2c6d09b4d9f37d6a38ed4ec5c')
        self.assertEqual(e['fields']['tagNpcSkill']['SkillExp'], '0x20')
        self.assertEqual(e['sizes']['tagNpcSkill'], 48)
        self.assertEqual(e['sizes']['TSkillInfo'], 284)
        self.assertEqual(e['fields']['TSkillInfo']['m_dwMaxLevel'], '0x8')
        self.assertEqual(e['fields']['KSkill']['m_dwNextLevelExp'], '0x118')
        self.assertEqual(e['skillTableBase'], 4)
        self.assertEqual(e['virtualSlots']['IsExpSkill'], 9)
        self.assertEqual(e['literals'], {'entry': 'OnLevelUp', 'partnerFormat': 'dd'})

    def test_readonly_guards_and_cleanup(self):
        audit = module()
        before = hashlib.sha256((SERVER / 'jx_linux_y').read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory(dir=ROOT / 'docs/AUDIT-ECONOMY-20261113') as folder:
            output = Path(folder) / 'skill.json'
            audit.compile_evidence(SERVER, output)
            audit.compile_evidence(SERVER, output, check=True)
            output.write_bytes(b'{}\n')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                audit.compile_evidence(SERVER, output, check=True)
            self.assertEqual(output.read_bytes(), b'{}\n')
            with self.assertRaisesRegex(ValueError, 'worktree'):
                audit.compile_evidence(SERVER, ROOT.parent / 'bad-skill.json')
        self.assertFalse(Path(folder).exists())
        self.assertEqual(hashlib.sha256((SERVER / 'jx_linux_y').read_bytes()).hexdigest(), before)

    def test_independent_arithmetic_and_full_flow(self):
        module()
        rng = random.Random(19112026)
        cases, expected = [], []
        for _ in range(20000):
            exp, delta = rng.randrange(-2147483648, 2147483648), rng.randrange(-2147483648, 2147483648)
            threshold, mode = rng.randrange(4294967296), rng.choice([0, 1])
            scaled = word(trunc(threshold * delta, 10000)) if mode else delta
            value = word(exp + scaled)
            reached = False
            if value < 0 and scaled >= 0:
                reached = True
            else:
                value = max(0, value)
                reached = value >= word(threshold)
            if reached:
                value = word(threshold)
            percent = 0 if exp <= 0 else 1024 if exp >= threshold else (exp * 1024 // threshold) % 65536
            cases.append([exp, delta, threshold, mode])
            expected.append([scaled, {'experience': value, 'reached': reached}, percent])
        flows, flow_expected = [], []
        for _ in range(2500):
            level, current = rng.randrange(1, 64), rng.randrange(1, 64)
            exp, delta, threshold = rng.randrange(200), rng.randrange(-300, 301), rng.randrange(1, 200)
            flags, style = rng.randrange(2), rng.choice([0, 3, 5, 14])
            maximum = rng.randrange(1, 65)
            owner = rng.choice([True, True, False])
            npc_level, required = rng.randrange(1, 201), rng.randrange(1, 201)
            flows.append([level, current, exp, delta, threshold, flags, style, maximum, owner, npc_level, required])
            old_percent = min(1024, exp * 1024 // threshold)
            final_exp, final_level, final_current = exp, level, current
            events = []
            if level < maximum:
                final_exp = max(0, exp + delta)
                if final_exp >= threshold:
                    final_exp = threshold
                    if not flags:
                        final_exp, final_level, final_current = 0, level + 1, current + 1
                        if final_current <= 63:
                            if style in [0, 1, 2, 3, 14]:
                                events.append('updateSkillAddition')
                            if style == 3 and npc_level >= required:
                                events.append('castPassiveSkill')
                    if owner:
                        events.append('skillLevelScript')
            changed = False
            if owner:
                percent = 0 if final_exp <= 0 or final_level > 63 else min(1024, final_exp * 1024 // threshold)
                if final_level != level or ((old_percent ^ percent) & 65528):
                    events.append('skillSync')
                if final_level != level:
                    events.append('skillLevelNotice')
                    changed = True
            flow_expected.append([final_level, final_current, final_exp, changed, events])
        script = """import fs from 'node:fs';import {nativeSkillExpDelta,nativeSkillExpTransition,nativeSkillExpPercent,nativeSkillExpFlow} from './backend/src/pve-native-skill-exp.js';const input=JSON.parse(fs.readFileSync(0,'utf8'));const math=input.cases.map(([e,d,t,m])=>{const v=nativeSkillExpDelta(t,d,m);return [v,nativeSkillExpTransition(e,v,t),nativeSkillExpPercent(e,t)];});const flows=input.flows.map(([level,currentLevel,experience,d,t,flags,style,max,owner,npcLevel,requiredLevel])=>{const skills=Array.from({length:80},()=>({id:0,level:0,currentLevel:0,experience:0}));skills[1]={id:709,level,currentLevel,experience};const state={npcIndex:1,maxNpc:2000,npcKind:1,npcLevel,owner:owner?{id:1,skillPoints:3}:null,allSkillIncrease:2,maximumLevels:{709:max},skills};const f=nativeSkillExpFlow(state,709,d,flags,0);let reply;const events=[];for(;;){const n=f.next(reply);reply=undefined;if(n.done){const s=n.value.state.skills[1];return [s.level,s.currentLevel,s.experience,n.value.changed,events];}if(n.value.kind==='resolveSkill')reply={skillId:n.value.skillId,level:n.value.level,definition:{expSkill:1,threshold:t,style,requiredLevel,scriptId:42}};else events.push(n.value.kind);}});console.log(JSON.stringify({math,flows}));"""
        result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps({'cases': cases, 'flows': flows}), capture_output=True, text=True, cwd=ROOT, check=True, timeout=30)
        actual = json.loads(result.stdout)
        self.assertEqual(actual['math'], expected)
        self.assertEqual(actual['flows'], flow_expected)
        print(json.dumps({'independentSkillWordCases': len(cases), 'independentFullSkillFlowCases': len(flows)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
