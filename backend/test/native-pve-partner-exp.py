"""Independent source/provenance and Fraction oracle checks; never run native ELF."""
import io
import copy
import json
import random
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fractions import Fraction

ROOT = Path(__file__).resolve().parents[2]
SERVER = ROOT.parents[1] / 'server clone' / 'server1'
sys.path.insert(0, str(ROOT / 'tools' / 'audit'))
import native_pve_partner_exp as source

TABLE = json.loads((ROOT / 'backend/src/native-partner-exp.json').read_text())
MAX_BITS = 0x7f7fffff


def from_bits(bits):
    return struct.unpack('!f', struct.pack('!I', bits))[0]


def bits(value):
    return struct.unpack('!I', struct.pack('!f', value))[0]


def power(exponent):
    return Fraction(2 ** exponent) if exponent >= 0 else Fraction(1, 2 ** -exponent)


def rounded_live(value, precision, mode):
    if not value:
        return Fraction(0)
    magnitude = abs(value)
    exponent = magnitude.numerator.bit_length() - magnitude.denominator.bit_length()
    while magnitude < power(exponent):
        exponent -= 1
    while magnitude >= power(exponent + 1):
        exponent += 1
    quantum = power(exponent - precision + 1)
    scaled = magnitude / quantum
    lower, remainder = divmod(scaled.numerator, scaled.denominator)
    if (mode == 0 and (2 * remainder > scaled.denominator or
                      2 * remainder == scaled.denominator and lower % 2) or
            remainder and (mode == 1 and value < 0 or mode == 2 and value > 0)):
        lower += 1
    return (-1 if value < 0 else 1) * lower * quantum


def stored_bits(value, mode, negative_zero=False):
    """Independent binary search over the actual IEEE32 positive bit lattice."""
    sign = 0x80000000 if value < 0 or not value and negative_zero else 0
    if not value:
        return sign
    magnitude = abs(value)
    lo, hi = 0, MAX_BITS
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if Fraction(from_bits(mid)) <= magnitude:
            lo = mid
        else:
            hi = mid - 1
    lower = Fraction(from_bits(lo))
    if lower == magnitude:
        return sign | lo
    if mode == 0:
        # The overflow neighbor is 2^128, halfway tie rounds to infinity.
        upper = power(128) if lo == MAX_BITS else Fraction(from_bits(lo + 1))
        up = magnitude - lower > upper - magnitude or magnitude - lower == upper - magnitude and lo % 2
    else:
        up = mode == 1 and bool(sign) or mode == 2 and not sign
    return sign | (lo + int(bool(up)))


def oracle(op, a, b, cw):
    precision = {0: 24, 2: 53, 3: 64}[(cw >> 8) & 3]
    mode = (cw >> 10) & 3
    right = from_bits(b)
    if op == 'add':
        left = from_bits(a)
        value = Fraction(left) + Fraction(right)
        zero = a == b == 0x80000000 or mode == 1 and not (a == b == 0)
    else:
        value = Fraction(a) * Fraction(right) if op == 'product' else Fraction(a) / Fraction(right)
        zero = (a < 0) != bool(b & 0x80000000)
    live = rounded_live(value, precision, mode)
    integer = int(live)
    if not -2147483648 <= integer <= 2147483647:
        integer = -2147483648
    return [stored_bits(live, mode, zero), integer]


def word(value):
    return (value + 2**31) % 2**32 - 2**31


def normalize(state):
    result = copy.deepcopy(state)
    for group in ['attrs', 'growth']:
        result[group] = {k: bits(v) for k, v in result[group].items()}
    for key in ['lifeRestore', 'restoreRate']:
        result[key] = bits(result[key])
    return result


