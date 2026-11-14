"""Pin native contribution functions and player/team/ledger layouts offline."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('contribution_resource_evidence', ROOT / 'tools/audit/native_pve_resources.py')
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
ENGINE_SHA = BASE.ENGINE_SHA
hash_file = BASE.hash_file
FUNCTIONS = {
    'active': ('_ZN16KNpcDeathCalcExp6ActiveEv', 0x80B2710, 91, '68cb460ae1a330f91a4eaf6d7cf3d6375f2fd5824fc9b1e8d66b38d5d2ec883d', ['this']),
    'add': ('_ZN16KNpcDeathCalcExp9AddDamageEii', 0x80B2770, 243, '41cd3788b86cdb0dd3df204fabc932f736cb9e33f6b317236401162a0e6b6c15', ['this', 'nPlayerIdx', 'nDamage']),
    'clear': ('_ZN16KNpcDeathCalcExp5ClearEv', 0x80B2870, 23, '802882208329811be8644c77274396fedb6617c4a66159f30ce089e388985e6d', ['this']),
    'init': ('_ZN16KNpcDeathCalcExp4InitEi', 0x80B2890, 37, 'be2e602f9e8e4cfde4c959657ac6fd48995b540e5caa72cbd8feb21947610161', ['this', 'nNpcIdx']),
}


def offset(member, dwarf):
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    value = member.attributes['DW_AT_data_member_location'].value
    if isinstance(value, int):
        return value
    expression = DWARFExprParser(dwarf.structs).parse_expr(value)
    if len(expression) != 1 or expression[0].op_name != 'DW_OP_plus_uconst':
        raise ValueError('Unsupported contribution member location')
    return expression[0].args[0]


def fields(die, dwarf):
    return {child.attributes['DW_AT_name'].value.decode('ascii'): offset(child, dwarf) for child in die.iter_children() if child.tag == 'DW_TAG_member'}


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for contribution bookkeeping')
    base = BASE.extract(engine)
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        functions = {}
        for label, (name, address, size, sha, _) in FUNCTIONS.items():
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != sha:
                raise ValueError('Changed native contribution function: ' + label)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': sha, 'instructions': [{'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str} for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address)]}
        teams = next(row for row in symbols if row.name == 'g_Team')
        if teams['st_value'] != 0x88AA620 or teams['st_size'] != 57600:
            raise ValueError('Changed native team table')
        dwarf = elf.get_dwarf_info()
        ledger, player, team_player, captain_offset = None, None, None, None
        wanted = {b'./swordonline/gameworld/core/src/KNpcDeathCalcExp.cpp', b'./swordonline/gameworld/core/src/KPlayer.cpp'}
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value not in wanted:
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low:
                    for label, (_, address, _, _, parameters) in FUNCTIONS.items():
                        if low.value == address:
                            actual = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                            if actual != parameters:
                                raise ValueError('Changed native contribution arguments')
                            functions[label]['parameters'] = actual
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                if name.value == b'KNpcDeathCalcExp':
                    members = fields(die, dwarf)
                    slot = next(child for child in die.iter_children() if child.attributes.get('DW_AT_name') and child.attributes['DW_AT_name'].value == b'm_sCalcInfo')
                    array = slot.get_DIE_from_attribute('DW_AT_type')
                    ranges = [child for child in array.iter_children() if child.tag == 'DW_TAG_subrange_type']
                    if array.tag != 'DW_TAG_array_type' or len(ranges) != 1 or ranges[0].attributes['DW_AT_upper_bound'].value != 2:
                        raise ValueError('Changed native contribution slot array')
                    if ranges[0].attributes.get('DW_AT_lower_bound') and ranges[0].attributes['DW_AT_lower_bound'].value != 0:
                        raise ValueError('Changed native contribution lower bound')
                    entry = array.get_DIE_from_attribute('DW_AT_type')
                    ledger = {'bytes': die.attributes['DW_AT_byte_size'].value, 'npcOffset': members['m_nNpcIdx'], 'slotsOffset': members['m_sCalcInfo'], 'slots': 3, 'entryBytes': entry.attributes['DW_AT_byte_size'].value, 'members': fields(entry, dwarf)}
                if name.value == b'KPlayer':
                    members = fields(die, dwarf)
                    player = {'bytes': die.attributes['DW_AT_byte_size'].value, 'm_nIndex': hex(members['m_nIndex']), 'm_cTeam': hex(members['m_cTeam'])}
                if name.value == b'KPlayerTeam':
                    members = fields(die, dwarf)
                    team_player = {'bytes': die.attributes['DW_AT_byte_size'].value, 'm_nFlag': members['m_nFlag'], 'm_nID': members['m_nID']}
                if name.value == b'KTeam':
                    if die.attributes['DW_AT_byte_size'].value != 48:
                        raise ValueError('Changed native team stride')
                    captain_offset = fields(die, dwarf)['m_nCaptain']
        if ledger != {'bytes': 40, 'npcOffset': 0, 'slotsOffset': 4, 'slots': 3, 'entryBytes': 12, 'members': {'m_nAttackIdx': 0, 'm_nTotalDamage': 4, 'm_nTime': 8}} or player != {'bytes': 165956, 'm_nIndex': '0x20404', 'm_cTeam': '0x25ca8'} or team_player != {'bytes': 56, 'm_nFlag': 0, 'm_nID': 4} or captain_offset != 8 or any('parameters' not in item for item in functions.values()):
            raise ValueError('Missing native contribution layout evidence')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    encoded = (json.dumps(base, sort_keys=True, separators=(',', ':')) + '\n').encode()
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'baseEvidenceSha256': hashlib.sha256(encoded).hexdigest(), 'damage': base['damage'], 'functions': functions, 'ledger': ledger, 'player': player, 'teamPlayer': team_player, 'team': {'symbol': 'g_Team', 'address': hex(teams['st_value']), 'bytes': teams['st_size'], 'stride': 48, 'captainOffset': captain_offset}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Contribution evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native contribution evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-contribution-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
