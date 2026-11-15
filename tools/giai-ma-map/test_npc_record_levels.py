import runpy
import struct
import unittest
from pathlib import Path


class NpcRecordLevelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parse = staticmethod(runpy.run_path(str(Path(__file__).with_name('trich-cap-quai-region.py')))['npc_records'])

    def region(self, payload):
        return struct.pack('<I6I', 3, 0, 0, 0, 0, 0, len(payload)) + payload

    def record(self, level=15, kind=0, script=b'\0'):
        row = bytearray(60)
        struct.pack_into('<3I', row, 0, 34, 50000, 100000)
        struct.pack_into('<H', row, 48, level)
        struct.pack_into('<hBBH', row, 54, kind, 5, 2, len(script))
        return struct.pack('<3I', 1, 0, 0) + row + script

    def test_layout_and_empty(self):
        self.assertEqual(self.parse(self.region(b'')), [])
        self.assertEqual(self.parse(self.region(self.record()))[0], {'tpl': 34, 'x': 50000, 'y': 100000, 'level': 15, 'series': 2, 'kind': 0, 'camp': 5, 'script': ''})
        self.assertEqual(self.parse(self.region(self.record(90, 3)))[0]['level'], 90)

    def test_bad_boundaries(self):
        for data in [b'', struct.pack('<I', 3), self.region(self.record())[:-1], self.region(self.record() + b'x'), self.region(self.record(script=b'a'))]:
            with self.subTest(data=data[:28]), self.assertRaises(ValueError):
                self.parse(data)

    def test_bad_level_kind_and_length(self):
        for payload in [self.record(0), self.record(201), self.record(kind=-1), self.record(script=b'a' * 128 + b'\0'), struct.pack('<3I', 2, 0, 0) + self.record()[12:]]:
            with self.subTest(payload=payload[:16]), self.assertRaises(ValueError):
                self.parse(self.region(payload))


if __name__ == '__main__':
    unittest.main()
