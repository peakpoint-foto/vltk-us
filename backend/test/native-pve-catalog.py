"""Offline parser regression fixtures; no game/server execution or service access."""
import importlib.util
import hashlib
import json
from contextlib import contextmanager
from pathlib import Path
import struct
import tempfile
import unittest

MODULE = Path(__file__).resolve().parents[2] / "tools" / "audit" / "native_pve_catalog.py"


@contextmanager
def fixture_dir():
    base = Path(tempfile.gettempdir()).resolve()
    with tempfile.TemporaryDirectory(prefix="pve-native-test-", dir=base) as folder:
        target = Path(folder).resolve()
        if target.parent != base or not target.name.startswith("pve-native-test-"):
            raise RuntimeError("Unsafe native fixture cleanup target")
        yield target


def load():
    spec = importlib.util.spec_from_file_location("native_pve_catalog", MODULE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def record(tpl=11, x=101997, y=132729, script=b"\0"):
    row = bytearray(60)
    struct.pack_into("<III", row, 0, tpl, x, y)
    struct.pack_into("<H", row, 48, 24)
    row[57] = 5
    struct.pack_into("<H", row, 58, len(script))
    return bytes(row) + script


def region(records):
    npc = struct.pack("<III", len(records), 0, 0) + b"".join(records)
    sections = [(0, 2048), (0, 0), (2048, len(npc)), (0, 0), (0, 0), (0, 0)]
    return struct.pack("<I", 6) + b"".join(struct.pack("<II", *s) for s in sections) + bytes(2048) + npc


class NativeCatalogTests(unittest.TestCase):
    def test_empty_script_monsters_are_not_lost(self):
        rows = load().parse_server_region(region([record(), record(12)]))
        self.assertEqual([row["tpl"] for row in rows], [11, 12])
        self.assertEqual(rows[0]["script"], "")
        self.assertEqual(rows[0]["level"], 24)
        self.assertEqual(rows[0]["series"], 5)

    def test_empty_native_template_cells_remain_unknown_without_guessed_defaults(self):
        values = load().npc_templates(b"Name\tKind\tReviveFrame\nUnknown\t0\t\n")
        self.assertEqual(values[0]["kind"], 0)
        self.assertIsNone(values[0]["reviveFrames"])

    def test_native_map_policy_uses_verified_flag_and_weight_defaults(self):
        policy = load().native_map_policy(b"[List]\n19=field\\path\n19_NpcAutoLevelFlag=1\n19_NpcAutoLevelMin=25\n19_NpcAutoLevelMax=25\n", 19)
        self.assertEqual(policy["levelAuto"], 1)
        self.assertEqual(policy["level"], [25, 25])
        self.assertEqual(policy["seriesAuto"], 0)
        self.assertEqual(policy["seriesWeights"], [20] * 5)

    def test_native_map_policy_rejects_conflicting_or_malformed_source(self):
        parser = load().native_map_policy
        for data in [b"[List]\n19=x\n19_NpcAutoLevelFlag=1\n19_NpcAutoLevelFlag=0\n", b"[List]\n19=x\n19_NpcSeriesAuto=oops\n", b"[List]\n20=x\n"]:
            with self.subTest(data=data), self.assertRaises(ValueError):
                parser(data, 19)

    def test_compiler_reads_native_directory_when_client_path_differs(self):
        module = load()
        with fixture_dir() as folder:
            module.ROOT = folder
            server = folder / 'server'
            for path in ['assets/web/map', 'backend/src', 'server/pak', 'server/settings']:
                (folder / path).mkdir(parents=True)
            maps = {'scale': .75, 'zones': [{'id': 342, 'map': '342', 'kind': 'phụ'}],
                    'maps': {'342': {'w': 512, 'h': 512, 'jmo': '342', 'client': {'path': 'wrong-client', 'rect': [199, 129, 199, 129], 'region': [199, 129]}}}, 'jmo': {'342': {}}}
            map_bytes = json.dumps(maps).encode()
            (folder / 'assets/web/map/map.json').write_bytes(map_bytes)
            (folder / 'backend/src/quai-chung-config.json').write_text(json.dumps({'sha256': module.digest(map_bytes), 'zones': {'342': {}}}))
            (server / 'settings/npcs.txt').write_bytes(b'Name\tKind\tReviveFrame\n' + b'Fixture\t0\t85\n' * 12)
            (server / 'settings/maplist.ini').write_bytes(b'[List]\n342=native-world\n')
            (server / 'jx_linux_y').write_bytes(b'fixture-engine')
            module.AUDITED_ENGINE_SHA256 = module.digest(b'fixture-engine')
            module.engine_evidence = lambda path: {}
            raw = region([record()])
            ident = module.path_id('\\maps\\native-world\\v_129\\199_region_s.dat')
            (server / 'pak/maps.pak').write_bytes(b'PACK' + struct.pack('<III', 1, 16 + len(raw), 16) + raw + struct.pack('<IIII', ident, 16, len(raw), len(raw)))
            module.compile_catalog(server, folder / 'output')
            result = json.loads((folder / 'output/342.json').read_bytes())
            self.assertEqual(result['nativePath'], 'native-world')
            self.assertEqual(result['worldPolicy']['path'], 'native-world')
            self.assertEqual(len(result['spawns']), 1)

    def test_nonfield_missing_map_does_not_interfere_with_field_selection(self):
        maps = {"zones": [{"id": 37, "map": "absent-city", "kind": "thành"}, {"id": 19, "map": "19", "kind": "phụ"}], "maps": {"19": {"jmo": "19"}}, "jmo": {"19": {}}}
        profiles = {"zones": {"19": {}}}
        self.assertEqual([zone["id"] for zone, _ in load().eligible_fields(maps, profiles)], [19])

    def test_unaudited_native_engine_is_rejected_before_elf_interpretation(self):
        with fixture_dir() as folder:
            path = folder / "unreviewed-engine"
            path.write_bytes(b"not the audited server1 binary")
            with self.assertRaisesRegex(ValueError, "audited"):
                load().engine_evidence(path)

    def test_scripted_npc_and_unknown_record_bytes_are_preserved(self):
        raw = bytearray(record(script=b"\\script\\npc.lua\0"))
        struct.pack_into("<I", raw, 12, 123)
        rows = load().parse_server_region(region([raw]))
        self.assertEqual(rows[0]["script"], "\\script\\npc.lua")
        self.assertEqual(bytes.fromhex(rows[0]["record_hex"])[12:16], struct.pack("<I", 123))

    def test_unknown_section_and_npc_header_bytes_are_retained_exactly(self):
        raw = bytearray(region([record()]))
        struct.pack_into("<II", raw, 2104, 123, 456)
        evidence = {}
        rows = load().parse_server_region(raw, evidence=evidence)
        self.assertEqual(len(rows), 1)
        self.assertEqual(evidence["sectionTableHex"], raw[:52].hex())
        self.assertEqual(evidence["npcHeaderHex"], raw[2100:2112].hex())

    def test_npc_offset_is_relative_to_section_table_end(self):
        rows = load().parse_server_region(region([record()]))
        self.assertEqual(rows[0]["native_x"], 101997)
        self.assertEqual(rows[0]["native_y"], 132729)

    def test_truncated_records_scripts_and_section_table_fail_closed(self):
        parser = load().parse_server_region
        full = region([record()])
        for data in [b"", full[:20], full[:-1], full[:-30]]:
            with self.subTest(length=len(data)), self.assertRaises(ValueError):
                parser(data)

    def test_section_overflow_overlap_and_trailing_record_bytes_are_rejected(self):
        parser = load().parse_server_region
        full = region([record()])
        for offset, values in [(20, (2**32 - 1, 100)), (20, (2040, 73))]:
            bad = bytearray(full)
            struct.pack_into("<II", bad, offset, *values)
            with self.subTest(offset=offset, values=values), self.assertRaises(ValueError):
                parser(bad)
        bad = bytearray(full + b"junk")
        struct.pack_into("<I", bad, 24, 77)
        with self.assertRaises(ValueError):
            parser(bad)

    def test_excessive_count_and_script_length_are_rejected(self):
        parser = load().parse_server_region
        bad = bytearray(region([record()]))
        struct.pack_into("<I", bad, 2100, 100001)
        with self.assertRaises(ValueError):
            parser(bad)
        bad = bytearray(region([record()]))
        struct.pack_into("<H", bad, 2112 + 58, 65535)
        with self.assertRaises(ValueError):
            parser(bad)

    def test_hash_matches_independent_legacy_reader_known_path(self):
        self.assertEqual(load().path_id("\\maps\\西南北区\\剑阁西南\\v_108\\208_region_s.dat"), 0x90760385)

    def test_invalid_archive_header_index_and_payload_are_rejected(self):
        cls = load().PakReader
        blobs = [b"", b"NOPE" + bytes(12), b"PACK" + struct.pack("<III", 100, 16, 16)]
        for data in blobs:
            with fixture_dir() as folder:
                path = Path(folder) / "fixture.pak"
                path.write_bytes(data)
                with self.assertRaises(ValueError):
                    with cls(path):
                        pass

    def test_raw_archive_reads_exactly_and_rejects_unsupported_codec(self):
        module = load()
        for codec in [0, 0x80]:
            with fixture_dir() as folder:
                path = Path(folder) / "fixture.pak"
                path.write_bytes(b"PACK" + struct.pack("<III", 1, 19, 16) + b"abc" + struct.pack("<IIII", 123, 16, 3, codec * 2**24 + 3))
                with module.PakReader(path) as archive:
                    if codec == 0:
                        self.assertEqual(archive.read_id(123), b"abc")
                    else:
                        with self.assertRaises(ValueError):
                            archive.read_id(123)

    def test_duplicate_archive_ids_fail_instead_of_selecting_arbitrary_payload(self):
        module = load()
        with fixture_dir() as folder:
            path = Path(folder) / "fixture.pak"
            path.write_bytes(b"PACK" + struct.pack("<III", 2, 19, 16) + b"abc" + struct.pack("<IIII", 123, 16, 3, 3) * 2)
            with self.assertRaises(ValueError):
                with module.PakReader(path):
                    pass

    def test_real_native_compressed_vector_has_exact_output_and_complete_npcs(self):
        module = load()
        fixture = json.loads(Path(__file__).with_name("pve-native-region-fixture.json").read_text(encoding="utf-8"))
        packed = bytes.fromhex(fixture["packedHex"])
        raw = module.unpack_nrv2b(packed, fixture["decodedBytes"])
        self.assertEqual(hashlib.sha256(raw).hexdigest(), fixture["decodedSha256"])
        self.assertEqual(len(module.parse_server_region(raw)), fixture["npcCount"])
        with fixture_dir() as folder:
            path = folder / "compressed.pak"
            path.write_bytes(b"PACK" + struct.pack("<III", 1, 16 + len(packed), 16) + packed + struct.pack("<IIII", fixture["id"], 16, len(raw), 0x20000000 + len(packed)))
            with module.PakReader(path) as archive:
                self.assertEqual(archive.read_id(fixture["id"]), raw)
        for data, size in [(packed[:-1], len(raw)), (packed, len(raw) - 1), (packed, len(raw) + 1)]:
            with self.subTest(size=size, length=len(data)), self.assertRaises(ValueError):
                module.unpack_nrv2b(data, size)

    def test_archive_payload_eof_and_metadata_or_payload_overlaps_are_rejected(self):
        module = load()
        entries = [
            [(123, 34, 3, 3)],  # End beyond EOF.
            [(123, 8, 3, 3)],   # Inside archive header.
            [(123, 19, 3, 3)],  # Inside index.
            [(123, 16, 3, 3), (124, 17, 2, 2)],
        ]
        for rows in entries:
            with self.subTest(rows=rows), fixture_dir() as folder:
                path = folder / "bad-payload.pak"
                path.write_bytes(b"PACK" + struct.pack("<III", len(rows), 19, 16) + b"abc" + b"".join(struct.pack("<IIII", *row) for row in rows))
                with self.assertRaises(ValueError):
                    with module.PakReader(path):
                        pass

    def test_truncated_or_bomb_ucl_never_returns_partial_success(self):
        decoder = load().unpack_nrv2b
        for data, expected in [(b"", 10), (b"\xffabc", 3), (b"\x00" * 32, 5), (b"x", 100000000)]:
            with self.subTest(data=data[:4], expected=expected), self.assertRaises(ValueError):
                decoder(data, expected)


if __name__ == "__main__":
    unittest.main(verbosity=2)
