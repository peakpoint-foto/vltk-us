"""Seeded whole-scene composition reference; inner math has separate source oracles."""
import json
from pathlib import Path
import random
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[2]


class TeamAwardOracle(unittest.TestCase):
    def test_complete_scene_and_operation_sequence(self):
        rng = random.Random(0xb2402026)
        cases = []
        for _ in range(450):
            count = rng.randint(1, 8)
            players = []
            for index in range(count):
                root = dict(level=rng.choice([1,30,99,100,199,200]), action=rng.choice([0,0,0,10,21]), fightMode=rng.choice([0,1,1,1]),
                            teamFlag=rng.choice([0,1,1,1]), subworld=rng.randrange(2), mapX=rng.choice([-32,0,1,32,33,100]), regionIndex=rng.choice([-1,0,0,0]),
                            skillExpBonus=rng.choice([-120,0,100]), percent=rng.choice([-200,0,50,100]), points=rng.choice([[0,0],[5,12],[-9,9],[10,-10]]),
                            botEnabled=rng.randrange(2), botStarted=rng.randrange(2), botMode=rng.choice([0,4]), worldFlags=rng.choice([0,4]), timeState=rng.choice([0,1,2]),
                            dailyExp=rng.choice([0,80,100]), maxDailyExp=rng.choice([0,100,10000]), lastDay=rng.choice([1,2]), rebirth=rng.choice([0,1,6,255]))
                players.append(dict(root=root, experience=str(rng.choice([-900,0,990,1000,9007199254740993])), nextLevelExp=str(rng.choice([1000,9007199254741993])),
                                    skillExperience=rng.choice([0,90,100]), leadership=dict(level=rng.choice([0,1,2,99,100]),experience=rng.choice([0,90,1000,4294967295])),
                                    partnerLevel=rng.choice([1,30,99,100]), className=rng.choice(['KFightPartner','KFightPartner','KPartner']), index=rng.choice([-1,0,0,4]), callOut=rng.randrange(2)))
            cases.append(dict(players=players, seed=rng.randrange(2**32), receiver=rng.randint(1,count), attacker=rng.choice([0,1,count,99]), raw=rng.choice([-1,0,1,20,1000,10000000,2147483647]), target=rng.randint(1,200)))
        result = subprocess.run(['node','--import','./backend/test/register.mjs','backend/test/pve-native-team-award-oracle.mjs'], input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT, timeout=120)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), dict(completeTeamAwardCases=len(cases)))
        print(result.stdout)


if __name__ == '__main__':
    unittest.main()
