"""Source-bound team EXP with independent word/coordinate/full-flow oracles."""
import copy
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import random
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
SERVER = Path('E:/ALL JX/NEWEST/server clone/server1')


def module():
    spec = importlib.util.spec_from_file_location('team_exp_audit', ROOT / 'tools/audit/native_pve_team_exp.py')
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


def word(value):
    value %= 4294967296
    return value - 4294967296 if value >= 2147483648 else value


def divide(value, denominator):
    if not denominator or (value == -2147483648 and denominator == -1):
        raise ValueError('division')
    return (abs(value) // abs(denominator)) * (-1 if (value < 0) != (denominator < 0) else 1)


def coordinate(player, world):
    index = player['regionIndex']
    if index < 0 or index >= world['regionCount']:
        return (0, 0)
    region = world['regions'][index]
    return (word(word(player['mapX'] * world['cellWidth']) + region['originX'] + (player['offX'] >> 10)), word(word(player['mapY'] * world['cellHeight']) + region['originY'] + (player['offY'] >> 10)))


def share(raw, level, total, count, attacker):
    factor = 100 + count if attacker else min(60, divide(word(level * math.isqrt(10000 * count)), total))
    return max(1, divide(word(raw * factor), 100))


def flow_oracle(initial, receiver_id, raw, target, attacker, mutations):
    state = copy.deepcopy(initial)
    players = {p['id']: p for p in state['players']}
    teams = {t['id']: t for t in state['teams']}
    worlds = {w['id']: w for w in state['worlds']}
    receiver, events = players[receiver_id], []

    def emit(kind, player, amount):
        event = {'kind': kind, 'player': player, 'experience': amount}
        if kind == 'selfExp':
            event['targetLevel'] = target
        events.append(event)
        for change in mutations:
            if change['after'] == len(events):
                players[change['player']]['level'] = change['level']

    if raw < 0:
        return events
    if not receiver['teamFlag']:
        emit('selfExp', receiver_id, raw)
        return events
    team = teams[receiver['teamId']]
    origin = coordinate(receiver, worlds[receiver['subworld']])

    def eligible(player_id):
        if player_id < 0:
            return False
        member = players[player_id]
        if member['subworld'] != receiver['subworld']:
            return False
        point = coordinate(member, worlds[receiver['subworld']])
        distance = word(word(word(point[0] - origin[0]) ** 2) + word(word(point[1] - origin[1]) ** 2))
        return distance <= 1048576

    flags = [False] * 8
    total, count = 0, 0
    if eligible(team['captain']):
        flags[0], count, total = True, 1, players[team['captain']]['level']
    if not flags[0] or team['memberCount'] > 0:
        for index, player_id in enumerate(team['members']):
            if not eligible(player_id):
                continue
            flags[index + 1] = True
            count += 1
            total = word(total + players[player_id]['level'])
            if count >= team['memberCount'] + 1:
                break
    if total <= 0 or count <= 0 or count > 8 or total < receiver['level']:
        return events
    if count == 1:
        emit('selfExp', receiver_id, raw)
        return events
    try:
        if flags[0]:
            captain = teams[receiver['teamId']]['captain']
            emit('selfExp', captain, share(raw, players[captain]['level'], total, count, captain == attacker))
            series_share = 25 if 0 <= receiver['series'] <= 4 else 0
            numerator = word(word(word(word(total - receiver['level']) * raw) * (100 + 15 * count)) * series_share)
            lead = divide(numerator, word(total * 10000))
            emit('leadExp', teams[receiver['teamId']]['captain'], lead)
        for slot, active in enumerate(flags[1:]):
            if active:
                player_id = teams[receiver['teamId']]['members'][slot]
                emit('selfExp', player_id, share(raw, players[player_id]['level'], total, count, player_id == attacker))
    except ValueError:
        return {'error': 'division'}
    return events


class NativeTeamExpTests(unittest.TestCase):
    def test_source_layout_and_control_flow(self):
        evidence = module().extract(SERVER)
        self.assertEqual(evidence['functions']['addExp']['functionSha256'], 'fcddeba038cd019873be127a11d8f89f69847b99a2f1299c8b91f71c908f4bdd')
        self.assertEqual(evidence['functions']['addExp']['parameters'], ['this', 'nExp', 'nTarLevel', 'nAttacker'])
        self.assertEqual(evidence['fields']['KTeam'], {'m_nCaptain': '0x8', 'm_nMember': '0xc', 'm_nMemNum': '0x28'})
        self.assertEqual(evidence['fields']['KSubWorld']['m_nCellWidth'], '0x24')
        self.assertEqual(evidence['fields']['KRegion'], {'m_nRegionX': '0x98', 'm_nRegionY': '0x9c'})
        self.assertEqual(evidence['sqrtScale'], {'address': '0x824fc08', 'bytes': '0000c842', 'value': 100})
        lines = '\n'.join(row['instruction'] for row in evidence['functions']['addExp']['instructions'])
        self.assertIn('cmp eax, 0x100000', lines)
        self.assertIn('mov eax, dword ptr [eax + 0x88aa648]', lines)

    def test_guards_and_deterministic_evidence(self):
        audit = module()
        engine = SERVER / 'jx_linux_y'
        before = hashlib.sha256(engine.read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory(dir=ROOT / 'docs/AUDIT-ECONOMY-20261113') as folder:
            output = Path(folder) / 'team.json'
            audit.compile_evidence(SERVER, output)
            audit.compile_evidence(SERVER, output, check=True)
            output.write_bytes(b'{}\n')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                audit.compile_evidence(SERVER, output, check=True)
            self.assertEqual(output.read_bytes(), b'{}\n')
            with self.assertRaisesRegex(ValueError, 'worktree'):
                audit.compile_evidence(SERVER, ROOT.parent / 'bad-team.json')
        self.assertFalse(Path(folder).exists())
        self.assertEqual(hashlib.sha256(engine.read_bytes()).hexdigest(), before)

    def test_independent_coordinate_and_dynamic_flow_oracles(self):
        module()
        rng = random.Random(17112026)
        cases, expected = [], []
        world = {'id': 0, 'regionCount': 2, 'cellWidth': 32, 'cellHeight': 64, 'regions': [{'originX': 128, 'originY': 256}, {'originX': -1024, 'originY': 4000}]}
        for _ in range(4500):
            count = rng.randrange(2, 9)
            receiver = rng.randrange(1, count + 1)
            players = [{'id': i, 'level': rng.choice([1, 30, 200, rng.randrange(-2147483648, 2147483648)]), 'series': rng.randrange(-1, 6), 'teamFlag': rng.choice([0, 1, 1, 1]), 'teamId': 0, 'subworld': rng.randrange(2), 'regionIndex': rng.randrange(-1, 3), 'mapX': rng.choice([rng.randrange(-50, 50), 2147483647, -2147483648]), 'mapY': rng.randrange(-50, 50), 'offX': rng.randrange(-4096, 4096), 'offY': rng.randrange(-4096, 4096)} for i in range(1, count + 1)]
            state = {'players': players, 'teams': [{'id': 0, 'captain': 1, 'members': list(range(2, count + 1)) + [-1] * (8 - count), 'memberCount': rng.randrange(count)}], 'worlds': [world, {**world, 'id': 1}]}
            raw, target, attacker = rng.choice([-1, 0, 1, 1000, 2147483647, rng.randrange(2147483648)]), rng.randrange(1, 201), rng.randrange(count + 1)
            mutations = [{'after': rng.randrange(1, 4), 'player': rng.randrange(1, count + 1), 'level': rng.choice([1, 2, 100, 200])}] if rng.randrange(2) else []
            cases.append([state, receiver, raw, target, attacker, mutations])
            expected.append(flow_oracle(state, receiver, raw, target, attacker, mutations))
        maps = []
        for _ in range(10000):
            p = {'regionIndex': rng.randrange(-1, 3), 'mapX': rng.randrange(-2147483648, 2147483648), 'mapY': rng.randrange(-2147483648, 2147483648), 'offX': rng.randrange(-2147483648, 2147483648), 'offY': rng.randrange(-2147483648, 2147483648)}
            maps.append(p)
        script = """import fs from 'node:fs';import {nativeTeamExpFlow,nativeMap2Mps} from './backend/src/pve-native-team-exp.js';const t=JSON.parse(fs.readFileSync('backend/src/data/native-level-up.json'));const {cases,maps,world}=JSON.parse(fs.readFileSync(0,'utf8'));const flows=cases.map(([s,id,raw,target,killer,changes])=>{let ordinal=0;const events=[];try{for(const {state,...event} of nativeTeamExpFlow(s,id,raw,target,killer,t)){events.push(event);ordinal++;for(const change of changes)if(change.after===ordinal)state.players.find(p=>p.id===change.player).level=change.level;}return events;}catch(e){if(!/division/i.test(e.message))throw e;return {error:'division'};}});console.log(JSON.stringify({flows,maps:maps.map(p=>nativeMap2Mps(p,world))}));"""
        completed = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps({'cases': cases, 'maps': maps, 'world': world}), capture_output=True, text=True, cwd=ROOT, check=True, timeout=30)
        actual = json.loads(completed.stdout)
        self.assertEqual(actual['flows'], expected)
        self.assertEqual(actual['maps'], [{'x': coordinate(p, world)[0], 'y': coordinate(p, world)[1]} for p in maps])
        print(json.dumps({'independentDynamicTeamFlowCases': len(cases), 'independentMapCoordinateCases': len(maps)}))


if __name__ == '__main__':
    unittest.main(verbosity=2)
