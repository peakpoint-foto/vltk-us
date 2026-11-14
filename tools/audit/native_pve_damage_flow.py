"""Pin full damage composition and additional ownership/callback fields, offline."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'damage': ('_ZN4KNpc10CalcDamageEiii11DAMAGE_TYPEiP21NPC_CALC_DAMAGE_PARAMPiii', 0x809E790, 2693, '42aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa'),
    'contribution': ('_ZN16KNpcDeathCalcExp9AddDamageEii', 0x80B2770, 243, '41cd3788b86cdb0dd3df204fabc932f736cb9e33f6b317236401162a0e6b6c15'),
    'random': ('_Z8g_Randomj', 0x8220470, 44, '2ca23b104a6a32ba89a2c184d4f3ab2772c211375876626580b16a902151e50f'),
}
FIELDS = {
    'KNpc': {'m_Index': 4, 'm_eDoing': 0x214, 'm_RegionIndex': 0x1174, 'm_cAntiHitRecover': 0x1294, 'm_nLastDamageIdx': 0x14D4, 'm_pPartner': 0x15AC, 'm_cDeathCalcExp': 0x1638, 'm_bIgnoreDamage': 0x17D0, 'm_nPlayerIdx': 0x17E0},
    'KPlayer': {'m_nPlayerIndex': 0xC0, 'm_nIndex': 0x20404, 'm_cTeam': 0x25CA8, 'm_bDamageCounter': 0x28798, 'm_nCurDamageCount': 0x2879C},
    'KPartner': {'m_eType': 4, 'm_pPlayer': 8},
    'TNpcMagicAttrib': {'nData': 0, 'nCurrentData': 4},
}


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()


def extract(engine):
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Unaudited native damage flow engine')
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {symbol['st_value']: symbol.name for symbol in symbols}
        functions = {}
        for label, (name, address, size, expected) in FUNCTIONS.items():
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != expected:
                raise ValueError('Changed damage flow function: ' + label)
            decoded = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address))
            if sum(item.size for item in decoded) != size:
                raise ValueError('Incomplete damage flow disassembly')
            instructions = []
            for item in decoded:
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic == 'call' and item.op_str.startswith('0x'):
                    row['target'] = names.get(int(item.op_str, 16), '')
                instructions.append(row)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        attrib = next(row for row in symbols if row.name == 'g_AttribConstData')
        if attrib['st_value'] != 0x8CB1220 or attrib['st_size'] != 3564 or elf.get_section(attrib['st_shndx'])['sh_type'] != 'SHT_NOBITS':
            raise ValueError('Changed runtime attribute vectors')
        dwarf, fields, sizes, array = elf.get_dwarf_info(), {}, {}, None
        parser = DWARFExprParser(dwarf.structs)
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or not name.value.endswith((b'/KNpc.cpp', b'/KPlayer.cpp', b'/KPartner.cpp')):
                continue
            for die in cu.iter_DIEs():
                attr = die.attributes.get('DW_AT_name')
                if not attr:
                    continue
                if die.tag == 'DW_TAG_variable' and attr.value == b'g_AttribConstData':
                    typ = die.get_DIE_from_attribute('DW_AT_type')
                    ranges = [child for child in typ.iter_children() if child.tag == 'DW_TAG_subrange_type']
                    if typ.tag != 'DW_TAG_array_type' or len(ranges) != 1 or ranges[0].attributes['DW_AT_upper_bound'].value != 296 or ranges[0].attributes.get('DW_AT_lower_bound') and ranges[0].attributes['DW_AT_lower_bound'].value != 0:
                        raise ValueError('Changed native attribute vector array')
                    if typ.get_DIE_from_attribute('DW_AT_type').attributes['DW_AT_byte_size'].value != 12:
                        raise ValueError('Changed native attribute vector size')
                    array = {'count': 297, 'vectorBytes': 12}
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or 'DW_AT_byte_size' not in die.attributes:
                    continue
                label = attr.value.decode('ascii', errors='replace')
                if label not in FIELDS:
                    continue
                size = die.attributes['DW_AT_byte_size'].value
                if label in sizes and sizes[label] != size:
                    raise ValueError('Conflicting damage structure size')
                sizes[label] = size
                members = fields.setdefault(label, {})
                for child in die.iter_children():
                    name = child.attributes.get('DW_AT_name')
                    if child.tag != 'DW_TAG_member' or not name or name.value.decode('ascii') not in FIELDS[label]:
                        continue
                    key = name.value.decode('ascii')
                    location = child.attributes['DW_AT_data_member_location'].value
                    if not isinstance(location, int):
                        operations = parser.parse_expr(location)
                        if len(operations) != 1 or operations[0].op_name != 'DW_OP_plus_uconst':
                            raise ValueError('Unsupported damage field location')
                        location = operations[0].args[0]
                    if key in members and members[key] != location:
                        raise ValueError('Conflicting damage field location')
                    members[key] = location
        if fields != FIELDS or sizes != {'KNpc': 6436, 'KPlayer': 165956, 'KPartner': 12, 'TNpcMagicAttrib': 8} or array is None:
            raise ValueError('Missing damage composition layouts')
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Native damage sources changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'fields': fields, 'sizes': sizes,
            'shieldSkills': {'symbol': 'g_AttribConstData', 'address': '0x8cb1220', 'bytes': 3564, **array, 'selectedVector': 203, 'beginAddress': '0x8cb1ba4', 'endAddress': '0x8cb1ba8', 'runtimeValuesObserved': False}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Damage flow output must stay in this worktree')
    content = encoded(extract(engine))
    if check:
        if output.read_bytes() != content:
            raise ValueError('Stale damage flow evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    print(json.dumps({'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-damage-flow-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