def flow_oracle(case):
    state = copy.deepcopy(case['state'])
    events, calls = [], 0
    npc = state['npc']
    def info(width, sub, value):
        events.append(dict(kind='partnerInfo', width=width, subProtocol=sub, value=value % 2**(width * 8)))
    def level_up():
        if npc is None or npc['level'] > 99:
            return
        npc['level'] = word(npc['level'] + 1)
        state['currentExp'] = 0
        state['nextLevelExp'] = TABLE['levels'][npc['level'] - 1]
        for index, key in enumerate(['life', 'strength', 'hit', 'defence', 'speed', 'luck']):
            stored, value = oracle('add', bits(state['attrs'][key]), bits(state['growth'][key]), state['controlWord'])
            state['attrs'][key] = from_bits(stored)
            if index == 0:
                npc['lifeMax'] = npc['lifeMaxYin'] = npc['lifeMaxYan'] = value
                state['lifeRestore'] = from_bits(oracle('product', value, bits(state['restoreRate']), state['controlWord'])[0])
            elif index == 1:
                damage = word(int(Fraction(value, 5)) + 1)
                npc['physicalDamage']['values'] = [damage, 0, damage]
            elif index == 2:
                npc['attackRating'] = npc['currentAttackRating'] = value
            elif index == 3:
                npc['defend'] = npc['currentDefend'] = value
            elif index == 4:
                npc['walkSpeed'] = npc['runSpeed'] = npc['currentWalkSpeed'] = npc['currentRunSpeed'] = value
            info(4 if index == 0 else 2, 13 + index, value)
        state['attrs']['currentLuck'] = state['attrs']['luck']
        info(2, 34, int(state['attrs']['currentLuck']))
        # Source table coefficients are exact quarters; level is at most100.
        resists = [int(Fraction(init) + (npc['level'] - 1) * Fraction(inc)) for init, inc in TABLE['resists'][npc['series']]] if 0 <= npc['series'] <= 4 else [0] * 5
        npc['baseResists'] = resists
        npc['yinResists'] = resists.copy()
        events.append(dict(kind='resetPartnerAttributes', flag=1))
        events.append(dict(kind='recalculatePartnerStates'))
        npc['life'] = max(npc['lifeMaxYin'], npc['lifeMaxYan'])
        if state['owner'] is not None:
            events.append(dict(kind='findPartner'))
            if case['findIndex'] >= 0:
                events.append(dict(kind='partnerLevelScript', path='\\script\\partner\\partner_levelup_server.lua', entry='main', format='dd', index=word(case['findIndex'] + 1), level=npc['level']))
                events.append(dict(kind='partnerBroadcastLevel'))
        if state['observerLock'] == 0:
            events.append(dict(kind='partnerLevelObservers', event=16, value=npc['level'], extra=0))
    if npc is not None and not (npc['level'] > 99 and case['experience'] > 0):
        remainder = state['currentExp'] = word(state['currentExp'] + case['experience'])
        if case['stacking']:
            while remainder >= state['nextLevelExp']:
                remainder = word(remainder - state['nextLevelExp'])
                calls += 1
                level_up()
            state['currentExp'] = remainder
        elif remainder >= state['nextLevelExp']:
            calls += 1
            level_up()
        info(4, 19, state['currentExp'])
    return dict(state=normalize(state), events=events, levelCalls=calls)


