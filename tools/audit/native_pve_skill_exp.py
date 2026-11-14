"""Pin skill EXP/level source, slot layouts and concrete virtual getters offline."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
FUNCTIONS = {
    'add': ('_ZN10KSkillList11AddSkillExpEP12KMagicAttribi', 0x80FDD60, 1503, 'ff913c0628df95228b8086ecafdd466e1341dbe7d97868849ac20b0f62d87f9b'),
    'percent': ('_ZNK10KSkillList23GetIndexSkillExpPercentEi', 0x80FDC80, 211, '56621c347c993dfcc1db21fc02b8c409e3c418221ec6c4d0d8f3f193eb01c4cd'),
    'increase': ('_ZN10KSkillList13IncreaseLevelEii', 0x80FCF20, 604, 'bc4f705435b599acf22509c29c0933a67bd506a2c6d09b4d9f37d6a38ed4ec5c'),
    'find': ('_ZN10KSkillList8FindSameEi', 0x80FC430, 52, '318834a9bde95ba2365a4ab34336bc6438248fa3ef4d6c559d22ef384173b629'),
    'allIncrease': ('_ZN10KSkillList17GetAllSkillCurIncEv', 0x80FC580, 43, '61220f08d3a9a8ed01b8f100ebf22d65ca1cd005766c9d5ee2b5250aa9665a2b'),
    'addition': ('_ZN10KSkillList18UpdateAdditionDataEiii', 0x80FCCC0, 607, 'c755c23206837f6161d86255fe187cb37cf062e6c57c5e998ee5452e85e0b03f'),
    'isExp': ('_ZN6KSkill10IsExpSkillEv', 0x8107EB0, 11, '8cf4d2d626bcd7f8f5964322706ff5282aeca5189ea074015be0016dd68e6a2b'),
    'style': ('_ZN6KSkill13GetSkillStyleEv', 0x8107E50, 11, '65eba2223004beab573efd61ba8e4dd6f84e683110f5755575ade4419f99935c'),
    'script': ('_ZNK6KSkill23GetSkillLevelUpScriptIdEv', 0x8107E30, 14, '898db01cad095a11ac22ff9cf458f05b9d2785c2f6f84b5dfceccaefde9a6629'),
    'required': ('_ZN6KSkill15GetCanCastLevelEv', 0x8107EF0, 12, '2c3bd7dfc237823360d2868f642cca270af95577176e618452d3c6fc4a22ddae'),
}
FIELDS = {'KSkillList': {'m_nNpcIndex': '0x0', 'm_Skills': '0x8'}, 'tagNpcSkill': {'SkillId': '0x0', 'SkillLevel': '0x4', 'CurrentSkillLevel': '0x18', 'SkillExp': '0x20'}, 'TSkillInfo': {'m_dwMaxLevel': '0x8'}, 'KSkill': {'m_dwNextLevelExp': '0x118'}, 'SSkillTableData': {'m_eSkillStyle': '0x24', 'm_bUseExpSkill': '0x40', 'm_usReqLevel': '0x68', 'm_dwSkillLevelUpScriptID': '0x108'}}
VIRTUAL = {'GetSkillStyle': 4, 'IsExpSkill': 9, 'GetSkillLevelUpScriptId': 21, 'GetCanCastLevel': 23}


def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def extract(server):
    engine = server / 'jx_linux_y'
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Unaudited native skill engine')
    from elftools.elf.elffile import ELFFile
    from elftools.dwarf.dwarf_expr import DWARFExprParser
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        names = {symbol['st_value']: symbol.name for symbol in symbols}
        dyn, plt, rel = elf.get_section_by_name('.dynsym'), elf.get_section_by_name('.plt'), elf.get_section_by_name('.rel.plt')
        names.update({plt['sh_addr'] + 16 * (i + 1): dyn.get_symbol(r['r_info_sym']).name for i, r in enumerate(rel.iter_relocations())})
        functions = {}
        for label, (name, address, size, expected) in FUNCTIONS.items():
            symbol = next(row for row in symbols if row.name == name)
            section = elf.get_section(symbol['st_shndx'])
            start = symbol['st_value'] - section['sh_addr']
            code = section.data()[start:start + symbol['st_size']]
            if symbol['st_value'] != address or symbol['st_size'] != size or hashlib.sha256(code).hexdigest() != expected:
                raise ValueError('Changed native skill function: ' + label)
            instructions = []
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, address):
                row = {'address': hex(item.address), 'instruction': item.mnemonic + ' ' + item.op_str}
                if item.mnemonic == 'call' and item.op_str.startswith('0x'):
                    row['target'] = names.get(int(item.op_str, 16), '')
                instructions.append(row)
            functions[label] = {'symbol': name, 'address': hex(address), 'bytes': size, 'functionSha256': expected, 'instructions': instructions}
        if names.get(0x804A2F8) != '__divdi3':
            raise ValueError('Changed native skill signed64 division')
        literals = {}
        for key, address, expected in [('entry', 0x8251B68, 'OnLevelUp'), ('partnerFormat', 0x8261D1D, 'dd')]:
            section = next(s for s in elf.iter_sections() if s['sh_type'] != 'SHT_NOBITS' and s['sh_addr'] <= address < s['sh_addr'] + s['sh_size'])
            value = section.data()[address - section['sh_addr']:].split(b'\0', 1)[0].decode('ascii')
            if value != expected:
                raise ValueError('Changed native skill script literal')
            literals[key] = value
        dwarf, fields, sizes, virtual, base = elf.get_dwarf_info(), {}, {}, {}, None
        scalar_types = {}
        cast_parameters = None
        def offset(attribute):
            value = attribute.value
            if isinstance(value, int):
                return value
            ops = DWARFExprParser(dwarf.structs).parse_expr(value)
            if len(ops) != 1 or ops[0].op_name not in ('DW_OP_plus_uconst', 'DW_OP_constu'):
                raise ValueError('Unsupported native skill offset')
            return ops[0].args[0]
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or not name.value.endswith((b'/KSkillList.cpp', b'/KSkillManager.cpp', b'/KSkills.cpp')):
                continue
            for die in cu.iter_DIEs():
                low = die.attributes.get('DW_AT_low_pc')
                if die.tag == 'DW_TAG_subprogram' and low and low.value == 0x8105B70:
                    cast_parameters = [c.attributes['DW_AT_name'].value.decode('ascii') for c in die.iter_children() if c.tag == 'DW_TAG_formal_parameter']
                name = die.attributes.get('DW_AT_name')
                if die.tag not in ('DW_TAG_class_type', 'DW_TAG_structure_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                label = name.value.decode('ascii', errors='replace')
                if label not in FIELDS and label != 'ISkill':
                    continue
                if label in FIELDS:
                    sizes[label] = die.attributes['DW_AT_byte_size'].value
                    members = fields.setdefault(label, {})
                for member in die.iter_children():
                    name = member.attributes.get('DW_AT_name')
                    if label == 'ISkill' and member.tag == 'DW_TAG_subprogram' and name and name.value.decode('ascii') in VIRTUAL and 'DW_AT_vtable_elem_location' in member.attributes:
                        virtual[name.value.decode('ascii')] = offset(member.attributes['DW_AT_vtable_elem_location'])
                    if label == 'KSkill' and member.tag == 'DW_TAG_inheritance' and member.get_DIE_from_attribute('DW_AT_type').attributes.get('DW_AT_name').value == b'SSkillTableData':
                        base = offset(member.attributes['DW_AT_data_member_location'])
                    if label not in FIELDS or member.tag != 'DW_TAG_member' or not name or name.value.decode('ascii') not in FIELDS[label]:
                        continue
                    field = name.value.decode('ascii')
                    members[field] = hex(offset(member.attributes['DW_AT_data_member_location']))
                    kind = member.get_DIE_from_attribute('DW_AT_type')
                    while kind.tag in ('DW_TAG_typedef', 'DW_TAG_const_type'):
                        kind = kind.get_DIE_from_attribute('DW_AT_type')
                    if kind.tag == 'DW_TAG_base_type':
                        scalar_types[label + '.' + field] = {'bytes': kind.attributes['DW_AT_byte_size'].value, 'encoding': kind.attributes['DW_AT_encoding'].value}
        if fields != FIELDS or virtual != VIRTUAL or base != 4 or sizes.get('tagNpcSkill') != 48 or sizes.get('TSkillInfo') != 284 or scalar_types.get('tagNpcSkill.SkillExp') != {'bytes': 4, 'encoding': 5} or scalar_types.get('KSkill.m_dwNextLevelExp') != {'bytes': 4, 'encoding': 7} or cast_parameters != ['this', 'nLauncher', 'nParam1', 'nParam2', 'nWaitTime', 'eLauncherType', 'bForce']:
            raise ValueError('Missing native skill layout/virtual/argument evidence')
    if sha(engine) != ENGINE_SHA:
        raise ValueError('Native skill engine changed during extraction')
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'functions': functions, 'fields': fields, 'sizes': sizes, 'scalarTypes': scalar_types, 'virtualSlots': virtual, 'skillTableBase': base, 'castParameters': cast_parameters, 'literals': literals, 'signed64Division': '__divdi3'}


def compile_evidence(server, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Skill evidence output must stay in this worktree')
    content = (json.dumps(extract(server), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != content:
            raise ValueError('Stale native skill EXP evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    print(json.dumps({'sha256': hashlib.sha256(content).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-skill-exp-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.server, args.output, args.check)
