"""Pin native contribution distribution/EXP code and bounded output layouts offline."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('distribution_contribution_evidence', ROOT / 'tools/audit/native_pve_contribution.py')
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
ENGINE_SHA = BASE.ENGINE_SHA
hash_file = BASE.hash_file
FUNCTIONS = {
    'distribution': ('_ZN16KNpcDeathCalcExp17GetDistributeInfoERNS_15TDistributeInfoEi', 0x80B2B80, 1072, '4c5b57cae120b8894ad742f745c34d361f31b6050402c3786a06ea35508372e5', ['this', 'DistributeInfo', 'nBonusPlan']),
    'calcExp': ('_ZN16KNpcDeathCalcExp7CalcExpEi', 0x80B28C0, 693, 'e4d610b6bd12e058a11ff5df3ce49065357081abc2cb390b030eab50272cce74', ['this', 'nAttacker']),
}


def array_size(field):
    array = field.get_DIE_from_attribute('DW_AT_type')
    ranges = [child for child in array.iter_children() if child.tag == 'DW_TAG_subrange_type']
    if array.tag != 'DW_TAG_array_type' or len(ranges) != 1:
        raise ValueError('Unsupported distribution array')
    lower = ranges[0].attributes.get('DW_AT_lower_bound')
    if lower and lower.value != 0:
        raise ValueError('Changed native distribution lower bound')
    return ranges[0].attributes['DW_AT_upper_bound'].value + 1


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for native distribution')
    base = BASE.extract(engine)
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
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != sha:
                raise ValueError('Changed native distribution function: ' + label)
            instructions = []
            for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                item = {'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str}
                if row.mnemonic == 'call' and row.op_str.startswith('0x'):
                    item['target'] = names.get(int(row.op_str, 16), '')
                instructions.append(item)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': sha, 'instructions': instructions}
        dwarf = elf.get_dwarf_info()
        root, group, member, counts = None, None, None, {}
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KNpcDeathCalcExp.cpp':
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low:
                    for label, (_, address, _, _, parameters) in FUNCTIONS.items():
                        if low.value == address:
                            actual = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                            if actual != parameters:
                                raise ValueError('Changed native distribution arguments')
                            functions[label]['parameters'] = actual
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                if name.value == b'TDistributeInfo':
                    root = {'bytes': die.attributes['DW_AT_byte_size'].value, 'fields': BASE.fields(die, dwarf)}
                    counts['groups'] = array_size(next(child for child in die.iter_children() if child.attributes.get('DW_AT_name') and child.attributes['DW_AT_name'].value == b'cDistribute'))
                if name.value == b'TDistribute':
                    group = {'bytes': die.attributes['DW_AT_byte_size'].value, 'fields': BASE.fields(die, dwarf)}
                    counts['members'] = array_size(next(child for child in die.iter_children() if child.attributes.get('DW_AT_name') and child.attributes['DW_AT_name'].value == b'cBonusData'))
                if name.value == b'TPlayerBonus':
                    member = {'bytes': die.attributes['DW_AT_byte_size'].value, 'fields': BASE.fields(die, dwarf)}
            break
        if root != {'bytes': 224, 'fields': {'cDistribute': 0, 'nTotalBonus': 216, 'nTotalPlayerCount': 220}} or group != {'bytes': 72, 'fields': {'cBonusData': 0, 'sTeamPlayerCount': 64, 'nTeamId': 68}} or member != {'bytes': 8, 'fields': {'nPlayerIndex': 0, 'nBonusRate': 4}} or counts != {'groups': 3, 'members': 8} or any('parameters' not in f for f in functions.values()):
            raise ValueError('Missing native distribution layout evidence')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    encoded = (json.dumps(base, sort_keys=True, separators=(',', ':')) + '\n').encode()
    layout = {'bytes': root['bytes'], 'groups': counts['groups'], 'groupBytes': group['bytes'], 'memberSlots': counts['members'], 'memberBytes': member['bytes'], 'root': root['fields'], 'group': group['fields'], 'member': member['fields']}
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'baseEvidenceSha256': hashlib.sha256(encoded).hexdigest(), 'functions': functions, 'layout': layout}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Distribution evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native distribution evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-distribution-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
