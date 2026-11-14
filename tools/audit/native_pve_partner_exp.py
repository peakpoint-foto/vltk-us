"""Pin native partner progression and compile its unchanged source tables offline."""
import argparse
import configparser
import hashlib
import json
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'add': ('_ZN13KFightPartner9AddCurExpEii', 0x817B200, 130, '6c1d04e0b5aac5b2b239ce5d562e64569de90bd3f32649debd55a35377d7aee7'),
    'level': ('_ZN13KFightPartner7LevelUpEv', 0x817AC90, 1388, '47eb35de4b6bda493c4f91798d2fa9be9b54203b1879fa988045330d3362822e'),
    'levelExp': ('_ZN15KPartnerSetting11GetLevelExpEi', 0x817D270, 30, 'ded38bbc6303a4efb1b19e9adec23b1a59e6ce0bfbbbaa68a2259172c09c3c7b'),
    'physics': ('_ZN15KPartnerSetting16GetPhysicsResistEii', 0x817D090, 84, 'e09edbf57504a0cbc94cbb7f60ed1760ed94c18f9e16a49512cfb335ce0ec092'),
    'cold': ('_ZN15KPartnerSetting13GetColdResistEii', 0x817D0F0, 84, '3bee4747fc5e6e9df184d4e5b1a351c04dab0363873c134353a2947f5014ee6f'),
    'light': ('_ZN15KPartnerSetting14GetLightResistEii', 0x817D150, 84, 'ea62add4e5a8b80c9f6aca4b4a24b4f5ca667652cea1adb0b8173f1bb8a5dfc4'),
    'fire': ('_ZN15KPartnerSetting13GetFireResistEii', 0x817D1B0, 84, '98c528a35531991b4f00675e19bcf83267dc6d67ddbcce7fd3e52e3e5d72e0f9'),
    'poison': ('_ZN15KPartnerSetting15GetPoisonResistEii', 0x817D210, 84, '7026bebbefd7c009548498a594529e78cd2c6efec874a636fbc51681d46649c2'),
    'loadExp': ('_ZN15KPartnerSetting19LoadLevelExpSettingEv', 0x817E040, 405, '662a16c285f9c887deac70f9afa65ac4b540e2d0a39af89484d34accae8aad11'),
    'loadResists': ('_ZN15KPartnerSetting23LoadSeriesResistSettingEv', 0x817E1E0, 932, 'b0d09d7cffd8508cc2a23d968a366efdd60e94e2f387e134ce362f22666c3b1c'),
    'loadGeneral': ('_ZN15KPartnerSetting18LoadGeneralSettingEv', 0x817DBC0, 515, '463a18582b92249bec60c4cd7ade21013a0e97da05cf556eccdb63c2b837e7e4'),
    'getFloat': ('_ZN8KTabFile8GetFloatEiPKcfPfi', 0x8221D30, 161, 'e549bdfc343d4682326876954a5c6169f6a066e71633c6bd709199703e15978d'),
    'info4': ('_ZN13KFightPartner15SendSimpleInfo4E26enumPartnerSubProtocolTypem', 0x8178DF0, 87, '130d3112c35ea6d69a97a54b47e3c45cde2ec81d2d8e531dbae33a1d2399454c'),
    'info2': ('_ZN13KFightPartner15SendSimpleInfo2E26enumPartnerSubProtocolTypet', 0x8178E50, 88, '42a989ef4d77475025ab2013eff7f10a741b6091dd51778a64472844d3583fcd'),
}
FILES = {
    'levels': ('settings/partner/level_exp.txt', 'b64944e1ab565cb9a6a99ef1623b2ff1d49ae2d846d50608c523977d86ef1b05'),
    'resists': ('settings/partner/resist.txt', '20cf84e495aa1b00e6de1c68b6aeb84c287684dc630e662278eefefdde6c3a77'),
    'general': ('settings/partner/partner_setting.ini', 'f679f459b85a14eda7436ace3bdceb48bdf6b950c2eb0cace1242df6bf125bc7'),
    'script': ('script/partner/partner_levelup_server.lua', 'd45179a5e578064b335497bfa5add33cd4b2cdb547d2305db36c6562c54138d5'),
}
FIELDS = {
    'KPartner': {'m_pPlayer': 8},
    'KFightPartner': {'m_pNpc': 12, 'm_nCurExp': 24, 'm_nNextLevelExp': 28, 'm_fLifeAttrib': 80, 'm_fStrengthAttrib': 84, 'm_fHitTargetRateAttrib': 88, 'm_fDefenceAttrib': 92, 'm_fSpeedAttrib': 96, 'm_fLuckAttrib': 100, 'm_fCurLuckAttrib': 104, 'm_fLifeAttribIncrement': 108, 'm_fStrengthAttribIncrement': 112, 'm_fHitTargetRateAttribIncrement': 116, 'm_fDefenceAttribIncrement': 120, 'm_fSpeedAttribIncrement': 124, 'm_fLuckAttribIncrement': 128, 'm_fLifeRestore': 336},
    'KNpc': {'m_Index': 4, 'm_Level': 32, 'm_Series': 40, 'm_CurrentLife': 4476, 'm_PhysicsDamage': 4516, 'm_CurrentAttackRating': 4676, 'm_CurrentDefend': 4680, 'm_CurrentWalkSpeed': 4716, 'm_CurrentRunSpeed': 4720, 'm_LifeMax': 5352, 'm_AttackRating': 5376, 'm_Defend': 5380, 'm_FireResist': 5384, 'm_ColdResist': 5388, 'm_PoisonResist': 5392, 'm_LightResist': 5396, 'm_PhysicsResist': 5400, 'm_WalkSpeed': 5424, 'm_RunSpeed': 5428, 'm_CurrentFireResist_Yin': 6340, 'm_CurrentColdResist_Yin': 6348, 'm_CurrentPoisonResist_Yin': 6356, 'm_CurrentLightResist_Yin': 6364, 'm_CurrentPhysicsResist_Yin': 6372, 'm_CurrentLifeMax_Yin': 6380, 'm_CurrentLifeMax_Yan': 6384},
    'KMagicAttrib': {'nAttribType': 0, 'nValue': 4},
}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def extract(server):
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    engine = server / 'jx_linux_y'
    if digest(engine) != ENGINE_SHA:
        raise ValueError('Unaudited native partner engine')
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {s['st_value']: s.name for s in symbols}
        dyn, plt, rel = elf.get_section_by_name('.dynsym'), elf.get_section_by_name('.plt'), elf.get_section_by_name('.rel.plt')
        names.update({plt['sh_addr'] + 16 * (i + 1): dyn.get_symbol(r['r_info_sym']).name for i, r in enumerate(rel.iter_relocations())})
        functions = {}
        for key, (name, address, size, expected) in FUNCTIONS.items():
            symbol = next(s for s in symbols if s.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if (symbol['st_value'], symbol['st_size'], hashlib.sha256(code).hexdigest()) != (address, size, expected):
                raise ValueError('Changed native partner function: ' + key)
            instructions = []
            for ins in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                row = {'address': hex(ins.address), 'instruction': ins.mnemonic + ' ' + ins.op_str}
                if ins.mnemonic == 'call' and ins.op_str.startswith('0x'):
                    row['target'] = names.get(int(ins.op_str, 16), '')
                instructions.append(row)
            functions[key] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        def memory(address, count):
            section = next(s for s in elf.iter_sections() if s['sh_type'] != 'SHT_NOBITS' and s['sh_addr'] <= address < s['sh_addr'] + s['sh_size'])
            return section.data()[address - section['sh_addr']:address - section['sh_addr'] + count]
        literals = {}
        for key, address, expected in [('exp', 0x8258EA0, '\\settings\\partner\\level_exp.txt'), ('resists', 0x82594C3, '\\settings\\partner\\resist.txt'), ('general', 0x8258DE4, '\\settings\\partner\\partner_setting.ini'), ('script', 0x8258C38, '\\script\\partner\\partner_levelup_server.lua'), ('entry', 0x82657E5, 'main'), ('format', 0x8261D1D, 'dd')]:
            value = memory(address, 128).split(b'\0', 1)[0].decode('ascii')
            if value != expected:
                raise ValueError('Changed partner source literal: ' + key)
            literals[key] = value
        if struct.unpack('<f', memory(0x824F1A8, 4))[0] != 10000 or names[0x804A288] != '__strtod_internal':
            raise ValueError('Changed native restore divisor or float parser')
        dwarf, fields, sizes, scalar = elf.get_dwarf_info(), {}, {}, {}
        for cu in dwarf.iter_CUs():
            cu_name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not cu_name or b'KFightPartner.cpp' not in cu_name.value:
                continue
            for die in cu.iter_DIEs():
                attr = die.attributes.get('DW_AT_name')
                name = attr.value.decode() if attr else ''
                if name not in FIELDS or not die.attributes.get('DW_AT_byte_size'):
                    continue
                sizes[name] = die.attributes['DW_AT_byte_size'].value
                actual = {}
                for child in die.iter_children():
                    nm, location = child.attributes.get('DW_AT_name'), child.attributes.get('DW_AT_data_member_location')
                    if not nm or nm.value.decode() not in FIELDS[name] or not location:
                        continue
                    member = nm.value.decode()
                    if isinstance(location.value, int):
                        offset = location.value
                    else:
                        ops = DWARFExprParser(dwarf.structs).parse_expr(location.value)
                        if len(ops) != 1 or ops[0].op_name != 'DW_OP_plus_uconst':
                            raise ValueError('Unexpected partner member location')
                        offset = ops[0].args[0]
                    actual[member] = offset
                    typed = child.get_DIE_from_attribute('DW_AT_type')
                    while typed.tag in ['DW_TAG_typedef', 'DW_TAG_const_type', 'DW_TAG_volatile_type']:
                        typed = typed.get_DIE_from_attribute('DW_AT_type')
                    scalar[name + '.' + member] = {'tag': typed.tag, **{key: typed.attributes['DW_AT_' + key].value for key in ['byte_size', 'encoding'] if 'DW_AT_' + key in typed.attributes}}
                if actual != FIELDS[name]:
                    raise ValueError('Changed partner layout: ' + name)
                fields[name] = actual
        if set(fields) != set(FIELDS) or sizes != {'KPartner': 12, 'KFightPartner': 432, 'KNpc': 6436, 'KMagicAttrib': 16}:
            raise ValueError('Missing partner source layouts')
        for member in ['m_nCurExp', 'm_nNextLevelExp']:
            if scalar['KFightPartner.' + member] != {'tag': 'DW_TAG_base_type', 'byte_size': 4, 'encoding': 5}:
                raise ValueError('Changed signed partner EXP field')
        for member in FIELDS['KFightPartner']:
            if member.startswith('m_f') and scalar['KFightPartner.' + member] != {'tag': 'DW_TAG_base_type', 'byte_size': 4, 'encoding': 4}:
                raise ValueError('Changed binary32 partner field')
    files, blobs = {}, {}
    for key, (path, expected) in FILES.items():
        content = (server / path).read_bytes()
        if hashlib.sha256(content).hexdigest() != expected:
            raise ValueError('Changed native partner file: ' + path)
        blobs[key] = content
        files[key] = {'path': path, 'sha256': expected}
    rows = [line.split('\t') for line in re.split(r'[\r\n]+', blobs['levels'].decode('ascii')) if line]
    if rows[0] != ['LEVEL', 'EXP'] or [int(r[0]) for r in rows[1:]] != list(range(1, 101)):
        raise ValueError('Changed native partner level rows')
    levels = [int(r[1]) for r in rows[1:]]
    if any(n <= 0 or n > 2147483647 for n in levels):
        raise ValueError('Unsupported native signed partner level value')
    rows = [line.split('\t') for line in re.split(r'[\r\n]+', blobs['resists'].decode('ascii')) if line]
    columns = ['SERIES', 'PHYSIC_RESIST_INIT', 'PHYSIC_RESIST_INCREMENT', 'COLD_RESIST_INIT', 'COLD_RESIST_INCREMENT', 'LIGHTING_RESIST_INIT', 'LIGHTING_RESIST_INCREMENT', 'FIRE_RESIST_INIT', 'FIRE_RESIST_INCREMENT', 'POISON_RESIST_INIT', 'POISON_RESIST_INCREMENT']
    if rows[0] != columns or [int(r[0]) for r in rows[1:]] != list(range(5)):
        raise ValueError('Changed native partner resistance rows')
    resists = [[[float(r[i]), float(r[i + 1])] for i in range(1, 11, 2)] for r in rows[1:]]
    if any(v not in [-.25, 0, .25] for row in resists for pair in row for v in pair):
        raise ValueError('Unsupported changed native decimal coefficient')
    ini = configparser.ConfigParser(interpolation=None)
    ini.read_string(blobs['general'].decode('latin1'))
    numerator = ini.getint('REVIVE', 'LIFE_RESTORE')
    if digest(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed while extracting')
    for path, expected in FILES.values():
        if digest(server / path) != expected:
            raise ValueError('Native partner file changed while extracting: ' + path)
    evidence = {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'fields': fields, 'scalarTypes': scalar, 'sizes': sizes, 'literals': literals, 'restoreDivisor': 10000, 'floatParser': names[0x804A288], 'files': files}
    catalog = {'v': 1, 'engineSha256': ENGINE_SHA, 'files': files, 'levels': levels, 'resists': resists, 'restoreNumerator': numerator, 'restoreDivisor': 10000}
    return evidence, catalog


def compile_evidence(server, output, catalog, check=False):
    destinations = [output.resolve(), catalog.resolve()]
    if any(ROOT not in path.parents for path in destinations) or destinations[0] == destinations[1]:
        raise ValueError('Distinct partner artifacts must remain in this worktree')
    values = extract(server)
    contents = [(json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode() for value in values]
    for path, content in zip(destinations, contents):
        if check:
            if path.read_bytes() != content:
                raise ValueError('Stale partner artifact: ' + str(path))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
        print(json.dumps({'file': str(path), 'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-partner-exp-evidence.json')
    parser.add_argument('--catalog', type=Path, default=ROOT / 'backend/src/native-partner-exp.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.server, args.output, args.catalog, args.check)
