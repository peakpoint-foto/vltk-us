"""Validate checked-in distance source evidence and reject stale/unowned outputs."""
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('native_distance_source', ROOT / 'tools/audit/native_pve_distance.py')
SOURCE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SOURCE)
ENGINE = Path('E:/ALL JX/NEWEST/server clone/server1/jx_linux_y')
EVIDENCE = ROOT / 'docs/AUDIT-ECONOMY-20261113/native-distance-evidence.json'


class DistanceEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = SOURCE.extract(ENGINE)

    def test_checked_in_source_is_exact_and_reproducible(self):
        self.assertEqual(EVIDENCE.read_bytes(), SOURCE.encoded(self.evidence))
        self.assertEqual(hashlib.sha256(EVIDENCE.read_bytes()).hexdigest(), '5ceac9764cce16ad6d14559beb1e7f21fc86e56b7a5177ccc718607f211cc4a3')
        self.assertEqual(self.evidence['regionCells']['width']['value'], 16)
        self.assertEqual(self.evidence['regionCells']['height']['value'], 32)
        self.assertFalse(self.evidence['maxNpc']['runtimeValueObserved'])

    def test_calc_exp_calls_distance_three_times_and_load_is_explicit(self):
        functions = self.evidence['functions']
        calls = [row for row in functions['calcExp']['instructions'] if row.get('target') == functions['distance']['symbol']]
        self.assertEqual(len(calls), 3)
        loads = [row for row in functions['distance']['instructions'] if row['address'] == '0x80b5140']
        self.assertEqual(loads, [{'address': '0x80b5140', 'instruction': 'mov eax, dword ptr [0x82bb4a8]'}])

    def test_changed_engine_is_rejected_before_decoding(self):
        with tempfile.TemporaryDirectory(prefix='b26-distance-', dir=ROOT) as directory:
            fake = Path(directory) / 'not-an-engine'
            fake.write_bytes(b'invalid')
            with self.assertRaisesRegex(ValueError, 'Unaudited'):
                SOURCE.extract(fake)

    def test_stale_check_never_overwrites_evidence_and_output_stays_owned(self):
        with tempfile.TemporaryDirectory(prefix='b26-distance-', dir=ROOT) as directory:
            stale = Path(directory) / 'evidence.json'
            stale.write_bytes(b'stale')
            with self.assertRaisesRegex(ValueError, 'Stale'):
                SOURCE.compile_evidence(ENGINE, stale, check=True)
            self.assertEqual(stale.read_bytes(), b'stale')
        with self.assertRaisesRegex(ValueError, 'stay in this worktree'):
            SOURCE.compile_evidence(ENGINE, ROOT.parent / 'unowned-b26-evidence.json')


if __name__ == '__main__':
    unittest.main()
