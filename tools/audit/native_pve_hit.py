"""Extract pinned server1 hit function and DWARF argument names; no native execution."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
SYMBOL = '_ZN4KNpc14CheckHitTargetEiii'
FUNCTION_SHA = 'd34b944ff744d32fe6d9c600eddfe9b5fbba995c0e87694be7e7f336b23c8152'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def hash_file(path):
    result = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            result.update(chunk)
    return result.hexdigest()


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for hit calculation')
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        symbol = next(row for row in symbols if row.name == SYMBOL)
        section = elf.get_section(symbol['st_shndx'])
        start = symbol['st_value'] - section['sh_addr']
        code = section.data()[start:start + symbol['st_size']]
        if symbol['st_value'] != 0x80951B0 or symbol['st_size'] != 183 or digest(code) != FUNCTION_SHA:
            raise ValueError('Changed native hit function')
        dwarf = elf.get_dwarf_info()
        parameters = None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KNpc.cpp':
                continue
            for die in cu.iter_DIEs():
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low and low.value == symbol['st_value']:
                    parameters = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
            break
        if parameters != ['this', 'nAR', 'nDf', 'nIngore']:
            raise ValueError('Missing native hit argument evidence')
        names = {row['st_value']: row.name for row in symbols}
        instructions = []
        for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, symbol['st_value']):
            item = {'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str}
            if row.mnemonic == 'call' and row.op_str.startswith('0x'):
                item['target'] = names.get(int(row.op_str, 16), '')
            instructions.append(item)
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'symbol': SYMBOL, 'address': '0x80951b0', 'bytes': 183, 'functionSha256': FUNCTION_SHA, 'parameters': parameters, 'instructions': instructions}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Hit evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native hit evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'function': SYMBOL, 'sha256': digest(encoded), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-hit-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
