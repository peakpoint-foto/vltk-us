"""Extract pinned server1 level data and callback order; never execute the engine."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FILES = {
    'exp': ('settings/npc/player/level_exp.txt', '4d670657d7d7f895a3be9271b5b34b50f3bf7d6902824c96416f7f87ed064504'),
    'add': ('settings/npc/player/level_add.txt', '0e95a38c1534eb86bf86aa5bedf4763ece3406b8f6311250ab0568f10c6cd01c'),
}
FUNCTIONS = {
    'levelUp': ('_ZN7KPlayer7LevelUpEi', 0x80C8F30, 1540, '1643d2068029ae91566a674effbb32b82a2c8aa5a4083332ab53d44cebfae1b6'),
    'levelExp': ('_ZN9KLevelAdd11GetLevelExpEii', 0x80DB390, 121, '3fcce9cfcd97def9520de76d927cd0b2f7c747f85758c02222791a4d9fa26997'),
    'playerLevelExp': ('_ZN9KLevelAdd11GetLevelExpEP7KPlayeri', 0x80DB410, 28, 'e1a78c4f19d165d4d0ba609d02bf0d3292167d0b3f72241fb11cbe312dd68e86'),
    'init': ('_ZN9KLevelAdd4InitEv', 0x80DC570, 1184, 'c5ce6c9dd8f50f5b2a2d54c76c0056ce7df10f2174ba34a169c821a8ff2a5fd0'),
    'lifeGrowth': ('_ZN9KLevelAdd15GetLifePerLevelEi', 0x80DB430, 25, '6750a5ed046815bf4fd30f5e2774c11b325270c8bd3e9c7a6cf32301497b365a'),
    'staminaGrowth': ('_ZN9KLevelAdd18GetStaminaPerLevelEii', 0x80DB450, 41, '479ae2f2471a727d7306e55feff3d9f93e575900b6bca6a74f397e805150b711'),
    'manaGrowth': ('_ZN9KLevelAdd15GetManaPerLevelEi', 0x80DB500, 25, '2d53fea0b15ae16b13e8cd9d184810ca83069bc2c43aac7b469b967fc98a2bda'),
    'baseLife': ('_ZN7KPlayer19LevelAddBaseLifeMaxEi', 0x80C3370, 118, '1240b969e6b55d99ef0cad5e953cd57c82e403e1cb1ae1731996a35f34059ba5'),
    'baseStamina': ('_ZN7KPlayer22LevelAddBaseStaminaMaxEi', 0x80C3290, 210, 'eacca33450693f7bd63f194afc5d6040248a8b248bf34212d4a413f451dd2be7'),
    'baseMana': ('_ZN7KPlayer19LevelAddBaseManaMaxEi', 0x80C3210, 118, '891f2e4341865fb397fe4b78ff393a12d55d85fb662ebf30c16b40a6f22f4908'),
    'fire': ('_ZN9KLevelAdd13GetFireResistEiii', 0x80DB5A0, 105, '95ebcf3af879432f92423a22f88e3a197337883a9d221b86f09e21a415adaef0'),
    'cold': ('_ZN9KLevelAdd13GetColdResistEiii', 0x80DB610, 105, 'd12982a999d47a30ad2d923cf96d4b230f9298c014ed24db405db512eda6e9fa'),
    'poison': ('_ZN9KLevelAdd15GetPoisonResistEiii', 0x80DB680, 105, '154d6ee7330eef3ce290c2bd4602f5fa3c63adb89c22afb1c7f02891e25f1f66'),
    'light': ('_ZN9KLevelAdd14GetLightResistEiii', 0x80DB6F0, 105, '87cf2758b42a7e71929d8b9a61afe051ce294c97cee17a28a0eb59509e57538e'),
    'physics': ('_ZN9KLevelAdd16GetPhysicsResistEiii', 0x80DB760, 105, 'ccfd0bf750425b0529957c118e2c4ac0fb6acf85cb0522399a02879c84a18d10'),
    'sync': ('_ZN7KPlayer11SyncLevelUpEv', 0x80C5B40, 196, '91bbf1006e5c0337da838840f3f29a05be24613301d06b519e68ce287b0f54bc'),
}
SERIES_KEYS = ['lifePerLevel', 'staminaMalePerLevel', 'staminaFemalePerLevel', 'manaPerLevel', 'lifePerVitality', 'staminaPerVitality', 'manaPerEnergy', 'leadExpShare', 'fireResistPerLevel', 'coldResistPerLevel', 'poisonResistPerLevel', 'lightResistPerLevel', 'physicsResistPerLevel', 'staminaMaleBase', 'staminaFemaleBase']
FIELDS = {
    'KPlayer': {'m_nAttributePoint': '0x25c38', 'm_nSkillPoint': '0x25c3c', 'm_byRenascenceCount': '0x287a4'},
    'KNpc': {'m_CurrentCamp': '0x210', 'm_nSex': '0x1468', 'm_LifeMax': '0x14e8', 'm_ManaMax': '0x14f0', 'm_StaminaMax': '0x14f8', 'm_CurrentStaminaMax': '0x1198', 'm_nCurStaminaSitAdd': '0x119c'},
    'KNpcSet': {'m_nStaminaSitAdd': '0x14cc'},
    'KLevelAdd': {'m_nLevelExp': '0x0', 'm_nLevelExpW': '0x320', 'm_nLevelExpRenascence': '0x640', 'm_nLifePerLevel': '0x2580'},
}


def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def extract(server):
    engine = server / 'jx_linux_y'
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Unaudited native level engine')
    raw, sources = {}, {}
    for key, (relative, expected) in FILES.items():
        content = (server / relative).read_bytes()
        if hashlib.sha256(content).hexdigest() != expected:
            raise ValueError('Changed native level table: ' + key)
        raw[key] = content
        sources[key] = {'path': relative, 'sha256': expected, 'bytes': len(content)}
    exp_rows = [row.split(b'\t') for row in raw['exp'].splitlines()[1:]]
    add_rows = [row.split(b'\t') for row in raw['add'].splitlines()[1:]]
    if len(exp_rows) != 200 or any(len(row) != 13 for row in exp_rows) or len(add_rows) != 5 or any(len(row) != 16 for row in add_rows):
        raise ValueError('Changed native level table shape')
    levels = []
    for index, row in enumerate(exp_rows, 1):
        if int(row[0]) != index:
            raise ValueError('Native level row order')
        base = int(row[1] or b'2000000000')
        levels.append({'base': base if 1 <= base <= 2000000000 else 2000000000, 'extra': min(int(row[2] or b'0'), 2000000000), 'rebirth': [str(max(0, min(int(row[column] or b'0'), 2000000000)) * 10000) for column in range(3, 8)]})
    series = [dict(zip(SERIES_KEYS, [int(cell or b'0') for cell in row[1:]], strict=True)) for row in add_rows]
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {symbol['st_value']: symbol.name for symbol in symbols}
        functions = {}
        for label, (name, address, size, expected) in FUNCTIONS.items():
            symbol = next(symbol for symbol in symbols if symbol.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != expected:
                raise ValueError('Changed native level function: ' + label)
            instructions = []
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic in ('call', 'jmp') and item.op_str.startswith('0x'):
                    target = names.get(int(item.op_str, 16))
                    if target:
                        row['target'] = target
                instructions.append(row)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        paths = {}
        for key, address, expected in [('exp', 0x8250E8C, '\\settings\\npc\\player\\level_exp.txt'), ('add', 0x8250F00, '\\settings\\npc\\player\\level_add.txt'), ('script', 0x8250210, '\\script\\global\\server_playerlevelup.lua'), ('entry', 0x82657E5, 'main')]:
            section = next(s for s in elf.iter_sections() if s['sh_type'] != 'SHT_NOBITS' and s['sh_addr'] <= address < s['sh_addr'] + s['sh_size'])
            text = section.data()[address - section['sh_addr']:].split(b'\0', 1)[0].decode('ascii')
            if text != expected:
                raise ValueError('Changed native level path')
            paths[key] = text
        dwarf, fields = elf.get_dwarf_info(), {}
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KPlayer.cpp':
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                label = name.value.decode('ascii', errors='replace')
                if label not in FIELDS:
                    continue
                members = fields.setdefault(label, {})
                for member in die.iter_children():
                    attr = member.attributes.get('DW_AT_name')
                    if member.tag != 'DW_TAG_member' or not attr or attr.value.decode('ascii') not in FIELDS[label]:
                        continue
                    location = member.attributes['DW_AT_data_member_location'].value
                    if not isinstance(location, int):
                        operations = DWARFExprParser(dwarf.structs).parse_expr(location)
                        if len(operations) != 1 or operations[0].op_name != 'DW_OP_plus_uconst':
                            raise ValueError('Unsupported native level member offset')
                        location = operations[0].args[0]
                    members[attr.value.decode('ascii')] = hex(location)
            break
        if fields != FIELDS:
            raise ValueError('Missing native level field evidence')
    # Check all consumed immutable inputs again before publishing evidence/catalog.
    if sha(engine) != ENGINE_SHA or any(sha(server / path) != expected for path, expected in FILES.values()):
        raise ValueError('Native level source changed during extraction')
    return ({'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'fields': fields, 'paths': paths, 'source': sources, 'settings': {'rebirthResistanceFloorAddress': '0x82bb468', 'staminaSitRateAddress': '0x88a0b4c'}}, {'v': 1, 'source': sources, 'levels': levels, 'series': series})


def compile_evidence(server, output, catalog, check=False):
    for path in (output, catalog):
        if ROOT not in path.resolve().parents:
            raise ValueError('Level evidence/catalog output must stay in this worktree')
    if output.resolve() == catalog.resolve():
        raise ValueError('Level evidence and catalog paths must differ')
    evidence, data = extract(server)
    for path, value in ((output, evidence), (catalog, data)):
        encoded = (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()
        if check:
            if path.read_bytes() != encoded:
                raise ValueError('Stale native level evidence/catalog')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(encoded)
        print(json.dumps({'file': path.name, 'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-level-up-evidence.json')
    parser.add_argument('--catalog', type=Path, default=ROOT / 'backend/src/data/native-level-up.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.server, args.output, args.catalog, args.check)
