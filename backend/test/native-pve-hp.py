"""Closed-form HP parser fixtures, independent of game process execution."""
import importlib.util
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

    def test_invalid_parameters_fail_instead_of_substituting_hp(self):
        module = load()
        profile = module.life_profile(piecewise())
        for params in [[float('nan'), 1, 1], [float('inf'), 1, 1], [1, 1], ['bad', 1, 1]]:
            with self.subTest(params=params), self.assertRaises(ValueError):
                module.life_values(profile, params)


if __name__ == '__main__':
    unittest.main(verbosity=2)