class IndependentOracle(unittest.TestCase):
    def test_numeric_and_complete_nonmutating_callback_flows(self):
        rng = random.Random(0xb2102026)
        profiles = [0x7f | pc << 8 | rc << 10 for pc in [0, 2, 3] for rc in range(4)]
        edges = [0, 0x80000000, 1, 0x80000001, 0x007fffff, 0x00800000,
                 0x3f800000, 0xbf800000, 0x4b800000, MAX_BITS, MAX_BITS | 0x80000000]
        math = []
        for cw in profiles:
            for index in range(500):
                a = edges[index % len(edges)] if index < 100 else rng.randrange(MAX_BITS + 1) | rng.randrange(2) << 31
                b = rng.choice(edges) if index < 100 else rng.randrange(MAX_BITS + 1) | rng.randrange(2) << 31
                integer = rng.choice([0, -2147483648, 2147483647, 1, -1]) if index < 100 else rng.randint(-2147483648, 2147483647)
                math.extend([['add', a, b, cw], ['product', integer, b, cw], ['ratio', integer, b if b & 0x7fffffff else 1, cw]])
        flows = []
        for index in range(600):
            level = rng.randint(1, 100)
            cw, init_cw = rng.choice(profiles), rng.choice(profiles)
            npc = dict(id=19, level=level, series=rng.randint(-1, 5), physicalDamage=dict(type=13, values=[2, 3, 4]), baseResists=[9]*5, yinResists=[8]*5)
            for key in ['lifeMax','lifeMaxYin','lifeMaxYan','life','attackRating','currentAttackRating','defend','currentDefend','walkSpeed','runSpeed','currentWalkSpeed','currentRunSpeed']:
                npc[key] = rng.randint(0, 100)
            attrs = {k: rng.randint(-1000, 1000) / 4 for k in ['life','strength','hit','defence','speed','luck','currentLuck']}
            growth = {k: rng.randint(-100, 100) / 8 for k in ['life','strength','hit','defence','speed','luck']}
            state = dict(id=17, npc=npc if index % 17 else None, owner=dict(id=7) if index % 3 else None, controlWord=cw, observerLock=index % 2,
                         currentExp=rng.choice([rng.randint(0, 1000000), 2147483647, -2147483648]), nextLevelExp=TABLE['levels'][level-1], attrs=attrs, growth=growth,
                         restoreRate=from_bits(oracle('ratio', TABLE['restoreNumerator'], bits(10000), init_cw)[0]), lifeRestore=0, gold=1000, bag=[dict(u=1,k='fixture',n=1)])
            flows.append(dict(state=state, experience=rng.randint(-1000000, 1000000), stacking=rng.choice([0,1,-1]), findIndex=rng.choice([-1,0,3,2147483647])))
        result = subprocess.run(['node','--import','./backend/test/register.mjs','backend/test/pve-native-partner-exp-oracle.mjs'], input=json.dumps(dict(math=math,flows=flows)), text=True, capture_output=True, cwd=ROOT, check=True, timeout=90)
        actual = json.loads(result.stdout)
        self.assertEqual(len(actual['math']), len(math))
        for index, (case, value) in enumerate(zip(math, actual['math'])):
            self.assertEqual(value, oracle(*case), (index, case))
        self.assertEqual(len(actual['flows']), len(flows))
        for index, (case, value) in enumerate(zip(flows, actual['flows'])):
            self.assertEqual(value, flow_oracle(case), index)
        print(f'PASS {len(math)} Fraction/IEEE32 lattice cases; {len(flows)} complete flow cases')


class SourceGuards(unittest.TestCase):
    def test_checked_in_catalog_and_evidence_match_current_native_source(self):
        source.compile_evidence(SERVER, ROOT / 'docs/AUDIT-ECONOMY-20261113/native-partner-exp-evidence.json', ROOT / 'backend/src/native-partner-exp.json', check=True)

    def test_changed_input_between_hash_and_parse_cannot_emit_unpinned_data(self):
        target = (SERVER / source.FILES['levels'][0]).resolve()
        original_open = Path.open
        reads = 0
        content = target.read_bytes().replace(b'1\t100\r', b'1\t101\r', 1)
        def swapping_open(path, mode='r', *args, **kwargs):
            nonlocal reads
            if path.resolve() == target:
                reads += 1
                if reads >= 2:
                    return io.BytesIO(content) if 'b' in mode else io.StringIO(content.decode('ascii'))
            return original_open(path, mode, *args, **kwargs)
        with patch.object(Path, 'open', swapping_open):
            with self.assertRaises(ValueError):
                source.extract(SERVER)

    def test_invalid_second_destination_cannot_overwrite_first(self):
        with tempfile.TemporaryDirectory(prefix='b21-output-guard-', dir=ROOT / 'backend' / 'test') as temp:
            directory = Path(temp).resolve()
            self.assertIn(ROOT, directory.parents)
            first = directory / 'evidence.json'
            first.write_text('preserved', encoding='ascii')
            outside = Path(tempfile.gettempdir()) / 'b21-outside-forbidden.json'
            with self.assertRaises(ValueError):
                source.compile_evidence(SERVER, first, outside)
            self.assertEqual(first.read_text(encoding='ascii'), 'preserved')


if __name__ == '__main__':
    unittest.main()
