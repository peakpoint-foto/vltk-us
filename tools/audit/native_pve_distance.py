"""Read-only source evidence for CalcExp's native NPC distance calculation."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'distance': ('_ZN7KNpcSet17GetDistanceSquareEii', 0x80B5110, 402, '6f7cc621a0a9baf0774635030a132c438ceab9b84852dcdf989b81ffc7b20d01'),
    'calcExp': ('_ZN16KNpcDeathCalcExp7CalcExpEi', 0x80B28C0, 693, 'e4d610b6bd12e058a11ff5df3ce49065357081abc2cb390b030eab50272cce74'),
}
FIELDS = {
    'KNpc': {'m_SubWorldIndex': '0x1170', 'm_RegionIndex': '0x1174', 'm_MapX': '0x13dc', 'm_MapY': '0x13e0', 'm_OffX': '0x13e8', 'm_OffY': '0x13ec'},
    'KRegion': {'m_RegionID': '0x4'},
    'KSubWorld': {'m_Region': '0x14', 'm_nCellWidth': '0x24', 'm_nCellHeight': '0x28'},
}


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()


def extract(engine):
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Unaudited native distance engine')
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {row['st_value']: row.name for row in symbols}
        functions = {}
        for label, (name, address, size, expected) in FUNCTIONS.items():
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != expected:
                raise ValueError('Changed native distance dependency: ' + label)
            instructions = []
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic == 'call' and item.op_str.startswith('0x'):
                    row['target'] = names.get(int(item.op_str, 16), '')
                instructions.append(row)
            if sum(item.size for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address)) != size:
                raise ValueError('Incomplete native disassembly')
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        dimensions = {}
        for label, name, address, expected in [
            ('width', '_ZN9KSubWorld14m_nRegionWidthE', 0x82525C4, 16),
            ('height', '_ZN9KSubWorld15m_nRegionHeightE', 0x82525C8, 32),
        ]:
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            raw = section.data()[start:start + 4]
            if symbol['st_value'] != address or symbol['st_size'] != 4 or int.from_bytes(raw, 'little', signed=True) != expected:
                raise ValueError('Changed native region dimensions')
            dimensions[label] = {'symbol': name, 'address': hex(address), 'bytes': raw.hex(), 'value': expected}
        settings = next(row for row in symbols if row.name == 'g_GlobalSetting')
        section = elf.get_section(settings['st_shndx'])
        if settings['st_value'] != 0x82BB200 or settings['st_size'] != 2744 or section['sh_type'] != 'SHT_NOBITS':
            raise ValueError('Changed runtime settings storage')
        dwarf, fields, sizes = elf.get_dwarf_info(), {}, {}
        for cu in dwarf.iter_CUs():
            attr = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not attr or not attr.value.endswith((b'/KNpcSet.cpp', b'/KSubWorld.cpp', b'/KRegion.cpp')):
                continue
            for die in cu.iter_DIEs():
                attr = die.attributes.get('DW_AT_name')
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not attr or 'DW_AT_byte_size' not in die.attributes:
                    continue
                label = attr.value.decode('ascii', errors='replace')
                if label not in FIELDS:
                    continue
                size = die.attributes['DW_AT_byte_size'].value
                if label in sizes and sizes[label] != size:
                    raise ValueError('Conflicting native structure size')
                sizes[label] = size
                members = fields.setdefault(label, {})
                for member in die.iter_children():
                    attr = member.attributes.get('DW_AT_name')
                    if member.tag != 'DW_TAG_member' or not attr or attr.value.decode('ascii') not in FIELDS[label]:
                        continue
                    key = attr.value.decode('ascii')
                    location = member.attributes['DW_AT_data_member_location'].value
                    if not isinstance(location, int):
                        operations = DWARFExprParser(dwarf.structs).parse_expr(location)
                        if len(operations) != 1 or operations[0].op_name != 'DW_OP_plus_uconst':
                            raise ValueError('Unsupported native member offset')
                        location = operations[0].args[0]
                    if key in members and members[key] != hex(location):
                        raise ValueError('Conflicting native member offset')
                    members[key] = hex(location)
        if fields != FIELDS or sizes != {'KNpc': 0x1924, 'KRegion': 0xCC4, 'KSubWorld': 0x63FC8}:
            raise ValueError('Missing native distance layout evidence')
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'fields': fields, 'structureSizes': sizes, 'regionCells': dimensions,
            'maxNpc': {'loadAddress': '0x82bb4a8', 'settingsSymbol': 'g_GlobalSetting', 'settingsAddress': '0x82bb200', 'offset': '0x2a8', 'sectionType': 'SHT_NOBITS', 'runtimeValueObserved': False}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Distance evidence output must stay in this worktree')
    content = encoded(extract(engine))
    if check:
        if output.read_bytes() != content:
            raise ValueError('Stale native distance evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    print(json.dumps({'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-distance-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
