"""Trích phân bố cặp cấp/hệ từ NPC region_s của các bãi thường hiện có."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import runpy

from pak import Pak

ROOT = Path(__file__).resolve().parents[2]
npc_records = runpy.run_path(str(Path(__file__).with_name('trich-cap-quai-region.py')))['npc_records']


def map_settings():
    text = (ROOT.parent / 'server clone/server1/settings/maplist.ini').read_bytes().decode('gbk', errors='replace')
    result, section = {}, ''
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith('[') and line.endswith(']'):
            section = line[1:-1]
        elif section == 'List' and '=' in line and not line.startswith((';', '//')):
            key, value = line.split('=', 1)
            result[key.strip()] = value.strip()
    return result


def extract():
    zones = json.loads((ROOT / 'assets/web/map/map.json').read_text(encoding='utf-8'))['zones']
    # Ba Lang is a Country with native low-level wildlife outside the village.
    full_file = ROOT / 'assets/web/map/full/index.json'
    if full_file.exists():
        full = json.loads(full_file.read_text(encoding='utf-8'))
        town = next((z for z in full['zones'] if z['id'] == 53), None)
        if town and not any(z['id'] == 53 for z in zones):
            zones = [*zones, town]
    settings = map_settings()
    archive = Pak(ROOT.parent / 'server clone/server1/pak/maps.pak')
    result, missing, excluded = {}, [], []
    try:
        for zone in zones:
            key = str(zone['id'])
            if zone['kind'] not in ('chính', 'phụ') and not (zone['id'] == 53 and zone['kind'] == 'thôn'):
                continue
            if key not in settings:
                if zone['id'] == 3360 and zone.get('goc') == 336 and zone.get('bo') == 'bac':
                    excluded.append({'id': 3360, 'source': 336, 'reason': 'web-bank-alias'})
                else:
                    missing.append({'id': zone['id'], 'reason': 'no-map-setting'})
                continue
            path = settings[key]
            wor_name = '\\maps\\' + path + '.wor'
            if not archive.has(wor_name):
                missing.append({'id': zone['id'], 'path': path, 'reason': 'no-wor'})
                continue
            wor = archive.read(wor_name).decode('gbk')
            match = re.search(r'rect=(\d+),(\d+),(\d+),(\d+)', wor)
            if not match:
                raise ValueError(f'WOR thiếu rect: {key}')
            x0, y0, x1, y1 = map(int, match.groups())
            groups, regions = defaultdict(Counter), 0
            for ry in range(y0, y1 + 1):
                for rx in range(x0, x1 + 1):
                    name = '\\maps\\' + path + f'\\v_{ry:03}\\{rx:03}_region_s.dat'
                    if not archive.has(name):
                        continue
                    regions += 1
                    for npc in npc_records(archive.read(name)):
                        if npc['kind'] != 0:
                            continue
                        if not rx * 512 <= npc['x'] < (rx + 1) * 512 or not ry * 1024 <= npc['y'] < (ry + 1) * 1024:
                            raise ValueError(f'NPC ngoài region: {name}')
                        groups[str(npc['tpl'])][npc['level'], npc['series']] += 1
            result[key] = {'path': path, 'rect': [x0, y0, x1, y1], 'regions': regions,
                           'records': {tpl: [[level, series, count] for (level, series), count in sorted(counts.items())]
                                       for tpl, counts in sorted(groups.items(), key=lambda row: int(row[0]))}}
    finally:
        archive.f.close()
    return {'source': 'server1 maplist.ini + maps.pak region_s NPC section; paired level/series counts before automatic map overrides', 'maps': result, 'missingMaps': missing, 'excludedZones': excluded}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--kiem', action='store_true')
    args = parser.parse_args()
    data = extract()
    expected = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    output = ROOT / 'docs/CHUAN-HOA/map-native-spawn-records.json'
    if args.kiem:
        if output.read_text(encoding='utf-8') != expected:
            raise ValueError('Snapshot cấp/hệ khác nguồn')
    else:
        output.write_text(expected, encoding='utf-8')
    print('Native series:', len(data['maps']), 'maps;', sum(sum(r[2] for rows in m['records'].values() for r in rows) for m in data['maps'].values()), 'records; missing', data['missingMaps'])


if __name__ == '__main__':
    main()
