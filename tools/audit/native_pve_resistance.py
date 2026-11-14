"""Extract pinned server1 resistance functions, dispatch and DWARF layouts offline."""
import argparse
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'resistance': ('_ZN4KNpc10CalcCurResEii', 0x8090320, 51, '217d4c78b0b2feb80a04d4de6fcf882accdd49b80f2ffa1770110c0f7683d358', ['this', 'nCurRes', 'nCurResMax']),
    'damage': ('_ZN4KNpc10CalcDamageEiii11DAMAGE_TYPEiP21NPC_CALC_DAMAGE_PARAMPiii', 0x809E790, 2693, '42aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa', ['this', 'nAttacker', 'nMin', 'nMax', 'nType', 'bIsMelee', 'pCALCDamage_Param', 'nRealDamage', 'nDoHurt', 'bStateHurt']),
}
MEMBERS = {
    'm_CurrentReturnResist': 0x124C,
    'm_CurrentFireResistMax': 0x1250, 'm_CurrentColdResistMax': 0x1254,
    'm_CurrentPoisonResistMax': 0x1258, 'm_CurrentLightResistMax': 0x125C, 'm_CurrentPhysicsResistMax': 0x1260,
    'm_cAntiRes': 0x12A4, 'm_cAntiMaxResP': 0x12CC,
    'm_CurrentFireResist_Yin': 0x18C4, 'm_CurrentFireResist_Yan': 0x18C8,
    'm_CurrentColdResist_Yin': 0x18CC, 'm_CurrentColdResist_Yan': 0x18D0,
    'm_CurrentPoisonResist_Yin': 0x18D4, 'm_CurrentPoisonResist_Yan': 0x18D8,
    'm_CurrentLightResist_Yin': 0x18DC, 'm_CurrentLightResist_Yan': 0x18E0,
    'm_CurrentPhysicsResist_Yin': 0x18E4, 'm_CurrentPhysicsResist_Yan': 0x18E8,
}
DAMAGE_TYPES = {'damage_physics': 0, 'damage_fire': 1, 'damage_cold': 2, 'damage_light': 3, 'damage_poison': 4, 'damage_magic': 5, 'damage_return': 6, 'damage_num': 7}
DISPATCH = [0x809E863, 0x809ECC5, 0x809ED50, 0x809EDDB, 0x809EE66, 0x809EF0F, 0x809EF39]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def hash_file(path):
    result = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            result.update(chunk)
    return result.hexdigest()


def member_offset(die, dwarf):
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    attribute = die.attributes['DW_AT_data_member_location']
    if isinstance(attribute.value, int):
        return attribute.value
    expression = DWARFExprParser(dwarf.structs).parse_expr(attribute.value)
    if len(expression) != 1 or expression[0].op_name != 'DW_OP_plus_uconst':
        raise ValueError('Unsupported native member location')
    return expression[0].args[0]


def anti_layout(die, dwarf):
    array = die.get_DIE_from_attribute('DW_AT_type')
    ranges = [child for child in array.iter_children() if child.tag == 'DW_TAG_subrange_type']
    if array.tag != 'DW_TAG_array_type' or len(ranges) != 1 or ranges[0].attributes['DW_AT_upper_bound'].value != 4:
        raise ValueError('Changed native anti-resistance array')
    if ranges[0].attributes.get('DW_AT_lower_bound') and ranges[0].attributes['DW_AT_lower_bound'].value != 0:
        raise ValueError('Changed native anti-resistance lower bound')
    element = array.get_DIE_from_attribute('DW_AT_type')
    layout = {'bytes': element.attributes['DW_AT_byte_size'].value, 'elements': 5, 'members': {child.attributes['DW_AT_name'].value.decode('ascii'): member_offset(child, dwarf) for child in element.iter_children() if child.tag == 'DW_TAG_member'}}
    if element.attributes['DW_AT_name'].value != b'TNpcMagicAttrib' or layout != {'bytes': 8, 'elements': 5, 'members': {'nData': 0, 'nCurrentData': 4}}:
        raise ValueError('Changed native anti-resistance element')
    return layout


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for resistance calculation')
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {row['st_value']: row.name for row in symbols}
        functions = {}
        for label, (name, address, size, sha, _) in FUNCTIONS.items():
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            offset = symbol['st_value'] - section['sh_addr']
            code = section.data()[offset:offset + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or digest(code) != sha:
                raise ValueError('Changed native resistance function: ' + label)
            instructions = []
            for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                item = {'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str}
                if row.mnemonic == 'call' and row.op_str.startswith('0x'):
                    item['target'] = names.get(int(row.op_str, 16), '')
                instructions.append(item)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': sha, 'instructions': instructions}
        section = next(section for section in elf.iter_sections() if section['sh_addr'] <= 0x824E958 and 0x824E958 + 28 <= section['sh_addr'] + section['sh_size'])
        offset = 0x824E958 - section['sh_addr']
        dispatch = list(struct.unpack('<7I', section.data()[offset:offset + 28]))
        if dispatch != DISPATCH:
            raise ValueError('Changed native resistance dispatch')
        dwarf = elf.get_dwarf_info()
        members, damage_types, layout = {}, None, None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KNpc.cpp':
                continue
            for die in cu.iter_DIEs():
                attributes = die.attributes
                name, low = attributes.get('DW_AT_name'), attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low:
                    for label, (_, address, _, _, parameters) in FUNCTIONS.items():
                        if low.value == address:
                            actual = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                            if actual != parameters:
                                raise ValueError('Changed native resistance arguments')
                            functions[label]['parameters'] = actual
                if die.tag == 'DW_TAG_enumeration_type' and name and name.value == b'DAMAGE_TYPE':
                    damage_types = {child.attributes['DW_AT_name'].value.decode('ascii'): child.attributes['DW_AT_const_value'].value for child in die.iter_children() if child.tag == 'DW_TAG_enumerator'}
                if die.tag in ('DW_TAG_structure_type', 'DW_TAG_class_type') and name and name.value == b'KNpc' and 'DW_AT_byte_size' in attributes:
                    if attributes['DW_AT_byte_size'].value != 0x1924:
                        raise ValueError('Changed native KNpc layout')
                    for child in die.iter_children():
                        member = child.attributes.get('DW_AT_name')
                        if child.tag == 'DW_TAG_member' and member and member.value.decode('ascii') in MEMBERS:
                            key = member.value.decode('ascii')
                            members[key] = member_offset(child, dwarf)
                            if key in ('m_cAntiRes', 'm_cAntiMaxResP'):
                                layout = anti_layout(child, dwarf)
            break
        if members != MEMBERS or damage_types != DAMAGE_TYPES or layout is None or any('parameters' not in value for value in functions.values()):
            raise ValueError('Missing native resistance DWARF evidence')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'dispatch': list(map(hex, dispatch)), 'damageTypes': damage_types, 'members': {name: hex(offset) for name, offset in members.items()}, 'antiLayout': layout}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Resistance evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native resistance evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': digest(encoded), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-resistance-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
