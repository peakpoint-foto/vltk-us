"""Pin DirectAddExp signed64 storage and LevelUp callback source without execution."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'direct': ('_ZN7KPlayer12DirectAddExpEx', 0x80C95E0, 607, 'f02e9589054cbaf9438c783c7b6c87bba997517ad280117e824d19251f82ae37', ['this', 'nExp']),
    'levelUp': ('_ZN7KPlayer7LevelUpEi', 0x80C8F30, 1540, '1643d2068029ae91566a674effbb32b82a2c8aa5a4083332ab53d44cebfae1b6', ['this', 'bUp']),
}


def hash_file(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def offset(member, dwarf):
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    value = member.attributes['DW_AT_data_member_location'].value
    if isinstance(value, int):
        return value
    expression = DWARFExprParser(dwarf.structs).parse_expr(value)
    if len(expression) != 1 or expression[0].op_name != 'DW_OP_plus_uconst':
        raise ValueError('Unsupported direct EXP member location')
    return expression[0].args[0]


def scalar_type(die):
    value = die.get_DIE_from_attribute('DW_AT_type')
    while value.tag in ('DW_TAG_typedef', 'DW_TAG_const_type', 'DW_TAG_volatile_type'):
        value = value.get_DIE_from_attribute('DW_AT_type')
    if value.tag != 'DW_TAG_base_type':
        raise ValueError('Unsupported direct EXP scalar type')
    return {'bytes': value.attributes['DW_AT_byte_size'].value, 'encoding': value.attributes['DW_AT_encoding'].value}


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for direct EXP')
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
                raise ValueError('Changed native direct EXP function: ' + label)
            instructions = []
            for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                item = {'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str}
                if row.mnemonic == 'call' and row.op_str.startswith('0x'):
                    item['target'] = names.get(int(row.op_str, 16), '')
                instructions.append(item)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': sha, 'instructions': instructions}
        dwarf = elf.get_dwarf_info()
        exp_fields, delta_type, level_field, npc_index = {}, None, None, None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KPlayer.cpp':
                continue
            for die in cu.iter_DIEs():
                name, low = die.attributes.get('DW_AT_name'), die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low:
                    for label, (_, address, _, _, parameters) in FUNCTIONS.items():
                        if low.value == address:
                            args = [child for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                            actual = [child.attributes['DW_AT_name'].value.decode('ascii') for child in args]
                            if actual != parameters:
                                raise ValueError('Changed native direct EXP arguments')
                            functions[label]['parameters'] = actual
                            if label == 'direct':
                                delta_type = scalar_type(args[1])
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                if name.value not in (b'KPlayer', b'KNpc'):
                    continue
                for member in die.iter_children():
                    field = member.attributes.get('DW_AT_name')
                    if member.tag != 'DW_TAG_member' or not field:
                        continue
                    if name.value == b'KPlayer' and field.value in (b'm_nExp', b'm_nNextLevelExp'):
                        exp_fields[field.value.decode('ascii')] = {'offset': hex(offset(member, dwarf)), **scalar_type(member)}
                    if name.value == b'KPlayer' and field.value == b'm_nIndex':
                        npc_index = hex(offset(member, dwarf))
                    if name.value == b'KNpc' and field.value == b'm_Level':
                        level_field = {'offset': hex(offset(member, dwarf)), **scalar_type(member)}
            break
        if exp_fields != {'m_nExp': {'offset': '0x25c70', 'bytes': 8, 'encoding': 5}, 'm_nNextLevelExp': {'offset': '0x25c78', 'bytes': 8, 'encoding': 5}} or delta_type != {'bytes': 8, 'encoding': 5} or level_field != {'offset': '0x20', 'bytes': 4, 'encoding': 5} or npc_index != '0x20404' or any('parameters' not in f for f in functions.values()):
            raise ValueError('Missing native direct EXP layout evidence')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'expFields': exp_fields, 'deltaType': delta_type, 'levelField': level_field, 'npcIndexField': npc_index}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Direct EXP evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native direct EXP evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-direct-exp-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
