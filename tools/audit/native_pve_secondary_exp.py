"""Pin native leadership/parser and120skill task wrapper; no engine execution."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
TABLE = 'settings/npc/player/level_lead_exp.txt'
TABLE_SHA = 'dfeda1e33b8923a3f828ccef75a359b6ff7a9b1280f625fb25cc7c980c6b6e95'
FUNCTIONS = {
    'lead': ('_ZN7KPlayer10AddLeadExpEi', 0x80C33F0, 194, 'aca1b4cc14f20f324381b6ce974874a1f77fa0011264344b623af2efd6e35248'),
    'level': ('_ZN12KTeamLeadExp8GetLevelEmi', 0x80DB830, 85, '5335426493475218490257cc8865a4bab4503ec18e65b3828f0abdd4cb19273c'),
    'threshold': ('_ZN12KTeamLeadExp11GetLevelExpEi', 0x80DB8E0, 27, '34a02105eb7645417f33107821d4f0006561d24c940eea6f6cc27f65a83ded6e'),
    'members': ('_ZN12KTeamLeadExp18GetMemNumFromLevelEi', 0x80DB8C0, 30, 'de483a006223c1ddb8997421ac825f99d67238d28a5086fcda879db27f5da2a4'),
    'leadInit': ('_ZN12KTeamLeadExp4InitEv', 0x80DC4B0, 189, 'aedd231f8c18f9d4d4c5500dc1eb706342374fbd831462a78b528e3b49311675'),
    'skill120': ('_ZN7KPlayer14Add120SkillExpEi', 0x80C6240, 453, 'd1cce73226978cd7e4c71c28cbe679d4e03b03e77d59dc58d1e3e57f10e52147'),
    'getInteger': ('_ZN8KTabFile10GetIntegerEiiiPi', 0x8221E90, 121, 'd3b9c7976f1f503fda0691a9df573e64bfea6636f33b51861256163ac16fb461'),
    'getTask': ('_ZNK11KPlayerTask10GetSaveValEi', 0x80E3A80, 84, '196270dfacf1d4077fde967a87b5b984325b56f0d4404bec0b4575feae9e7293'),
    'setTask': ('_ZN11KPlayerTask10SetSaveValEim', 0x80E3F50, 185, 'dc14f78cd162e40f1706fbf1bd45ca7d752edd92c7b5797b2a662891d1066150'),
    'skillAdd': ('_ZN10KSkillList11AddSkillExpEP12KMagicAttribi', 0x80FDD60, 1503, 'ff913c0628df95228b8086ecafdd466e1341dbe7d97868849ac20b0f62d87f9b'),
}
FIELDS = {
    'KPlayer': {'m_dwLeadExp': {'offset': '0x25c80', 'bytes': 4, 'encoding': 7}, 'm_dwLeadLevel': {'offset': '0x25c84', 'bytes': 4, 'encoding': 7}},
    'KSkillManager': {'m_dwMaxExpPerDay': {'offset': '0x3f5ac0', 'bytes': 4, 'encoding': 5}},
    'KServerTime': {'m_dwServerStartTime': {'offset': '0x4', 'bytes': 4, 'encoding': 7}, 'm_nTimeDelta': {'offset': '0x8', 'bytes': 4, 'encoding': 5}},
}


def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def extract(server):
    engine, table = server / 'jx_linux_y', server / TABLE
    if sha(engine) != ENGINE_SHA or sha(table) != TABLE_SHA:
        raise ValueError('Unaudited native secondary EXP source')
    raw = table.read_bytes()
    rows = [line.split(b'\t') for line in raw.splitlines()[1:]]
    if len(rows) != 100 or any(len(row) != 5 for row in rows):
        raise ValueError('Changed native lead table shape')
    catalog_rows = []
    # GetInteger calls __strtol_internal(base10,group0), ignores errno, stores EAX.
    # GNU strtol saturates to signed LONG_MIN/MAX; DWARF below pins 32-bit long.
    for index, row in enumerate(rows, 1):
        if int(row[0]) != index:
            raise ValueError('Changed native lead row position')
        parse = lambda cell, default: max(-2147483648, min(2147483647, int(cell or default)))
        catalog_rows.append({'experience': parse(row[1], b'0') % 4294967296, 'members': parse(row[2], b'1')})
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        if elf.elfclass != 32:
            raise ValueError('Native secondary EXP requires ELF32')
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {symbol['st_value']: symbol.name for symbol in symbols}
        dyn, plt, relocations = elf.get_section_by_name('.dynsym'), elf.get_section_by_name('.plt'), elf.get_section_by_name('.rel.plt')
        names.update({plt['sh_addr'] + 16 * (index + 1): dyn.get_symbol(item['r_info_sym']).name for index, item in enumerate(relocations.iter_relocations())})
        functions = {}
        for label, (name, address, size, expected) in FUNCTIONS.items():
            symbol = next(symbol for symbol in symbols if symbol.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != expected:
                raise ValueError('Changed native secondary EXP function: ' + label)
            instructions = []
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic == 'call' and item.op_str.startswith('0x'):
                    row['target'] = names.get(int(item.op_str, 16), '')
                instructions.append(row)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        if '__strtol_internal' not in [item.get('target') for item in functions['getInteger']['instructions']] or 'time' not in [item.get('target') for item in functions['skill120']['instructions']]:
            raise ValueError('Missing native parser/time call evidence')
        section = next(s for s in elf.iter_sections() if s['sh_type'] != 'SHT_NOBITS' and s['sh_addr'] <= 0x8250E64 < s['sh_addr'] + s['sh_size'])
        if section.data()[0x8250E64 - section['sh_addr']:].split(b'\0', 1)[0] != b'\\settings\\npc\\player\\level_lead_exp.txt':
            raise ValueError('Changed native leadership table path')
        dwarf, fields, long_bytes = elf.get_dwarf_info(), {}, None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or not name.value.endswith(b'/KPlayer.cpp'):
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                if die.tag == 'DW_TAG_base_type' and name and name.value == b'long int' and die.attributes['DW_AT_encoding'].value == 5:
                    long_bytes = die.attributes['DW_AT_byte_size'].value
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                label = name.value.decode('ascii', errors='replace')
                if label not in FIELDS:
                    continue
                members = fields.setdefault(label, {})
                for member in die.iter_children():
                    name = member.attributes.get('DW_AT_name')
                    if member.tag != 'DW_TAG_member' or not name or name.value.decode('ascii') not in FIELDS[label]:
                        continue
                    location = member.attributes['DW_AT_data_member_location'].value
                    if not isinstance(location, int):
                        operations = DWARFExprParser(dwarf.structs).parse_expr(location)
                        if len(operations) != 1 or operations[0].op_name != 'DW_OP_plus_uconst':
                            raise ValueError('Unsupported secondary EXP member offset')
                        location = operations[0].args[0]
                    kind = member.get_DIE_from_attribute('DW_AT_type')
                    while kind.tag in ('DW_TAG_typedef', 'DW_TAG_const_type', 'DW_TAG_volatile_type'):
                        kind = kind.get_DIE_from_attribute('DW_AT_type')
                    if kind.tag != 'DW_TAG_base_type':
                        raise ValueError('Unsupported secondary EXP field type')
                    members[name.value.decode('ascii')] = {'offset': hex(location), 'bytes': kind.attributes['DW_AT_byte_size'].value, 'encoding': kind.attributes['DW_AT_encoding'].value}
            break
        if fields != FIELDS or long_bytes != 4:
            raise ValueError('Missing native secondary EXP typed layout evidence')
    if sha(engine) != ENGINE_SHA or sha(table) != TABLE_SHA:
        raise ValueError('Native secondary EXP inputs changed during extraction')
    source = {'path': TABLE, 'sha256': TABLE_SHA, 'bytes': len(raw)}
    return ({'v': 1, 'engineSha256': ENGINE_SHA, 'elfClass': 32, 'parserLongBytes': long_bytes, 'integerParserReference': 'https://sourceware.org/glibc/manual/latest/html_node/Parsing-of-Integers.html', 'functions': functions, 'fields': fields, 'source': source, 'tasks': {'skill': 2463, 'dailyExp': 2464, 'day': 2465}}, {'v': 1, 'source': source, 'rows': catalog_rows})


def compile_evidence(server, output, catalog, check=False):
    if any(ROOT not in path.resolve().parents for path in (output, catalog)):
        raise ValueError('Secondary EXP outputs must stay in this worktree')
    if output.resolve() == catalog.resolve():
        raise ValueError('Secondary evidence/catalog paths must differ')
    for path, value in zip((output, catalog), extract(server), strict=True):
        content = (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()
        if check:
            if path.read_bytes() != content:
                raise ValueError('Stale secondary EXP evidence/catalog')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
        print(json.dumps({'file': path.name, 'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-secondary-exp-evidence.json')
    parser.add_argument('--catalog', type=Path, default=ROOT / 'backend/src/data/native-lead-exp.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.server, args.output, args.catalog, args.check)
