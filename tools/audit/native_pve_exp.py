"""Pin CalcExp arithmetic order, NPC fields and downstream AddExp without execution."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('exp_distribution_evidence', ROOT / 'tools/audit/native_pve_distribution.py')
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
ENGINE_SHA = BASE.ENGINE_SHA
hash_file = BASE.hash_file
ADD_EXP_SHA = 'fcddeba038cd019873be127a11d8f89f69847b99a2f1299c8b91f71c908f4bdd'


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for native EXP')
    base = BASE.extract(engine)
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {row['st_value']: row.name for row in symbols}
        symbol = next(row for row in symbols if row.name == '_ZN7KPlayer6AddExpEiii')
        section = elf.get_section(symbol['st_shndx'])
        offset = symbol['st_value'] - section['sh_addr']
        code = section.data()[offset:offset + symbol['st_size']]
        if symbol['st_value'] != 0x80C9BA0 or symbol['st_size'] != 1538 or hashlib.sha256(code).hexdigest() != ADD_EXP_SHA:
            raise ValueError('Changed native AddExp function')
        instructions = []
        for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, symbol['st_value']):
            item = {'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str}
            if row.mnemonic == 'call' and row.op_str.startswith('0x'):
                item['target'] = names.get(int(row.op_str, 16), '')
            instructions.append(item)
        dwarf = elf.get_dwarf_info()
        members, parameters = None, None
        units = {b'./swordonline/gameworld/core/src/KNpc.cpp', b'./swordonline/gameworld/core/src/KPlayer.cpp'}
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value not in units:
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low and low.value == 0x80C9BA0:
                    parameters = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                if die.tag in ('DW_TAG_class_type', 'DW_TAG_structure_type') and name and name.value == b'KNpc' and 'DW_AT_byte_size' in die.attributes:
                    all_fields = BASE.BASE.fields(die, dwarf)
                    members = {key: hex(all_fields[key]) for key in ['m_Level', 'm_Experience', 'm_CurrentLifeMax_Yin', 'm_CurrentLifeMax_Yan']}
        if parameters != ['this', 'nExp', 'nTarLevel', 'nAttacker'] or members != {'m_Level': '0x20', 'm_Experience': '0x14e4', 'm_CurrentLifeMax_Yin': '0x18ec', 'm_CurrentLifeMax_Yan': '0x18f0'}:
            raise ValueError('Missing native EXP field/parameter evidence')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    encoded = (json.dumps(base, sort_keys=True, separators=(',', ':')) + '\n').encode()
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'baseEvidenceSha256': hashlib.sha256(encoded).hexdigest(), 'calcExp': base['functions']['calcExp'], 'npc': members, 'runtimeControlWordObserved': False, 'addExp': {'symbol': symbol.name, 'address': '0x80c9ba0', 'bytes': 1538, 'functionSha256': ADD_EXP_SHA, 'parameters': parameters, 'instructions': instructions}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('EXP evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native EXP evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-exp-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
