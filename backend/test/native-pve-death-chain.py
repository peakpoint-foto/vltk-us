"""Verify source death-chain ordering without executing the game."""
import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')
SPEC = importlib.util.spec_from_file_location('death_chain_source', ROOT / 'tools/audit/native_pve_death_chain.py')
SOURCE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SOURCE)


class DeathChainTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = SOURCE.extract(ENGINE)

    def test_checked_in_evidence_matches_pinned_native_functions(self):
        artifact = ROOT / 'docs/AUDIT-ECONOMY-20261113/native-death-chain-evidence.json'
        self.assertEqual(artifact.read_bytes(), SOURCE.encoded(self.evidence))
        self.assertEqual(len(self.evidence['functions']), 5)
        self.assertEqual(self.evidence['functions']['punish']['parameters'], ['this', 'nMode', 'nBelongPlayer', 'nAttacker'])

    def test_normal_death_award_path_keeps_ledger_until_after_punish(self):
        rows = {r['address']: r for r in self.evidence['functions']['death']['instructions']}
        expected = [('0x809df60', '_ZN14KSkillAutoCast8AutoCastEi'), ('0x809e009', '_ZN16KNpcDeathCalcExp7CalcExpEi'), ('0x809e046', '_ZN4KNpc11DeathPunishEiii'), ('0x809e04e', '_ZN16KNpcDeathCalcExp5ClearEv')]
        self.assertEqual([rows[address]['target'] for address, _ in expected], [target for _, target in expected])
        self.assertEqual(rows['0x809dfee']['instruction'], 'cmp dword ptr [edx + 0x24], 1')
        self.assertEqual(rows['0x809dfd1']['instruction'], 'jbe 0x809e3e2')
        self.assertEqual(rows['0x809df84']['instruction'], 'mov dword ptr [esi + 0x214], 0xa')

    def test_revive_and_translation_precede_death_and_partner_owner_resolution(self):
        rows = {r['address']: r for r in self.evidence['functions']['killed']['instructions']}
        self.assertEqual(rows['0x809e485']['target'], '_ZN7KPlayer21CheckAndReviveOnDeathEv')
        self.assertEqual(rows['0x809e48c']['instruction'], 'jne 0x809e58f')
        self.assertEqual(rows['0x809e492']['instruction'], 'mov dword ptr [edi + 0x117c], 0')
        self.assertEqual(rows['0x809e4c3']['target'], '_ZN4KNpc9TranslateEPiS0_')
        self.assertEqual(rows['0x809e580']['target'], '_ZN4KNpc7DoDeathEii')
        death = {r['address']: r for r in self.evidence['functions']['death']['instructions']}
        self.assertEqual(death['0x809e2a1']['instruction'], 'mov edi, dword ptr [eax + 0x20404]')

    def test_changed_engine_stale_and_unowned_outputs_reject(self):
        with tempfile.TemporaryDirectory(prefix='b29-death-', dir=ROOT) as directory:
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
            SOURCE.compile_evidence(ENGINE, ROOT.parent / 'unowned-death.json')


if __name__ == '__main__':
    unittest.main()
