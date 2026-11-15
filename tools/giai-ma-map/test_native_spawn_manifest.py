import json
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch


class NativeSpawnManifestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.extract = staticmethod(runpy.run_path(str(Path(__file__).with_name('trich-he-quai-region.py')))['extract'])

    def run_extract(self, zones, settings):
        class Archive:
            def __init__(self, path):
                self.f = self

            def has(self, name):
                return False

            def close(self):
                pass

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root / 'assets/web/map'
            folder.mkdir(parents=True)
            (folder / 'map.json').write_text(json.dumps({'zones': zones}), encoding='utf-8')
            with patch.dict(self.extract.__globals__, ROOT=root, Pak=Archive, map_settings=lambda: settings):
                return self.extract()

    def test_unknown_ordinary_zone_is_reported(self):
        data = self.run_extract([{'id': 999, 'kind': 'chính'}], {})
        self.assertEqual(data['missingMaps'], [{'id': 999, 'reason': 'no-map-setting'}])

    def test_missing_wor_is_reported(self):
        data = self.run_extract([{'id': 2, 'kind': 'chính'}], {'2': 'source-path'})
        self.assertEqual(data['missingMaps'], [{'id': 2, 'path': 'source-path', 'reason': 'no-wor'}])

    def test_known_web_alias_is_explicit(self):
        data = self.run_extract([{'id': 3360, 'kind': 'chính', 'goc': 336, 'bo': 'bac'}], {})
        self.assertEqual(data['missingMaps'], [])
        self.assertEqual(data['excludedZones'], [{'id': 3360, 'source': 336, 'reason': 'web-bank-alias'}])


if __name__ == '__main__':
    unittest.main()
