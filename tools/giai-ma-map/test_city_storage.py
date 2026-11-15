import runpy
import struct
import unittest
from pathlib import Path


class StorageParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parse = staticmethod(runpy.run_path(str(Path(__file__).with_name('trich-ruong-thanh.py')))['object_section'])

    def record(self, script=b'\\script\\box.lua\0'):
        return struct.pack('<III', 1, 0, 0) + struct.pack('<IIiiiHH', 1, 0, 512, 1024, 0, 1, len(script)) + script

    def region(self, section):
        return struct.pack('<I', 4) + struct.pack('<8I', 0, 0, 0, 0, 0, 0, 0, len(section)) + section

    def test_valid_record_and_empty(self):
        self.assertEqual(self.parse(self.region(b'')), [])
        self.assertEqual(self.parse(self.region(self.record()))[0], {'id': 1, 'huong': 1, 'x': 512, 'y': 1024, 'script': '\\script\\box.lua', 'state': 0, 'z': 0})

    def test_truncated_or_invalid_record(self):
        cases = [b'', struct.pack('<I', 64), self.region(self.record())[:-1], self.region(self.record(b'x')), self.region(self.record()) + b'']
        # The final case declares a record count larger than its payload.
        cases[-1] = self.region(struct.pack('<III', 2, 0, 0) + self.record()[12:])
        for data in cases:
            with self.subTest(data=data[:20]), self.assertRaises(ValueError):
                self.parse(data)

    def test_unexpected_flags_and_trailing_bytes(self):
        for section in [struct.pack('<III', 0, 1, 0), self.record() + b'x', struct.pack('<III', 1, 0, 0) + b'x']:
            with self.subTest(section=section), self.assertRaises(ValueError):
                self.parse(self.region(section))


if __name__ == '__main__':
    unittest.main()
