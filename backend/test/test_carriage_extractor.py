"""Boundary regressions for the offline server NPC-section reader."""
import importlib.util
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("carriage_extractor", ROOT / "tools/trich-xa-phu-pak.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def region(npc_section, extra=None):
    if extra is None:
        extra = record("\\script\\other车夫.lua\0")
    parts = [bytes(2048), bytes(36), npc_section, extra, b"", b""]
    offset = 0
    table = []
    for part in parts:
        table.extend([offset if part else 0, len(part)])
        offset += len(part)
    return struct.pack("<13I", 6, *table) + b"".join(parts)


def record(script_text="\\script\\车夫.lua\0"):
    script = script_text.encode("gbk")
    prefix = bytearray(60)
    struct.pack_into("<III", prefix, 0, 239, 50507, 103567)
    struct.pack_into("<H", prefix, 58, len(script))
    return bytes(prefix) + script


class NpcSectionTests(unittest.TestCase):
    def test_ignores_script_in_other_section(self):
        data = region(struct.pack("<III", 1, 0, 0) + record())
        result = list(MODULE.npc_records(data))
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0][:3], (239, 50507, 103567))
        self.assertEqual(result[0][3], "\\script\\车夫.lua".encode("gbk"))

    def test_rejects_bad_counts_lengths_and_trailing_bytes(self):
        valid = record()
        bad_length = bytearray(valid)
        struct.pack_into("<H", bad_length, 58, 1025)
        for section in [struct.pack("<III", 2, 0, 0) + valid,
                        struct.pack("<III", 1, 0, 0) + bytes(bad_length),
                        struct.pack("<III", 1, 0, 0) + valid + b"\0",
                        b"\0"]:
            with self.subTest(size=len(section)), self.assertRaises(ValueError):
                list(MODULE.npc_records(region(section)))

    def test_rejects_outside_section_and_truncated_header(self):
        data = bytearray(region(b""))
        struct.pack_into("<II", data, 20, len(data), 100)
        for value in [bytes(data), b"", struct.pack("<I", 65)]:
            with self.assertRaises(ValueError):
                list(MODULE.npc_records(value))
        self.assertEqual(list(MODULE.npc_records(region(b""))), [])


if __name__ == "__main__":
    unittest.main()
