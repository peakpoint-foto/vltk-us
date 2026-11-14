"""Offline source-table contract checks; never starts server1 executables."""
import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("native_tasklink", ROOT / "tools/audit/native_tasklink.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)
SOURCE = Path(sys.argv.pop(1))


class SourceContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = MODULE.build(SOURCE, ROOT)

    def test_all_native_rows_and_duplicate_source_ids_are_retained(self):
        self.assertEqual([len(self.data["nv"][str(t)]) for t in range(1, 7)], [35, 480, 45, 333, 45, 11])
        rows = self.data["nv"]["3"]
        self.assertEqual(len({r["id"] for r in rows}), 33)
        self.assertEqual(len({r["row"] for r in rows}), 45)

    def test_source1001_properties_do_not_match_old_client_key(self):
        req = self.data["nv"]["1"][0]["req"]
        self.assertEqual(req, {"Genre": 0, "Detail": 0, "Particular": 0, "Level": 3, "GoodsFive": 0})
        self.assertEqual(self.data["items"]["meleeweapon:3"], [0, 0, 0, 3])
        self.assertNotEqual(self.data["items"]["meleeweapon:21"], [0, 0, 0, 3])

    def test_native_wildcards_and_inclusive_magic_bounds_are_preserved(self):
        self.assertEqual(self.data["nv"]["2"][0]["req"]["Level"], "n")
        self.assertEqual(self.data["nv"]["2"][0]["req"]["MagicEnName"], "n")
        self.assertEqual(self.data["nv"]["3"][0]["req"], {"MagicEnName": 85, "MinValue": 1, "MaxValue": 50})

    def test_findmap_ids_and_numeric_types_come_from_server1(self):
        self.assertEqual(self.data["nv"]["4"][0]["id"], 7001)
        self.assertFalse(any(r["id"] == 4001 for r in self.data["nv"]["4"]))
        self.assertEqual({r["req"]["NumericType"] for r in self.data["nv"]["5"]}, {2, 3, 4, 5, 6})

    def test_bands_config_and_raw_exp_match_source(self):
        self.assertEqual(self.data["bac"], [[1, 1, 2], [20, 3, 5], [50, 6, 10], [80, 11, 15], [100, 16, 20]])
        self.assertEqual(self.data["filters"]["CFG_DaTau_BoNhiemVuPK"], 1)
        self.assertEqual(self.data["levelExp"]["1"], 100)

    def test_equipment_intersection_matches_existing_native_generator(self):
        known = json.loads((ROOT / "backend/src/trang-bi-native.json").read_text(encoding="utf-8"))["items"]
        for key, item in known.items():
            if key in self.data["items"]:
                self.assertEqual(self.data["items"][key], [0, item["detail"], item["particular"], item["level"]], key)

    def test_export_is_deterministic_and_has_raw_source_hashes(self):
        self.assertEqual(self.data, MODULE.build(SOURCE, ROOT))
        self.assertEqual(len(self.data["source"]), 64)
        self.assertEqual(self.data["sources"]["script/global/seasonnpc.lua"], "dbea79e7fc9fcf00a3a7591b9a4cfc4f71c26fe3713a62377a2d7fc7d2171c54")


if __name__ == "__main__":
    unittest.main()
