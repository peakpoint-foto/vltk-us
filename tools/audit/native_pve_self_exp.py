"""Pin self/partner EXP helpers, policy fields and actual binary64 constants offline."""
import argparse
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'level': ('_Z21_CalcPlayerExpByLeveliii', 0x80BF2B0, 159, 'a4f4f7c5ddb78d22c768ed659cf187b092ce7ac01073f45f5d101661300f2d90', ['nExp', 'nSelfLevel', 'nTarLevel']),
    'partner': ('_Z22_CalcPartnerExpByLeveliiii', 0x80BF350, 150, 'ac2c79ce9209f5d02d956d1d3d51252a5febd764c8059a16449f4165b46a6f7c', ['nExp', 'nPlayerLevel', 'nPartnerLevel', 'nTarLevel']),
    'enhance': ('_Z17_PlayerEnhanceExpiiR8tagPOINT', 0x80C37A0, 121, '46f11ac94b3b277b75a772bc6746a75ab8c2e278254c433586ebdef33c958fbf', ['nExp', 'nPercent', 'ptPoint']),
    'self': ('_ZN7KPlayer10AddSelfExpEii', 0x80C9840, 860, '83c46f11b94a2577acc4cf573d8953b68b8301feee3c4dd102061f7d7f48f47a', ['this', 'nExp', 'nTarLevel']),
}


def hash_file(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def fields(die, dwarf):
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    result = {}
    for child in die.iter_children():
        if child.tag != 'DW_TAG_member':
            continue
        value = child.attributes['DW_AT_data_member_location'].value
        if not isinstance(value, int):
            expression = DWARFExprParser(dwarf.structs).parse_expr(value)
            if len(expression) != 1 or expression[0].op_name != 'DW_OP_plus_uconst':
                raise ValueError('Unsupported self EXP member location')
            value = expression[0].args[0]
        result[child.attributes['DW_AT_name'].value.decode('ascii')] = value
    return result


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for self EXP')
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
                raise ValueError('Changed native self EXP function: ' + label)
            instructions = []
            for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                item = {'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str}
                if row.mnemonic == 'call' and row.op_str.startswith('0x'):
                    item['target'] = names.get(int(row.op_str, 16), '')
                instructions.append(item)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': sha, 'instructions': instructions}
        constants = []
        for address, expected in [(0x824FDC0, '5e4bc8073d9b95bf'), (0x824FDC8, '000000000000f03f')]:
            section = next(s for s in elf.iter_sections() if s['sh_addr'] <= address and address + 8 <= s['sh_addr'] + s['sh_size'])
            raw = section.data()[address - section['sh_addr']:address - section['sh_addr'] + 8]
            if raw.hex() != expected:
                raise ValueError('Changed native partner EXP constant')
            constants.append({'address': hex(address), 'bytes': raw.hex(), 'value': struct.unpack('<d', raw)[0]})
        bot = next(row for row in symbols if row.name == '_ZN11KAntiBotMan16s_bPunishBotFlagE')
        if bot['st_value'] != 0x9470698 or bot['st_size'] != 4:
            raise ValueError('Changed native anti-bot EXP flag')
        dwarf = elf.get_dwarf_info()
        npc, player, anti_bot, point = None, None, None, None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KPlayer.cpp':
                continue
            for die in cu.iter_DIEs():
                name, low = die.attributes.get('DW_AT_name'), die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low:
                    for label, (_, address, _, _, parameters) in FUNCTIONS.items():
                        if low.value == address:
                            actual = [child.attributes['DW_AT_name'].value.decode('ascii') for child in die.iter_children() if child.tag == 'DW_TAG_formal_parameter']
                            if actual != parameters:
                                raise ValueError('Changed native self EXP arguments')
                            functions[label]['parameters'] = actual
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                members = fields(die, dwarf) if name.value in (b'KNpc', b'KPlayer', b'KAntiBotMan', b'tagPOINT') else None
                if name.value == b'KNpc':
                    npc = {key: hex(members[key]) for key in ['m_eDoing', 'm_FightMode']}
                if name.value == b'KPlayer':
                    player = {key: hex(members[key]) for key in ['m_pointExpEnhancePoint', 'm_nExpEnhancePercent', 'm_n120SkillExpEnhancePercent', 'm_PlayerLimitTime', 'm_antiBotMan']}
                if name.value == b'KAntiBotMan':
                    anti_bot = {'bytes': die.attributes['DW_AT_byte_size'].value, 'm_bStartDeal': members['m_bStartDeal'], 'm_nDealMode': members['m_nDealMode']}
                if name.value == b'tagPOINT':
                    point = {'bytes': die.attributes['DW_AT_byte_size'].value, 'members': members}
            break
        if npc != {'m_eDoing': '0x214', 'm_FightMode': '0x15a0'} or player != {'m_pointExpEnhancePoint': '0xc8', 'm_nExpEnhancePercent': '0xd0', 'm_n120SkillExpEnhancePercent': '0xd4', 'm_PlayerLimitTime': '0x28010', 'm_antiBotMan': '0x286f0'} or anti_bot != {'bytes': 112, 'm_bStartDeal': 76, 'm_nDealMode': 80} or point != {'bytes': 8, 'members': {'x': 0, 'y': 4}} or any('parameters' not in f for f in functions.values()):
            raise ValueError('Missing native self EXP layout evidence')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'constants': constants, 'npc': npc, 'player': player, 'point': point, 'bot': {'symbol': bot.name, 'address': hex(bot['st_value']), 'bytes': bot['st_size'], 'layout': anti_bot}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Self EXP evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native self EXP evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-self-exp-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
