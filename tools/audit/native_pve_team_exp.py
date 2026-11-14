"""Pin team AddExp, map conversion and leadership source without engine execution."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'addExp': ('_ZN7KPlayer6AddExpEiii', 0x80C9BA0, 1538, 'fcddeba038cd019873be127a11d8f89f69847b99a2f1299c8b91f71c908f4bdd'),
    'map2Mps': ('_ZN9KSubWorld7Map2MpsEiiiiiPiS0_', 0x8108550, 137, 'e77543eedc028ca924d89d6eaa44cbeffe6e2bd0f712bd28364243505896d54d'),
    'leadShare': ('_ZN9KLevelAdd15GetLeadExpShareEi', 0x80DB580, 25, '5f8742352f053ac2d9bb188b341008cbcaf8fa1e57cbf52493b4f4b85838c22b'),
    'teamRelease': ('_ZN5KTeam7ReleaseEv', 0x80E4720, 64, 'dacd562de3316edbfe23ad9f4293617b37d46a7d754618647e81b2d2752d7045'),
}
FIELDS = {
    'KPlayer': {'m_cTeam': '0x25ca8', 'm_nIndex': '0x20404'},
    'KNpc': {'m_Level': '0x20', 'm_Series': '0x28', 'm_SubWorldIndex': '0x1170', 'm_RegionIndex': '0x1174', 'm_MapX': '0x13dc', 'm_MapY': '0x13e0', 'm_OffX': '0x13e8', 'm_OffY': '0x13ec'},
    'KTeam': {'m_nCaptain': '0x8', 'm_nMember': '0xc', 'm_nMemNum': '0x28'},
    'KSubWorld': {'m_Region': '0x14', 'm_nTotalRegion': '0x20', 'm_nCellWidth': '0x24', 'm_nCellHeight': '0x28'},
    'KRegion': {'m_nRegionX': '0x98', 'm_nRegionY': '0x9c'},
}


def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()


def extract(server):
    # Reuse the standalone B16 source reader, not a recursively linked artifact chain.
    spec = importlib.util.spec_from_file_location('native_team_level_source', Path(__file__).with_name('native_pve_level_up.py'))
    level_source = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(level_source)
    level_evidence, level_catalog = level_source.extract(server)
    if hashlib.sha256(encoded(level_evidence)).hexdigest() != '05453bf3cf17bb2db714c9ee4e4fc7867d53a7ea6db79a5311b10afc032d3828' or hashlib.sha256(encoded(level_catalog)).hexdigest() != 'f35a7aa8b22f8c03aeb31bc2bb3345d85ae580b79343a5a5b156736014971639':
        raise ValueError('Changed audited native level dependencies')
    engine = server / 'jx_linux_y'
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Unaudited native team engine')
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
                raise ValueError('Changed native team function: ' + label)
            instructions = []
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic == 'call' and item.op_str.startswith('0x'):
                    row['target'] = names.get(int(item.op_str, 16), '')
                instructions.append(row)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        section = next(row for row in elf.iter_sections() if row['sh_type'] != 'SHT_NOBITS' and row['sh_addr'] <= 0x824FC08 < row['sh_addr'] + row['sh_size'])
        scale = section.data()[0x824FC08 - section['sh_addr']:0x824FC08 - section['sh_addr'] + 4]
        if scale.hex() != '0000c842':
            raise ValueError('Changed native team sqrt scale')
        dwarf, fields = elf.get_dwarf_info(), {}
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or not name.value.endswith((b'/KPlayer.cpp', b'/KSubWorld.cpp', b'/KRegion.cpp')):
                continue
            for die in cu.iter_DIEs():
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low and low.value == 0x80C9BA0:
                    parameters = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                    if parameters != ['this', 'nExp', 'nTarLevel', 'nAttacker']:
                        raise ValueError('Changed native AddExp arguments')
                    functions['addExp']['parameters'] = parameters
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
                            raise ValueError('Unsupported native team member offset')
                        location = operations[0].args[0]
                    members[attr.value.decode('ascii')] = hex(location)
            if fields == FIELDS and 'parameters' in functions['addExp']:
                break
        if fields != FIELDS or 'parameters' not in functions['addExp']:
            raise ValueError('Missing native team layout evidence')
    if sha(engine) != ENGINE_SHA or any(sha(server / source['path']) != source['sha256'] for source in level_catalog['source'].values()):
        raise ValueError('Native team sources changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'levelEvidenceSha256': hashlib.sha256(encoded(level_evidence)).hexdigest(), 'levelCatalogSha256': hashlib.sha256(encoded(level_catalog)).hexdigest(), 'functions': functions, 'fields': fields, 'sqrtScale': {'address': '0x824fc08', 'bytes': scale.hex(), 'value': 100}}


def compile_evidence(server, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Team evidence output must stay in this worktree')
    content = encoded(extract(server))
    if check:
        if output.read_bytes() != content:
            raise ValueError('Stale native team evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    print(json.dumps({'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-team-exp-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.server, args.output, args.check)
