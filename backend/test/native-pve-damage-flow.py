"""Offline source evidence and an independent signed-word full CalcDamage model."""
import copy
import ctypes
import hashlib
import importlib.util
import json
from pathlib import Path
import random
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')
SPEC = importlib.util.spec_from_file_location('damage_flow_source', ROOT / 'tools/audit/native_pve_damage_flow.py')
SOURCE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SOURCE)
word = lambda n: ctypes.c_int32(n).value


def divide(a, b):
    return (abs(a) // abs(b)) * (-1 if (a < 0) != (b < 0) else 1)


def percent(a, b, divisor=100):
    return divide(word(a * b), divisor)


def npc(index, kind=0):
    return dict(index=index, nativeIndex=index, generation=1, kind=kind, action=0, regionIndex=0, ignoreDamage=0, playerId=0, lastDamageIndex=0, hurtArgument=7, life=100, mana=100, lifeMax=[100, 100], manaMax=[100, 100], staticShield=0, dynamicShield=0,
                resistance=dict(current=[0]*5, minimum=[0]*5, maximum=[75]*5, returned=0), anti=dict(current=[0]*5, maximum=[0]*5),
                reflection={key: dict(percent=0, flat=0) for key in ['melee', 'range', 'poison']}, effects=dict(poisonToMana=0, absorbYin=0, absorbYan=0, manaShield=0, damageToMana=0), partner=None,
                contribution=dict(npcIndex=index, entries=[dict(player=0, damage=0, ticks=0) for _ in range(3)]))


def evaluate(original, incoming, config):
    scene, attack = copy.deepcopy((original, incoming))
    npcs = {n['index']: n for n in scene['npcs']}
    players = {p['id']: p for p in scene['players']}
    teams = {t['id']: t for t in scene['teams']}
    events = []

    def draw(bound):
        if not bound:
            return 0
        scene['rngSeed'] = (scene['rngSeed'] * 3877 + 29573) % 2**32
        return scene['rngSeed'] % bound

    def callback(kind, target, attacker, depth, **fields):
        events.append(dict(kind=kind, target=target['index'], attacker=attacker['index'], depth=depth, **fields))
        if not config['mutate']:
            return
        if kind == 'removeStateSkillEffect':
            target['dynamicShield'] = config['dynamic']
            target['effects']['manaShield'] = config['manaShield']
            scene['shieldSkills'][0] = 33
            if attack['totalDamage'] is not None:
                attack['totalDamage']['value'] = config['total']
        elif kind == 'autoCast':
            target['life'] = word(target['life'] + config['heal'])
            attacker['hurtArgument'] = 19
            scene['rngSeed'] ^= 0xa57017
        elif kind == 'doHurt':
            target['life'] = word(target['life'] + config['hurtHeal'])
        elif kind == 'killedByNpc':
            if config['killHeal'] is not None:
                target['life'] = config['killHeal']
            for n in scene['npcs']:
                if n is not target:
                    n['effects']['absorbYin'] = config['absorb']

    def calculate(a, depth=0):
        n, source = npcs[a['target']], npcs[a['attacker']]
        if n['action'] in [10, 21] or n['regionIndex'] < 0 or source['nativeIndex'] == 0:
            return 0
        total = word(a['minimum'] + a['maximum'])
        if total <= 0:
            return 1
        delta = word(a['maximum'] - a['minimum'])
        raw = max(0, word((a['maximum'] if delta < 0 else a['minimum']) + draw(abs(delta))))
        if raw <= 0:
            return 1
        if n['ignoreDamage']:
            return 0
        typ = a['type']
        if typ == 5:
            resistance = 0
        elif typ == 6:
            resistance = min(95, n['resistance']['returned'])
        else:
            value = max(word(n['resistance']['current'][typ] - source['anti']['current'][typ]), n['resistance']['minimum'][typ])
            ceiling = word(n['resistance']['maximum'][typ] - source['anti']['maximum'][typ])
            adjusted = value if value <= ceiling else word(ceiling + divide(word(word(95-ceiling) * word(value-ceiling)), 400))
            resistance = min(95, adjusted)
        damage = raw
        if n['staticShield'] > 0:
            if damage < n['staticShield']:
                n['staticShield'] -= damage
                return 1
            damage = word(damage - n['staticShield'])
            n['staticShield'] = 0
            for i in range(len(scene['shieldSkills'])-1, -1, -1):
                callback('removeStateSkillEffect', n, source, depth, skillId=scene['shieldSkills'][i], remove=1)
        if n['dynamicShield'] > 0 and a['totalDamage'] is not None and a['totalDamage']['value'] > 0:
            damage = max(1, word(damage - divide(word(n['dynamicShield'] * (total >> 1)), a['totalDamage']['value'])))
        factor = word(100 - resistance)
        damage = word(divide(damage, 100) * factor) if damage > 20000000 else percent(damage, factor)
        if damage == 0:
            return 1
        if a['attacker'] > 0 and typ != 6:
            reflected = 0
            if not a['stateHurt'] or typ == 4:
                reflection = n['reflection']['poison' if a['stateHurt'] else 'melee' if a['isMelee'] else 'range']
                reflected = word(percent(damage, reflection['percent']) + reflection['flat'])
            calculate(dict(target=a['attacker'], attacker=n['nativeIndex'], minimum=reflected, maximum=reflected, type=6, isMelee=0, totalDamage=None, realDamage=None, doHurt=0, stateHurt=0), depth+1)
        if n['kind'] in [1, 2] and source['kind'] in [1, 2]:
            damage = percent(damage, scene['pvpRate'])
        if damage > 0 and n['kind'] == 1:
            p = players[n['playerId']]
            if p['damageCounter']:
                p['damageCount'] = word(p['damageCount'] + damage)
        n['lastDamageIndex'] = a['attacker']
        effects = n['effects']
        def mana_clamp(value):
            maximum = max(n['manaMax'])
            return maximum if value > maximum else max(0, value)
        if typ == 4 and effects['poisonToMana']:
            n['mana'] = mana_clamp(word(n['mana']-percent(damage, effects['poisonToMana'])))
        absorption = max(effects['absorbYin'], effects['absorbYan'])
        if damage > 0 and absorption > 0:
            damage = word(damage-percent(damage, absorption, 1000))
        if effects['manaShield'] > 0:
            allocation = percent(damage, effects['manaShield'])
            remaining = word(n['mana']-allocation)
            n['mana'] = max(0, remaining)
            if remaining >= 0:
                damage = word(damage-allocation)
        if n['kind'] not in [1, 2]:
            owner = source['playerId'] if source['kind'] == 1 else source['partner']['player']['id'] if source['kind'] == 2 and source['partner'] and source['partner']['type'] == 1 and source['partner']['player'] is not None else 0
            amount = damage if word(n['life']-damage) > 0 else n['life']
            if owner:
                p = players[owner]
                if p['npcIndex'] <= 0:
                    owner = 0
                elif p['teamFlag']:
                    owner = teams[p['teamId']]['captain']
                    if not owner or players[owner]['npcIndex'] <= 0:
                        owner = 0
            if owner and n['kind'] == 0:
                entries = n['contribution']['entries']
                matching = next((entry for entry in entries if entry['player'] == owner), None)
                empty = next((entry for entry in entries if entry['player'] == 0), None)
                selected = matching if matching is not None else empty
                if selected is not None:
                    selected.update(player=owner, damage=word(selected['damage']+amount), ticks=1200)
        if a['realDamage'] is not None:
            a['realDamage']['value'] = damage
        n['life'] = word(n['life']-damage)
        if damage > 0:
            n['mana'] = mana_clamp(word(n['mana']+percent(damage, effects['damageToMana'])))
            threshold = divide(max(n['lifeMax']), 4)
            if 0 < n['life'] < threshold <= word(n['life']+damage):
                callback('autoCast', n, source, depth, argument=n['nativeIndex'])
            if a['doHurt'] > draw(100):
                callback('doHurt', n, source, depth, argument=source['hurtArgument'])
        if n['life'] <= 0:
            callback('killedByNpc', n, source, depth, argument=a['attacker'])
            return 0
        n['life'] = min(n['life'], max(n['lifeMax']))
        return 1

    result = calculate(attack)
    return dict(state=scene, attack=attack, nativeResult=result), events


class NativeDamageFlowTests(unittest.TestCase):
    def test_source_evidence_and_runtime_vector_provenance(self):
        evidence = SOURCE.extract(ENGINE)
        artifact = ROOT / 'docs/AUDIT-ECONOMY-20261113/native-damage-flow-evidence.json'
        self.assertEqual(artifact.read_bytes(), SOURCE.encoded(evidence))
        self.assertEqual(hashlib.sha256(artifact.read_bytes()).hexdigest(), 'e62c573ce6f04f3b618a86ed69b5f7f62135667925313923b92160647569eaca')
        self.assertEqual(evidence['fields']['KNpc']['m_cAntiHitRecover'] + evidence['fields']['TNpcMagicAttrib']['nCurrentData'], 0x1298)
        self.assertFalse(evidence['shieldSkills']['runtimeValuesObserved'])

    def test_changed_engine_stale_and_unowned_output_rejected(self):
        with tempfile.TemporaryDirectory(prefix='b28-damage-', dir=ROOT) as directory:
            fake = Path(directory) / 'fake'
            fake.write_bytes(b'invalid')
            with self.assertRaisesRegex(ValueError, 'Unaudited'):
                SOURCE.extract(fake)
            stale = Path(directory) / 'stale.json'
            stale.write_bytes(b'stale')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                SOURCE.compile_evidence(ENGINE, stale, True)
            self.assertEqual(stale.read_bytes(), b'stale')
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            SOURCE.compile_evidence(ENGINE, ROOT.parent / 'unowned-damage.json')

    def test_full_signed_word_state_and_operation_oracle(self):
        rng = random.Random(0xb28003)
        cases = []
        for i in range(1200):
            one, two, target, partner, zero = npc(11, 1), npc(12, 1), npc(100), npc(13, 2), npc(0)
            one['playerId'], two['playerId'], zero['regionIndex'] = 1, 2, -1
            players = [dict(id=j, npcIndex=10+j, teamFlag=0, teamId=-1, damageCounter=rng.randrange(2), damageCount=rng.randint(-2147483648, 2147483647)) for j in [1, 2]]
            partner['partner'] = dict(type=rng.choice([0, 1]), player=players[rng.randrange(2)])
            teams = []
            if rng.randrange(2):
                teams = [dict(id=0, captain=2)]
                for p in players:
                    p['teamFlag'], p['teamId'] = 1, 0
            target['kind'] = rng.choice([0, 0, 0, 1, 2, 3])
            if target['kind'] == 1:
                target['playerId'] = 3
                players.append(dict(id=3, npcIndex=100, teamFlag=0, teamId=-1, damageCounter=1, damageCount=0))
            if i % 11 == 0:
                target['nativeIndex'] = 0
            scene = dict(maxNpc=2000, rngSeed=rng.randrange(2**32), pvpRate=rng.choice([-10, 0, 50, 100, 2147483647]), shieldSkills=rng.choice([[], [10], [10, 20]]), npcs=[one, two, target, partner, zero], players=players, teams=teams)
            ordinary = i < 600
            value = (lambda: rng.choice([-100, 0, 1, 25, 50, 100, 200, 1000])) if ordinary else (lambda: rng.randint(-2147483648, 2147483647))
            for n in [one, two, target, partner]:
                n['life'] = rng.choice([0, 1, 5, 20, 30, 100, 2147483647])
                n['mana'] = value()
                n['staticShield'], n['dynamicShield'] = rng.choice([0, 0, 5, 20]), rng.choice([0, 0, 20, 2147483647])
                n['resistance'] = dict(current=[value() for _ in range(5)], minimum=[value() for _ in range(5)], maximum=[value() for _ in range(5)], returned=value())
                n['anti'] = dict(current=[value() for _ in range(5)], maximum=[value() for _ in range(5)])
                n['effects'] = {key: value() for key in n['effects']}
                n['reflection'] = {key: dict(percent=value(), flat=value()) for key in ['melee', 'range', 'poison']}
            target['action'] = rng.choice([0, 0, 0, 10, 21])
            target['ignoreDamage'] = rng.choice([0, 0, 0, 1])
            minimum, maximum = rng.choice([(10, 10), (0, 0), (-5, 8), (1, 100), (40, 50), (20000001, 20000001), (2147483647, 2147483647)]) if ordinary else (value(), value())
            attack = dict(target=100, attacker=rng.choice([11, 13, 0]), minimum=minimum, maximum=maximum, type=rng.randrange(7), isMelee=rng.randrange(2), totalDamage=rng.choice([None, dict(value=100), dict(value=-1)]), realDamage=dict(value=-99), doHurt=rng.choice([0, 50, 100]), stateHurt=rng.randrange(2))
            config = dict(mutate=bool(rng.randrange(2)), dynamic=rng.choice([0, 20]), manaShield=rng.choice([0, 50, 100]), total=rng.choice([1, 100, 1000]), heal=rng.choice([0, 50]), hurtHeal=rng.choice([0, 100]), killHeal=rng.choice([None, 0, 50]), absorb=rng.choice([0, 500]))
            expected, events = evaluate(scene, attack, config)
            cases.append(dict(scene=scene, attack=attack, config=config, expected=expected, events=events))
        event_counts = {kind: sum(event['kind'] == kind for case in cases for event in case['events']) for kind in ['removeStateSkillEffect', 'autoCast', 'doHurt', 'killedByNpc']}
        self.assertTrue(all(count > 0 for count in event_counts.values()), event_counts)
        result = subprocess.run(['node', '--import', './backend/test/register.mjs', 'backend/test/pve-native-damage-flow-oracle.mjs'], input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT, timeout=90)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), dict(completeDamageFlowCases=len(cases)))
        print(result.stdout)
        print(json.dumps({'oracleCallbackCoverage': event_counts}))


if __name__ == '__main__':
    unittest.main()
