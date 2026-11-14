"""Pin native AddSelfExp partner controller/query bindings; never execute ELF."""
import argparse
import hashlib
import json
from pathlib import Path
import native_pve_self_exp as self_exp

ROOT = Path(__file__).resolve().parents[2]
FUNCTIONS = {
    'fightQuery': ('_ZN13KFightPartner14QueryInterfaceEN8KPartner12PARTNER_TYPEEPPv', 0x817c660, 34, '3d4a825607595f4bd5a6153ea00fc2c3bf817718d6407a5c1fa4470ab7ffd338'),
    'baseQuery': ('_ZN8KPartner14QueryInterfaceENS_12PARTNER_TYPEEPPv', 0x817c630, 42, 'f27a3a9f2c1b98f4dbfc468983de28b3ce62d025de2baf1df8087b92b6c16ed4'),
}
FIELDS = {
    'KPlayer': {'m_cPartnerCtrl': 0x28164},
    'KPlayerPartnerCtrl': {'m_pPlayer': 0, 'm_vpPartner': 4, 'm_nCurPartnerIdx': 16, 'm_bCurPartnerCallOut': 20, 'm_bCurPartnerFollowOnly': 24, 'm_nLastCallOutTime': 28, 'm_refCallOutForbid': 32},
    'KPartner': {'m_eType': 4, 'm_pPlayer': 8},
}


def extract(engine):
    base = self_exp.extract(engine)
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = {s.name: s for s in elf.get_section_by_name('.symtab').iter_symbols()}
        functions = {}
        for label, (name, address, size, expected) in FUNCTIONS.items():
            symbol = symbols[name]
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != expected:
                raise ValueError('Changed native partner query: ' + label)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'sha256': expected, 'instructions': [{'address': hex(i.address), 'instruction': i.mnemonic + ' ' + i.op_str} for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address)]}
        dwarf = elf.get_dwarf_info()
        fields, sizes = {}, {}
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KPlayer.cpp':
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                name = name.value.decode('ascii')
                if name not in FIELDS:
                    continue
                members = self_exp.fields(die, dwarf)
                values = {key: members[key] for key in FIELDS[name]}
                if values != FIELDS[name]:
                    raise ValueError('Changed native self award layout: ' + name)
                fields[name] = values
                sizes[name] = die.attributes['DW_AT_byte_size'].value
            break
        if set(fields) != set(FIELDS) or sizes['KPlayerPartnerCtrl'] != 36 or sizes['KPartner'] != 12:
            raise ValueError('Missing native self award layouts')
    if self_exp.hash_file(engine) != self_exp.ENGINE_SHA:
        raise ValueError('Native engine changed during self award extraction')
    return {'v': 1, 'engineSha256': self_exp.ENGINE_SHA, 'selfExp': base['functions']['self'], 'functions': functions, 'fields': fields, 'sizes': sizes, 'queryType': 1, 'supportedClassQueries': {'KPartner': 0, 'KFightPartner': 1}}


def compile_evidence(engine, output, check=False):
    output = output.resolve()
    if ROOT not in output.parents:
        raise ValueError('Self award evidence must stay in this worktree')
    content = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != content:
            raise ValueError('Stale native self award evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    print(json.dumps({'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-self-award-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
