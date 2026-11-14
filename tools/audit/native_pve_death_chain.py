"""Pin complete native death-chain callers and economic dependencies, offline."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('death_damage_source', Path(__file__).with_name('native_pve_damage_flow.py'))
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
encoded = BASE.encoded
FUNCTIONS = {
    'killed': ('_ZN4KNpc11KilledByNpcEi', 0x809E460, 805, '03d35745e00407147c2cb9c893ed7d88b08fd220147ac66c24c84fec4c57841d', ['this', 'nAttacker']),
    'death': ('_ZN4KNpc7DoDeathEii', 0x809DEF0, 1392, '858d505d8cacec57a17c5ec095de7f4b55fae1266a0263be5b6a13ea634ea141', ['this', 'nMode', 'nAttacker']),
    'punish': ('_ZN4KNpc11DeathPunishEiii', 0x8098140, 2282, '9e63a657935635dce5c40c8c9f8db8ad25e2f0b291c290b3c7b0e93be0bff96a', ['this', 'nMode', 'nBelongPlayer', 'nAttacker']),
    'process': ('_ZN4KNpc14OnDeathProcessEv', 0x809DAD0, 968, 'a0b49af5fd1de396c36ff0aea81c12eec6f2ec2f1b21b1bb4d9e8473e5da1974', ['this']),
    'translate': ('_ZN4KNpc9TranslateEPiS0_', 0x8090720, 120, 'a4bae2973052fb3347ae284e447edb71534a1dda48137b6320642235a960df3a', ['this', 'pnNpcIdx', 'pnPlayerIdx']),
}


def extract(engine):
    if BASE.sha(engine) != BASE.ENGINE_SHA:
        raise ValueError('Unaudited native death engine')
    dependency = BASE.extract(engine)
    dependency_sha = hashlib.sha256(encoded(dependency)).hexdigest()
    if dependency_sha != 'e62c573ce6f04f3b618a86ed69b5f7f62135667925313923b92160647569eaca':
        raise ValueError('Changed audited damage dependency')
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {row['st_value']: row.name for row in symbols}
        functions = {}
        for label, (name, address, size, digest, _) in FUNCTIONS.items():
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != digest:
                raise ValueError('Changed death-chain function: ' + label)
            decoded = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address))
            if sum(row.size for row in decoded) != size:
                raise ValueError('Incomplete death disassembly')
            instructions = []
            for item in decoded:
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic == 'call' and item.op_str.startswith('0x'):
                    row['target'] = names.get(int(item.op_str, 16), '')
                instructions.append(row)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': digest, 'instructions': instructions}
        dwarf = elf.get_dwarf_info()
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or not name.value.endswith(b'/KNpc.cpp'):
                continue
            for die in cu.iter_DIEs():
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag != 'DW_TAG_subprogram' or not low:
                    continue
                for label, (_, address, _, _, expected) in FUNCTIONS.items():
                    if low.value != address:
                        continue
                    args = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                    if args != expected:
                        raise ValueError('Changed death-chain parameters: ' + label)
                    functions[label]['parameters'] = args
            break
        if any('parameters' not in row for row in functions.values()):
            raise ValueError('Missing death-chain parameter evidence')
    if BASE.sha(engine) != BASE.ENGINE_SHA:
        raise ValueError('Native death sources changed during extraction')
    return {'v': 1, 'engineSha256': BASE.ENGINE_SHA, 'damageEvidenceSha256': dependency_sha, 'functions': functions, 'callbackBodiesImplemented': False, 'runtimeContextObserved': False}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Death evidence output must stay in this worktree')
    content = encoded(extract(engine))
    if check:
        if output.read_bytes() != content:
            raise ValueError('Stale death-chain evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    print(json.dumps({'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-death-chain-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
