"""Full DirectAddExp+LevelUp oracle from integer equations and raw server1 rows."""
import copy
import json
from pathlib import Path
import random
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[2]
SERVER = ROOT.parents[1] / 'server clone/server1'


def word(value, width=32):
    return (value + 2**(width-1)) % 2**width - 2**(width-1)


def trunc(value, denominator):
    return (abs(value) // denominator) * (-1 if value < 0 else 1)


def expected(input_state, delta, exp, add):
    s = copy.deepcopy(input_state)
    old, maximum = int(s['experience']), int(s['nextLevelExp'])
    events = []
    ignored = delta > 0 and s['level'] > 199 and old >= 0
    if ignored:
        return dict(state=s, ignored=True, levelUp=False, synced=False, events=[])
    lower = word(-maximum, 64)
    if old < 0:
        candidate = lower if delta < word(lower-old, 64) else word(old+delta, 64)
    else:
        candidate = maximum if delta > word(maximum-old, 64) else word(old+delta, 64)
    candidate = max(candidate, lower)
    if s['level'] > 199 and candidate > 0:
        candidate = 0
    level_up = candidate >= maximum
    s['experience'] = str(candidate)
    if not level_up:
        events.append(dict(kind='experienceSync', opcode=198, length=9, experience=str(candidate)))
    else:
        s['experience'] = '0'
        if s['level'] <= 199:
            s['level'] += 1
            level = s['level']
            cells = exp[level-1]
            base = int(cells[1] or b'2000000000')
            base = base if 1 <= base <= 2000000000 else 2000000000
            if s['rebirth'] > 5:
                need = 4294967295
            elif s['rebirth']:
                need = base + max(0, min(int(cells[s['rebirth']+2] or b'0'), 2000000000)) * 10000
            else:
                need = base + min(int(cells[2] or b'0'), 2000000000) * 10000
            s['nextLevelExp'] = str(word(need, 64))
            s['attributePoints'] = word(s['attributePoints']+5)
            s['skillPoints'] = word(s['skillPoints']+1)
            valid_series = 0 <= s['series'] <= 4
            row = add[s['series']] if valid_series else [0]*15
            s['baseLife'] = word(s['baseLife']+row[0])
            s['baseStamina'] = word(s['baseStamina']+row[1 if s['sex'] == 0 else 2])
            s['baseMana'] = word(s['baseMana']+row[3])
            s['lifeMax'] = [s['baseLife']]*2
            s['manaMax'] = [s['baseMana']]*2
            s['staminaMax'] = s['baseStamina']
            s['staminaSitAdd'] = max(1, trunc(word(s['staminaMax']*s['staminaSitRate']), 1000))
            resist = []
            for coefficient in row[8:13]:
                value = trunc(word((min(level, 120) if coefficient < 0 else level)*coefficient), 100)
                if s['rebirth'] and valid_series:
                    value = max(value, s['rebirthResistanceFloor'])
                resist.append(value)
            s['resistance'] = resist
            s['resistanceBaseline'] = resist.copy()
            s['currentResistanceMax'] = s['resistanceMax'].copy()
            s['life'], s['mana'], s['stamina'] = max(s['lifeMax']), max(s['manaMax']), s['staminaMax']
            events.extend([dict(kind='updateCurrentData', value=1), dict(kind='setPhysicalDamage'), dict(kind='syncLevel')])
            if s['teamEnabled']:
                events.append(dict(kind='teamLevel', level=level))
            if s['tongEnabled']:
                events.append(dict(kind='tongLevel', level=level))
            events.append(dict(kind='levelScript', path='\\script\\global\\server_playerlevelup.lua', entry='main', level=level))
            if s['rebirth']:
                events.append(dict(kind='passiveTransLife'))
    return dict(state=s, ignored=False, levelUp=level_up, synced=not level_up, events=events)


class DirectAwardOracle(unittest.TestCase):
    def test_complete_drafts_from_raw_source_rows(self):
        exp = [line.split(b'\t') for line in (SERVER / 'settings/npc/player/level_exp.txt').read_bytes().splitlines()[1:]]
        add = [[int(v) for v in line.split(b'\t')[1:]] for line in (SERVER / 'settings/npc/player/level_add.txt').read_bytes().splitlines()[1:]]
        rng = random.Random(0xb2202026)
        cases = []
        for index in range(3000):
            integer = lambda: rng.randrange(-2147483648, 2147483648)
            s = dict(id=7, npcIndex=19, level=rng.randrange(1, 201), experience=str(rng.choice([rng.randrange(-2**63, 2**63), -1000, -1, 0, 999, 1000, 9007199254740993])), nextLevelExp=str(rng.choice([1000, 0, -1000, 9007199254740999, 2**63-1, -2**63])),
                     rebirth=rng.choice([0,1,2,3,4,5,6,255]), series=rng.randrange(-1,6), sex=rng.choice([0,1,-1]), teamEnabled=rng.randrange(2), tongEnabled=rng.randrange(2), gold=123, bag=[dict(u=1,k='fixture',n=1)])
            for key in ['attributePoints','skillPoints','baseLife','baseMana','baseStamina','staminaMax','staminaSitAdd','staminaSitRate','rebirthResistanceFloor','camp','life','mana','stamina']:
                s[key] = integer()
            for key, size in [('lifeMax',2),('manaMax',2),('resistance',5),('resistanceBaseline',5),('resistanceMax',5),('currentResistanceMax',5)]:
                s[key] = [integer() for _ in range(size)]
            delta = rng.choice([rng.randrange(-2**63, 2**63), -1000000, 0, 1, 1000000, -2**63, 2**63-1])
            cases.append([s, str(delta)])
        result = subprocess.run(['node','--import','./backend/test/register.mjs','backend/test/pve-native-direct-award-oracle.mjs'], input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT, timeout=60, check=True)
        actual = json.loads(result.stdout)
        self.assertEqual(len(actual), len(cases))
        for index, ((s, delta), got) in enumerate(zip(cases, actual)):
            self.assertEqual(got, expected(s, int(delta), exp, add), index)
        print('PASS 3000 complete DirectAddExp/LevelUp source-row oracle cases')


if __name__ == '__main__':
    unittest.main()
