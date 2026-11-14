"""Independent source/provenance and Fraction oracle checks; never run native ELF."""
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
SERVER = ROOT.parents[1] / 'server clone' / 'server1'
sys.path.insert(0, str(ROOT / 'tools' / 'audit'))
import native_pve_partner_exp as source


class SourceGuards(unittest.TestCase):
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
