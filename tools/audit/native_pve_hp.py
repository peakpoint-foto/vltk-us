"""Read server1 HP formulas and ELF conversion evidence without running game code."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[2]
ENGINE_SHA = '0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900'
LEVEL_FUNCTION_SHA = '0a62fc5184927d64bc29d9fb9edc22ffd25ad2523a87c6a69d2abd17dbac8073'
SCRIPTS = {
    'animal.lua': 'e62f619ae3c0054af4844c902840f9e09cc7a45a3f775511cdf22585049b86a2',
    'standard.lua': '6c78de83c5c7b4baa8942eed29ffaecc934e7dce2fa70f823dce3820efa70dcd',
    'tasknpc.lua': '7fc842fa96f5635bc189a0d6c6817676c98940b1e1f8ef3beb397c7cc6d04343',
    'npc_mobeicaoyuan.lua': '61d1b3d50afa5c6b283b8dbe7eb0e0ddb206ebfabc2fcf0eea71158e5acaf1b2',
    'makeboss.lua': 'd942b77e2a968b023b5700ac9823b2f9d92278c0d33ecff2d099a9143647c05a',
    'property.lua': '20fffbb167bf59aa2363bd4f42f4d12528b0ab9fe148ac35b17c6205c8d7303f',
    'lib.lua': 'cb161f0cefb4bc7570739a8a7da566d7b2311446f1d518c9074f18b01a57e60e',
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def hash_file(path):
    hasher = hashlib.sha256()
    with Path(path).open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            hasher.update(chunk)
    return hasher.hexdigest()


def read_small(path):
    with Path(path).open('rb') as stream:
        data = stream.read(4 * 1024 * 1024 + 1)
    if len(data) > 4 * 1024 * 1024:
        raise ValueError('Excessive HP source size')
    return data


def clean(source):
    return re.sub(r'--[^\r\n]*', '', source)


def function(source, name):
    matches = list(re.finditer(r'^\s*function\s+' + re.escape(name) + r'\s*\(', source, re.M))
    if len(matches) != 1:
        raise ValueError('Missing or duplicate HP function:' + name)
    start = matches[0].start()
    following = re.search(r'\n\s*function\s+', source[matches[0].end():])
    end = matches[0].end() + following.start() if following else len(source)
    return source[start:end].strip()


def compact(source):
    return re.sub(r'\s+', '', source).replace(';', '')


def life_profile(source, property_source=None, library_source=None):
    source = clean(source)
    key = function(source, 'GetNpcKeyData')
    match = re.search(r'if\s*\(\s*StyleName\s*==\s*"Life"\s*\)\s*then(.*?)(?=if\s*\(\s*StyleName\s*==\s*"AttackRating")', key, re.S)
    if not match:
        raise ValueError('Unsupported native Life branch')
    branch = compact(match[1])
    direct = 'returnGetLife(Level,Param1,Param2)end'
    if branch == 'returnSetLife(Level,Param1,Param2,Param3)end':
        if property_source is None or library_source is None:
            raise ValueError('Missing quadratic dependencies')
        setter = compact(function(clean(property_source), 'SetLife'))
        quadratic = compact(function(clean(library_source), 'Quadratic'))
        if setter != 'functionSetLife(level,param1,param2,param3)returnQuadratic(level,param1,param2,param3)end' or quadratic != 'functionQuadratic(x,a,b,c)returnfloor(a*x*x+b*x+c)end':
            raise ValueError('Unsupported quadratic Life formula')
        return {'type': 'quadratic'}
    if branch == direct:
        if compact(function(source, 'GetLife')) != 'functionGetLife(Level,Param1,Param2)returnfloor(Param1)end':
            raise ValueError('Unsupported constant Life formula')
        return {'type': 'constant'}
    scale = re.fullmatch(r'if\(Level<(\d+)\)thenreturnGetLife\(Level,Param1,Param2\)endreturn(\d+)\*GetLife\(Level,Param1,Param2\)end', branch)
    if not scale:
        raise ValueError('Unsupported native Life multiplier')
    if compact(function(source, 'GetData')) != 'functionGetData(Level,Param1,Param2)result=Param2*Level+Param1returnfloor(result)end':
        raise ValueError('Unsupported linear helper')
    life = compact(function(source, 'GetLife'))
    header, tail = 'functionGetLife(Level,Param1,Param2)', 'result=Param2*Level+Param1returnfloor(result)end'
    if not life.startswith(header) or not life.endswith(tail):
        raise ValueError('Unsupported native Life function')
    blocks = life[len(header):-len(tail)]
    pattern = r'if\(Level<=(\d+)\)thenDataPara1=(\d+)DataPara2=(\d+)returnGetData\(Level(?:-(\d+))?,DataPara1,DataPara2\)end'
    rows = list(re.finditer(pattern, blocks))
    if ''.join(row.group() for row in rows) != blocks or [int(row[1]) for row in rows] != list(range(10, 101, 10)):
        raise ValueError('Unsupported piecewise Life intervals')
    segments = [[int(row[1]), int(row[2]), int(row[3]), int(row[4] or 0)] for row in rows]
    if any(offset != bound - 10 for bound, _, _, offset in segments):
        raise ValueError('Unsupported Life interval origin')
    return {'type': 'piecewise', 'threshold': int(scale[1]), 'multiplier': int(scale[2]), 'segments': segments}


def life_values(profile, params):
    if len(params) != 3 or any(type(value) not in (int, float) or not math.isfinite(value) for value in params):
        raise ValueError('Invalid native Life parameters')
    try:
        a, b, c = [struct.unpack('<f', struct.pack('<f', value))[0] for value in params]
    except (OverflowError, struct.error) as error:
        raise ValueError('Unrepresentable native Life parameters') from error
    if not all(math.isfinite(value) for value in [a, b, c]):
        raise ValueError('Nonfinite native float parameter')
    result = []
    for level in range(1, 201):
        if profile['type'] == 'constant':
            value = math.floor(a)
        elif profile['type'] == 'quadratic':
            value = math.floor(a * level * level + b * level + c)
        elif profile['type'] == 'piecewise':
            value = math.floor(a + b * level)
            for bound, base, slope, offset in profile['segments']:
                if level <= bound:
                    value = base + slope * (level - offset)
                    break
            if level >= profile['threshold']:
                value *= profile['multiplier']
        else:
            raise ValueError('Unsupported native HP profile')
        if not 0 <= value < 2**31:
            raise ValueError('Unsupported native HP range')
        result.append(value)
    return result


def engine_hp(value):
    # For the audited nonnegative integer result with LifeParam exactly100.
    if type(value) is not int or not 0 <= value < 2**31:
        raise ValueError('Unsupported native HP conversion input')
    return 100 if value == 0 else value


def engine_evidence(path):
    if hash_file(path) != ENGINE_SHA:
        raise ValueError('Unaudited engine for native HP conversion')
    from elftools.elf.elffile import ELFFile
    from capstone import Cs, CS_ARCH_X86, CS_MODE_32
    with path.open('rb') as stream:
        elf = ELFFile(stream)
        symbols = list(elf.get_section_by_name('.symtab').iter_symbols())
        symbol = next(row for row in symbols if row.name == '_ZN12KNpcTemplate16InitNpcLevelDataEP8KTabFileiP10KLuaScriptii')
        section = elf.get_section(symbol['st_shndx'])
        start = symbol['st_value'] - section['sh_addr']
        code = section.data()[start:start + symbol['st_size']]
        if digest(code) != LEVEL_FUNCTION_SHA or symbol['st_value'] != 0x80b8fb0:
            raise ValueError('Changed native HP loader')
        constants = {}
        for address in [0x824fc08, 0x824fc0c]:
            section = next(row for row in elf.iter_sections() if row['sh_addr'] <= address < row['sh_addr'] + row['sh_size'])
            constants[hex(address)] = struct.unpack_from('<f', section.data(), address - section['sh_addr'])[0]
        if constants['0x824fc08'] != 100 or not .099 < constants['0x824fc0c'] < .101:
            raise ValueError('Changed native HP conversion constants')
        rows = [{'address': hex(row.address), 'instruction': row.mnemonic + ' ' + row.op_str} for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, symbol['st_value']) if 0x80b9826 <= row.address <= 0x80b995c or 0x80ba610 <= row.address <= 0x80ba617]
        return {'engineSha256': ENGINE_SHA, 'functionSha256': LEVEL_FUNCTION_SHA, 'constants': constants, 'zeroHp': 100, 'instructions': rows}


def compile_evidence(server, output, check=False):
    if ROOT not in output.resolve().parents:
        raise ValueError('HP evidence output must stay in this worktree')
    evidence = engine_evidence(server / 'jx_linux_y')
    script_bytes = {}
    for name, expected in SCRIPTS.items():
        data = read_small(server / 'script/npclevelscript' / name)
        if digest(data) != expected:
            raise ValueError('Unaudited native HP script:' + name)
        script_bytes[name] = data
    raw = read_small(server / 'settings/npcs.txt')
    templates = list(csv.DictReader(raw.decode('latin1').splitlines(), delimiter='\t'))
    legacy_hp_bytes = read_small(ROOT / 'backend/src/mob-hp.json')
    hp = json.loads(legacy_hp_bytes)
    manifest_bytes = read_small(ROOT / 'assets/data/pve-native/manifest.json')
    manifest = json.loads(manifest_bytes)
    if manifest['sources']['npcs']['sha256'] != digest(raw):
        raise ValueError('Native NPC source differs from placement evidence')
    missing, affected = set(), {}
    for zone, ref in manifest['zones'].items():
        data = read_small(ROOT / ref['file'])
        if digest(data) != ref['sha256']:
            raise ValueError('Changed native spawn asset:' + zone)
        rows = [row for row in json.loads(data)['spawns'] if row['record_kind'] == 0 and str(row['tpl']) not in hp['mobs']]
        if rows:
            affected[zone] = len(rows)
            missing.update(row['tpl'] for row in rows)
    result = {}
    for tpl in sorted(missing):
        row = templates[tpl]
        script = row['LevelScript'].lower()
        if not script.startswith('\\script\\npclevelscript\\') or script.count('\\') != 3:
            raise ValueError('Unsupported NPC level script path')
        name = script.rsplit('\\', 1)[-1]
        if name not in script_bytes:
            raise ValueError('Missing audited HP script:' + name)
        if float(row['LifeParam']) != 100:
            raise ValueError('Native HP percentage requires additional audit')
        profile = life_profile(script_bytes[name].decode('latin1'), script_bytes['property.lua'].decode('latin1'), script_bytes['lib.lua'].decode('latin1'))
        params = [float(row['LifeParam' + str(index)]) for index in [1, 2, 3]]
        values = life_values(profile, params)
        result[str(tpl)] = {'row': tpl + 2, 'script': script, 'params': params, 'percent': 100, 'profile': profile, 'rawLife': values, 'hp': [engine_hp(value) for value in values]}
    for name, expected in SCRIPTS.items():
        if hash_file(server / 'script/npclevelscript' / name) != expected:
            raise ValueError('Native HP script changed during compilation:' + name)
    if hash_file(server / 'jx_linux_y') != ENGINE_SHA or hash_file(server / 'settings/npcs.txt') != digest(raw):
        raise ValueError('Native HP input changed during compilation')
    if hash_file(ROOT / 'assets/data/pve-native/manifest.json') != digest(manifest_bytes):
        raise ValueError('Native placement manifest changed during compilation')
    if hash_file(ROOT / 'backend/src/mob-hp.json') != digest(legacy_hp_bytes):
        raise ValueError('Legacy HP source changed during compilation')
    for ref in manifest['zones'].values():
        if hash_file(ROOT / ref['file']) != ref['sha256']:
            raise ValueError('Native placement asset changed during compilation')
    value = {'v': 1, 'engine': evidence, 'npcsSha256': digest(raw), 'legacyHpSha256': digest(legacy_hp_bytes), 'nativeManifestSha256': digest(manifest_bytes), 'scripts': SCRIPTS, 'affectedZones': affected, 'templates': result}
    encoded = (json.dumps(value, ensure_ascii=True, sort_keys=True, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != encoded:
            raise ValueError('Stale native HP evidence')
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encoded)
    print(json.dumps({'templates': len(result), 'records': sum(affected.values()), 'zones': len(affected), 'check': check, 'sha256': digest(encoded)}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--server-dir', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/AUDIT-ECONOMY-20261113/native-hp-evidence.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    compile_evidence(args.server_dir.resolve(), args.output, args.check)
