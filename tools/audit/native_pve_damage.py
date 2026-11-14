"""Pin native raw-damage/shield instructions and bounded RNG; never execute the engine."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('damage_resistance_evidence', ROOT / 'tools/audit/native_pve_resistance.py')
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
ENGINE_SHA = BASE.ENGINE_SHA
hash_file = BASE.hash_file
RANDOM_SYMBOL = '_Z8g_Randomj'
RANDOM_SHA = '2ca23b104a6a32ba89a2c184d4f3ab2772c211375876626580b16a902151e50f'


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for damage calculation')
    base = BASE.extract(engine)
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbol = next(row for row in elf.get_section_by_name('.symtab').iter_symbols() if row.name == RANDOM_SYMBOL)
        section = elf.get_section(symbol['st_shndx'])
        offset = symbol['st_value'] - section['sh_addr']
        code = section.data()[offset:offset + symbol['st_size']]
        if symbol['st_value'] != 0x8220470 or symbol['st_size'] != 44 or hashlib.sha256(code).hexdigest() != RANDOM_SHA:
            raise ValueError('Changed native damage RNG function')
        instructions = [{'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str} for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, symbol['st_value'])]
        dwarf = elf.get_dwarf_info()
        shields, parameter = {}, None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KNpc.cpp':
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                if die.tag not in ('DW_TAG_structure_type', 'DW_TAG_class_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                if name.value == b'KNpc':
                    for member in die.iter_children():
                        field = member.attributes.get('DW_AT_name')
                        if member.tag == 'DW_TAG_member' and field and field.value in (b'm_CurrentDynamicMagicShield', b'm_CurrentStaticMagicShield'):
                            shields[field.value.decode('ascii')] = BASE.member_offset(member, dwarf)
                if name.value == b'NPC_CALC_DAMAGE_PARAM':
                    parameter = {'bytes': die.attributes['DW_AT_byte_size'].value, 'members': {member.attributes['DW_AT_name'].value.decode('ascii'): BASE.member_offset(member, dwarf) for member in die.iter_children() if member.tag == 'DW_TAG_member'}}
            break
        if shields != {'m_CurrentDynamicMagicShield': 0x13B4, 'm_CurrentStaticMagicShield': 0x13B8} or parameter != {'bytes': 4, 'members': {'nTotalDamage': 0}}:
            raise ValueError('Changed native damage shield/parameter layout')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    encoded = (json.dumps(base, sort_keys=True, separators=(',', ':')) + '\n').encode()
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'baseEvidenceSha256': hashlib.sha256(encoded).hexdigest(), 'damage': base['functions']['damage'], 'shieldMembers': {name: hex(offset) for name, offset in shields.items()}, 'damageParameter': parameter, 'random': {'symbol': RANDOM_SYMBOL, 'address': '0x8220470', 'bytes': 44, 'functionSha256': RANDOM_SHA, 'instructions': instructions}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Damage evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native damage evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-damage-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
