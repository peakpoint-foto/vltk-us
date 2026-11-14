"""Closed-form HP parser fixtures, independent of game process execution."""
import importlib.util
import json
from pathlib import Path
import unittest

MODULE = Path(__file__).resolve().parents[2] / 'tools/audit/native_pve_hp.py'


def load():
    spec = importlib.util.spec_from_file_location('native_pve_hp', MODULE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def piecewise(threshold=50, factor=4):
    points = [(10, 50, 3), (20, 122, 8), (30, 270, 30), (40, 900, 35),
              (50, 1450, 60), (60, 2100, 48), (70, 2950, 54),
              (80, 3500, 58), (90, 5050, 11), (100, 6450, 11)]
    blocks = ''.join(f'if(Level <= {bound}) then DataPara1={base} DataPara2={slope} return GetData(Level-{bound-10},DataPara1,DataPara2) end;' for bound, base, slope in points)
    return f'''function GetData(Level,Param1,Param2)
      result=Param2*Level+Param1; return floor(result); end;
      function GetLife(Level,Param1,Param2)
      {blocks} result=Param2*Level+Param1; return floor(result); end;
      function GetNpcKeyData(Series,Level,StyleName,Param1,Param2,Param3)
      if(StyleName == "Life") then
        if(Level < {threshold}) then return GetLife(Level,Param1,Param2) end
        return {factor}*GetLife(Level,Param1,Param2); end;
      if(StyleName == "AttackRating") then return 0 end; end;'''


class NativeHpTests(unittest.TestCase):
    def test_piecewise_boundaries_and_post100_native_parameters(self):
        module = load()
        profile = module.life_profile(piecewise())
        hp = module.life_values(profile, [.5, 20, 50])
        self.assertEqual([hp[level-1] for level in [1, 10, 20, 25, 30, 49, 50, 100, 101, 200]],
                         [53, 80, 202, 420, 570, 1990, 8200, 26240, 8080, 16000])

    def test_standard_and_task_thresholds_are_distinct_from_animal(self):
        module = load()
        hp = module.life_values(module.life_profile(piecewise(30, 5)), [0, 0, 22500])
        self.assertEqual([hp[level-1] for level in [25, 29, 30, 90, 101]], [420, 540, 2850, 25800, 0])

    def test_constant_and_quadratic_do_not_use_piecewise_defaults(self):
        module = load()
        constant = '''function GetLife(Level,Param1,Param2) return floor(Param1); end;
        function GetNpcKeyData(Series,Level,StyleName,Param1,Param2,Param3)
        if(StyleName == "Life") then return GetLife(Level,Param1,Param2); end;
        if(StyleName == "AttackRating") then return 0 end; end;'''
        self.assertEqual(set(module.life_values(module.life_profile(constant), [25000, 0, 0])), {25000})

    def test_modified_formula_or_unknown_key_policy_is_rejected(self):
        module = load()
        for source in [piecewise().replace('Param2*Level+Param1', 'Param2*Level*Level+Param1'), piecewise().replace('return 4*GetLife', 'return unknown*GetLife'), piecewise().replace('if(Level <= 10)', 'if(Level >= 10)')]:
            with self.subTest(source=source[:40]), self.assertRaises(ValueError):
                module.life_profile(source)

    def test_quadratic_requires_exact_included_function_chain(self):
        module = load()
        source = '''function GetNpcKeyData(Series,Level,StyleName,Param1,Param2,Param3)
        if(StyleName == "Life") then return SetLife(Level,Param1,Param2,Param3); end;
        if(StyleName == "AttackRating") then return 0 end; end;'''
        setter = 'function SetLife(level,param1,param2,param3) return Quadratic(level,param1,param2,param3); end;'
        library = 'function Quadratic(x,a,b,c) return floor(a*x*x+b*x+c); end;'
        profile = module.life_profile(source, setter, library)
        self.assertEqual(set(module.life_values(profile, [0, 0, 1])), {1})
        values = module.life_values(profile, [.5, 2, 3])
        self.assertEqual(values[0], 5)
        self.assertEqual(values[199], 20403)
        float32_values = module.life_values(profile, [.1, .2, .7])
        self.assertEqual(float32_values[0], 0)
        self.assertEqual(module.engine_hp(float32_values[0]), 100)
        for other in [None, library.replace('a*x*x', 'a*x')]:
            with self.subTest(other=other), self.assertRaises(ValueError):
                module.life_profile(source, setter, other)

    def test_audited_engine_zero_conversion_preserves_positive_results(self):
        module = load()
        self.assertEqual(module.engine_hp(0), 100)
        self.assertEqual(module.engine_hp(1), 1)
        self.assertEqual(module.engine_hp(25000), 25000)
        for value in [-1, .5, 2**31, True]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                module.engine_hp(value)

    def test_unknown_engine_is_rejected_before_elf_parsing(self):
        import tempfile
        module = load()
        with tempfile.TemporaryDirectory(prefix='native-hp-test-') as folder:
            path = Path(folder) / 'engine'
            path.write_bytes(b'not the audited game engine')
            with self.assertRaisesRegex(ValueError, 'Unaudited'):
                module.engine_evidence(path)

    def test_duplicate_life_function_is_rejected(self):
        with self.assertRaises(ValueError):
            load().life_profile(piecewise() + '\nfunction GetLife(Level,Param1,Param2) return 1 end;')

    def test_concurrent_legacy_hp_change_aborts_before_output(self):
        import tempfile
        module = load()
        with tempfile.TemporaryDirectory(prefix='native-hp-provenance-') as folder:
            root = Path(folder).resolve()
            server = root / 'server'
            for directory in ['server/script/npclevelscript', 'server/settings', 'backend/src', 'assets/data/pve-native']:
                (root / directory).mkdir(parents=True)
            engine = server / 'jx_linux_y'
            engine.write_bytes(b'fixture engine')
            module.ROOT = root
            module.ENGINE_SHA = module.digest(engine.read_bytes())
            module.engine_evidence = lambda path: {'zeroHp': 100}
            sources = {'animal.lua': piecewise().encode(), 'property.lua': b'', 'lib.lua': b''}
            module.SCRIPTS = {name: module.digest(data) for name, data in sources.items()}
            for name, data in sources.items():
                (server / 'script/npclevelscript' / name).write_bytes(data)
            table = server / 'settings/npcs.txt'
            table.write_bytes(b'Name\tLevelScript\tLifeParam\tLifeParam1\tLifeParam2\tLifeParam3\nFixture\t\\script\\npclevelscript\\animal.lua\t100\t0.5\t20\t50\n')
            legacy = root / 'backend/src/mob-hp.json'
            legacy.write_text(json.dumps({'mobs': {}}))
            asset = root / 'assets/data/pve-native/19.json'
            asset.write_text(json.dumps({'spawns': [{'record_kind': 0, 'tpl': 0}]}))
            manifest = {'sources': {'npcs': {'sha256': module.digest(table.read_bytes())}}, 'zones': {'19': {'file': str(asset.relative_to(root)), 'sha256': module.digest(asset.read_bytes())}}}
            (root / 'assets/data/pve-native/manifest.json').write_text(json.dumps(manifest))
            original = module.hash_file

            def concurrent_change(path):
                if path == table:
                    legacy.write_text(json.dumps({'mobs': {'0': {'life': [1]}}}))
                return original(path)

            module.hash_file = concurrent_change
            output = root / 'output/hp.json'
            with self.assertRaisesRegex(ValueError, 'Legacy HP source changed'):
                module.compile_evidence(server, output)
            self.assertFalse(output.exists())

    def test_invalid_parameters_fail_instead_of_substituting_hp(self):
        module = load()
        profile = module.life_profile(piecewise())
        for params in [[float('nan'), 1, 1], [float('inf'), 1, 1], [1, 1], ['bad', 1, 1]]:
            with self.subTest(params=params), self.assertRaises(ValueError):
                module.life_values(profile, params)


if __name__ == '__main__':
    unittest.main(verbosity=2)
