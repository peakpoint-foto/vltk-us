"""Extract pinned CalcDamage resource/reflection layouts without native execution."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('resource_damage_evidence', ROOT / 'tools/audit/native_pve_damage.py')
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
ENGINE_SHA = BASE.ENGINE_SHA
hash_file = BASE.hash_file
MEMBERS = {
    'm_Kind': 0x24, 'm_CurrentLife': 0x117C, 'm_CurrentMana': 0x118C,
    'm_CurrentMeleeDmgRetPercent': 0x12F8, 'm_CurrentMeleeDmgRet': 0x12FC,
    'm_CurrentRangeDmgRetPercent': 0x1300, 'm_CurrentRangeDmgRet': 0x1304,
    'm_CurrentPoisonDmgRetPercent': 0x1308, 'm_CurrentPoisonDmgRet': 0x130C,
    'm_CurrentDamage2Mana': 0x1320, 'm_CurrentPoison2Mana': 0x1324, 'm_CurrentManaShield': 0x1328,
    'm_CurrentLifeMax_Yin': 0x18EC, 'm_CurrentLifeMax_Yan': 0x18F0,
    'm_CurrentManaMax_Yin': 0x18F4, 'm_CurrentManaMax_Yan': 0x18F8,
    'm_CurrentSorbDamagePercent_Yin': 0x18FC, 'm_CurrentSorbDamagePercent_Yan': 0x1900,
}


def extract(engine):
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Unaudited engine for resource calculation')
    base = BASE.extract(engine)
    from elftools.elf.elffile import ELFFile
    with engine.open('rb') as stream:
        elf = ELFFile(stream)
        symbol = next(row for row in elf.get_section_by_name('.symtab').iter_symbols() if row.name == 'NpcSet')
        if symbol['st_value'] != 0x889F680 or symbol['st_size'] != 8400:
            raise ValueError('Changed native NpcSet symbol')
        dwarf = elf.get_dwarf_info()
        members, pvp = {}, None
        for cu in dwarf.iter_CUs():
            name = cu.get_top_DIE().attributes.get('DW_AT_name')
            if not name or name.value != b'./swordonline/gameworld/core/src/KNpc.cpp':
                continue
            for die in cu.iter_DIEs():
                name = die.attributes.get('DW_AT_name')
                if die.tag not in ('DW_TAG_structure_type', 'DW_TAG_class_type') or not name or 'DW_AT_byte_size' not in die.attributes:
                    continue
                if name.value == b'KNpc':
                    for child in die.iter_children():
                        field = child.attributes.get('DW_AT_name')
                        if child.tag == 'DW_TAG_member' and field and field.value.decode('ascii') in MEMBERS:
                            members[field.value.decode('ascii')] = BASE.BASE.member_offset(child, dwarf)
                if name.value == b'KNpcSet':
                    if die.attributes['DW_AT_byte_size'].value != 8400:
                        raise ValueError('Changed native KNpcSet size')
                    for child in die.iter_children():
                        field = child.attributes.get('DW_AT_name')
                        if child.tag == 'DW_TAG_member' and field and field.value == b'm_nPKDamageRate':
                            pvp = BASE.BASE.member_offset(child, dwarf)
            break
        if members != MEMBERS or pvp != 0x1490:
            raise ValueError('Missing native resource/PvP layouts')
    if hash_file(engine) != ENGINE_SHA:
        raise ValueError('Native engine changed during extraction')
    encoded = (json.dumps(base, sort_keys=True, separators=(',', ':')) + '\n').encode()
    return {'v': 1, 'engineSha256': ENGINE_SHA, 'baseEvidenceSha256': hashlib.sha256(encoded).hexdigest(), 'damage': base['damage'], 'members': {name: hex(offset) for name, offset in members.items()}, 'pvp': {'symbol': 'NpcSet', 'address': hex(symbol['st_value']), 'bytes': symbol['st_size'], 'field': 'm_nPKDamageRate', 'offset': hex(pvp), 'effectiveAddress': hex(symbol['st_value'] + pvp)}}


def compile_evidence(engine, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('Resource evidence output must stay in this worktree')
    encoded = (json.dumps(extract(engine), sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native resource evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'sha256': hashlib.sha256(encoded).hexdigest(), 'check': check}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-resource-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.engine, args.output, args.check)
